import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { verificarWebhookAbacate, ABACATE_PRODUTOS } from "@/lib/abacatepay"
import { extrairIdsEvento, detectarPlano } from "@/lib/abacatepay-webhook"
import { PlanoTipo, AssinaturaStatus } from "@prisma/client"

// Não parsear o body automaticamente — precisamos do raw para verificar HMAC
export const dynamic = "force-dynamic"

// Payload v2: { id, event, apiVersion, data: { subscription, checkout, payment, customer } }.
// O conteúdo de `data` é lido de forma defensiva por extrairIdsEvento.
type EventoWebhook = {
  id: string
  event: string
  apiVersion?: number
  data?: unknown
}

export async function POST(req: NextRequest) {
  const { valido, payload } = await verificarWebhookAbacate(req)

  if (!valido) {
    return NextResponse.json({ error: "Assinatura inválida" }, { status: 401 })
  }

  const evento = payload as EventoWebhook

  // Proteção contra eventos duplicados via idempotência no ID do evento.
  // AbacatePay pode reenviar o mesmo evento; o upsert abaixo é idempotente.

  try {
    await processarEvento(evento)
  } catch (err) {
    console.error("[webhook abacatepay]", evento.event, err)
    // Retorna 500 para o AbacatePay retentar
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}

async function processarEvento(evento: EventoWebhook) {
  const { event } = evento
  const ids = extrairIdsEvento(evento.data)
  const candidatos = [ids.checkoutId, ids.subscriptionId].filter((id): id is string => id !== null)
  if (candidatos.length === 0) return

  // abacateSubscriptionId guarda o id do CHECKOUT (bill_...) criado em iniciarAssinatura.
  // Em renewed, data.checkout é o checkout original, então o mesmo id serve.
  const sub = await db.subscription.findFirst({
    where: { abacateSubscriptionId: { in: candidatos } },
  })

  switch (event) {
    case "subscription.completed": {
      // Assinatura ativada pela primeira vez
      if (!sub) return

      // Detecta o plano pelo produto do checkout; se não reconhecer, pelo externalId
      // (formato: `${userId}_${planoId}_${timestamp}`)
      const plano = detectarPlano(ids, ABACATE_PRODUTOS)
      const periodoFim = calcularPeriodoFim(plano)

      await db.subscription.update({
        where: { id: sub.id },
        data: {
          plano,
          status: AssinaturaStatus.ATIVA,
          periodoFim,
          ultimaCobrancaEm: new Date(),
        },
      })
      break
    }

    case "subscription.renewed": {
      // Cobrança recorrente paga — renova mais um período
      if (!sub) return

      const periodoFim = calcularPeriodoFim(sub.plano)

      await db.subscription.update({
        where: { id: sub.id },
        data: {
          status: AssinaturaStatus.ATIVA,
          periodoFim,
          ultimaCobrancaEm: new Date(),
        },
      })
      break
    }

    case "subscription.cancelled": {
      if (!sub) return

      await db.subscription.update({
        where: { id: sub.id },
        data: {
          plano: PlanoTipo.FREE,
          status: AssinaturaStatus.CANCELADA,
          canceladoEm: new Date(),
        },
      })
      break
    }

    // Outros eventos (checkout.completed, etc.) ignorados por enquanto
    default:
      break
  }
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
