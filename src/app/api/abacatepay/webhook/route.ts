import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { verificarWebhookAbacate, ABACATE_PRODUTOS } from "@/lib/abacatepay"
import { extrairIdsEvento, usuarioDoExternalId, detectarPlano as planoPorProduto } from "@/lib/abacatepay-webhook"
import { Prisma, PlanoTipo, AssinaturaStatus } from "@prisma/client"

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

  // A AbacatePay pode reenviar o mesmo evento (mesmo evento.id). O id é gravado
  // na mesma transação que muda a assinatura: se algo falhar, os dois são
  // desfeitos e o reenvio processa de novo; se deu certo, o reenvio é ignorado.
  try {
    await db.$transaction(async (tx) => {
      if (evento.id) {
        const { count } = await tx.webhookEvento.createMany({
          data: [{ id: evento.id, evento: evento.event }],
          skipDuplicates: true,
        })
        if (count === 0) return
      }
      await processarEvento(tx, evento)
    })
  } catch (err) {
    console.error("[webhook abacatepay]", evento.event, err)
    // Retorna 500 para o AbacatePay retentar
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}

async function localizarSubscription(tx: Prisma.TransactionClient, data: NonNullable<EventoWebhook["data"]>) {
  const { subscriptionId, checkoutId } = extrairIdsEvento(data)
  const ids = [subscriptionId, checkoutId].filter((v): v is string => !!v)
  if (ids.length) {
    const sub = await tx.subscription.findFirst({
      where: { abacateSubscriptionId: { in: ids } },
    })
    if (sub) return sub
  }
  if (data.customer?.id) {
    return tx.subscription.findFirst({
      where: { abacateCustomerId: data.customer.id },
    })
  }
  return null
}

/**
 * Pagamento confirmado sem assinatura local correspondente: o id guardado é
 * trocado quando o aluno abre outro checkout, então a renovação da assinatura
 * antiga não casa mais. O externalId do checkout diz de quem é o pagamento.
 */
async function assinaturaPeloExternalId(
  tx: Prisma.TransactionClient,
  data: NonNullable<EventoWebhook["data"]>,
) {
  const userId = usuarioDoExternalId(extrairIdsEvento(data).externalId)
  if (!userId) return null
  const usuario = await tx.user.findUnique({ where: { id: userId }, select: { id: true } })
  if (!usuario) return null
  return tx.subscription.upsert({ where: { userId }, create: { userId }, update: {} })
}

async function processarEvento(tx: Prisma.TransactionClient, evento: EventoWebhook) {
  const { event, data } = evento
  if (!data?.subscription?.id && !data?.checkout?.id) return

  const pagamento = event === "subscription.completed" || event === "subscription.renewed"
  const sub =
    (await localizarSubscription(tx, data)) ??
    (pagamento ? await assinaturaPeloExternalId(tx, data) : null)
  if (!sub) {
    // Dinheiro recebido sem dono: falha de propósito, para a AbacatePay reenviar
    // e o caso aparecer nos logs, em vez de o aluno pagar e ficar sem acesso.
    if (pagamento) throw new Error(`Pagamento sem usuário correspondente (evento ${evento.id})`)
    return
  }

  // Guarda o ID real da assinatura (subs_...), usado depois para cancelar.
  const subscriptionId = data.subscription?.id ?? sub.abacateSubscriptionId

  switch (event) {
    case "subscription.completed":
    case "subscription.renewed": {
      const plano = detectarPlano(data)

      await tx.subscription.update({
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
        await tx.subscription.update({
          where: { id: sub.id },
          data: { canceladoEm: new Date(), abacateSubscriptionId: subscriptionId },
        })
        break
      }

      await tx.subscription.update({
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
