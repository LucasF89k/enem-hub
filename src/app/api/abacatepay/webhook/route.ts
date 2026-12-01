import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { verificarWebhookAbacate, ABACATE_PRODUTOS } from "@/lib/abacatepay"
import { extrairIdsEvento, detectarPlano as planoPorProduto } from "@/lib/abacatepay-webhook"
import { PlanoTipo, AssinaturaStatus } from "@prisma/client"

// Não parsear o body automaticamente — precisamos do raw para verificar HMAC
export const dynamic = "force-dynamic"

/**
 * Formato dos eventos de assinatura da API v2 da AbacatePay.
 * Fonte: https://docs.abacatepay.com/pages/webhooks/events/subscriptions
 *
 * Atenção: o ID da assinatura fica em data.subscription.id (subs_...), e o
 * checkout em data.checkout.id (bill_...). O app guarda o bill_ ao criar o
 * checkout (iniciarAssinatura) e troca pelo subs_ no primeiro evento.
 */
type EventoWebhook = {
  id: string
  event: string
  data?: {
    subscription?: {
      id?: string
      status?: string
      frequency?: string
      cancelPolicy?: "NOW" | "NEXT_CYCLE" | null
    }
    checkout?: {
      id?: string
      items?: { id?: string; quantity?: number }[]
    }
    customer?: { id?: string }
  }
}

export async function POST(req: NextRequest) {
  const { valido, payload } = await verificarWebhookAbacate(req)

  if (!valido) {
    return NextResponse.json({ error: "Assinatura inválida" }, { status: 401 })
  }

  const evento = payload as EventoWebhook

  // Os updates abaixo são idempotentes: a AbacatePay pode reenviar o mesmo
  // evento (mesmo evento.id) sem efeito colateral.
  try {
    await processarEvento(evento)
  } catch (err) {
    console.error("[webhook abacatepay]", evento.event, err)
    // Retorna 500 para o AbacatePay retentar
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}

async function localizarSubscription(data: NonNullable<EventoWebhook["data"]>) {
  const { subscriptionId, checkoutId } = extrairIdsEvento(data)
  const ids = [subscriptionId, checkoutId].filter((v): v is string => !!v)
  if (ids.length) {
    const sub = await db.subscription.findFirst({
      where: { abacateSubscriptionId: { in: ids } },
    })
    if (sub) return sub
  }
  if (data.customer?.id) {
    return db.subscription.findFirst({
      where: { abacateCustomerId: data.customer.id },
    })
  }
  return null
}

async function processarEvento(evento: EventoWebhook) {
  const { event, data } = evento
  if (!data?.subscription?.id && !data?.checkout?.id) return

  const sub = await localizarSubscription(data)
  if (!sub) return

  // Guarda o ID real da assinatura (subs_...), usado depois para cancelar.
  const subscriptionId = data.subscription?.id ?? sub.abacateSubscriptionId

  switch (event) {
    case "subscription.completed":
    case "subscription.renewed": {
      const plano = detectarPlano(data)

      await db.subscription.update({
        where: { id: sub.id },
        data: {
          plano,
          status: AssinaturaStatus.ATIVA,
          periodoFim: calcularPeriodoFim(plano),
          ultimaCobrancaEm: new Date(),
          abacateSubscriptionId: subscriptionId,
        },
      })
      break
    }

    case "subscription.cancelled": {
      // NEXT_CYCLE: o cliente já pagou o ciclo atual e mantém o acesso até
      // periodoFim (a própria checagem de periodoFim encerra o Pro depois).
      if (data.subscription?.cancelPolicy === "NEXT_CYCLE") {
        await db.subscription.update({
          where: { id: sub.id },
          data: { canceladoEm: new Date(), abacateSubscriptionId: subscriptionId },
        })
        break
      }

      await db.subscription.update({
        where: { id: sub.id },
        data: {
          plano: PlanoTipo.FREE,
          status: AssinaturaStatus.CANCELADA,
          canceladoEm: new Date(),
          abacateSubscriptionId: subscriptionId,
        },
      })
      break
    }

    // Outros eventos (checkout.completed, payment_failed etc.) ignorados:
    // a doc pede para liberar o acesso em um evento só.
    default:
      break
  }
}

/**
 * Plano pelo produto do checkout (ou pelo externalId), com as funções puras
 * testadas em src/lib/abacatepay-webhook.ts. Se o produto não for reconhecido,
 * o ciclo informado pela AbacatePay (ANNUALLY) tem prioridade sobre o externalId.
 */
function detectarPlano(data: NonNullable<EventoWebhook["data"]>): PlanoTipo {
  const ids = extrairIdsEvento(data)
  const produtoConhecido =
    !!ids.produtoId &&
    (ids.produtoId === ABACATE_PRODUTOS.PRO_ANUAL || ids.produtoId === ABACATE_PRODUTOS.PRO_MENSAL)
  const ciclo = data.subscription?.frequency?.toUpperCase()
  if (!produtoConhecido && (ciclo === "ANNUALLY" || ciclo === "YEARLY")) return PlanoTipo.PRO_ANUAL
  return planoPorProduto(ids, ABACATE_PRODUTOS)
}

function calcularPeriodoFim(plano: PlanoTipo): Date {
  const fim = new Date()
  if (plano === PlanoTipo.PRO_ANUAL) {
    fim.setFullYear(fim.getFullYear() + 1)
  } else {
    fim.setMonth(fim.getMonth() + 1)
  }
  return fim
}
