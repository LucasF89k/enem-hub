import { describe, it, expect, vi, beforeEach } from "vitest"

const db = vi.hoisted(() => {
  const m = {
    webhookEvento: { createMany: vi.fn() },
    subscription: { findFirst: vi.fn(), update: vi.fn(), upsert: vi.fn() },
    user: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  }
  return m
})
const verificar = vi.hoisted(() => vi.fn())

vi.mock("@/lib/db", () => ({ db }))
vi.mock("next/server", () => ({
  NextResponse: { json: (body: unknown, init?: { status?: number }) => ({ body, status: init?.status ?? 200 }) },
}))
vi.mock("@/lib/abacatepay", () => ({
  verificarWebhookAbacate: verificar,
  ABACATE_PRODUTOS: { PRO_MENSAL: "prod_mensal", PRO_ANUAL: "prod_anual" },
}))

import { POST } from "./route"

function evento(event: string, externalId: string | null = "u1_PRO_ANUAL_123") {
  return {
    id: "evt_1",
    event,
    data: {
      subscription: { id: "subs_1" },
      checkout: { id: "bill_1", externalId, items: [{ id: "prod_anual" }] },
    },
  }
}
const enviar = (payload: unknown) => {
  verificar.mockResolvedValue({ valido: true, payload })
  return POST({} as Parameters<typeof POST>[0])
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => {})
  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) => fn(db))
  db.webhookEvento.createMany.mockResolvedValue({ count: 1 })
})

describe("webhook da AbacatePay", () => {
  it("renovação com assinatura conhecida libera o plano", async () => {
    db.subscription.findFirst.mockResolvedValue({ id: "s1", abacateSubscriptionId: "subs_1" })
    expect((await enviar(evento("subscription.renewed"))).status).toBe(200)
    expect(db.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "s1" }, data: expect.objectContaining({ plano: "PRO_ANUAL", status: "ATIVA" }) }),
    )
  })

  it("evento reenviado não estende o período de novo", async () => {
    db.webhookEvento.createMany.mockResolvedValue({ count: 0 })
    expect((await enviar(evento("subscription.renewed"))).status).toBe(200)
    expect(db.subscription.update).not.toHaveBeenCalled()
  })

  it("renovação sem assinatura local recupera o usuário pelo externalId", async () => {
    db.subscription.findFirst.mockResolvedValue(null)
    db.user.findUnique.mockResolvedValue({ id: "u1" })
    db.subscription.upsert.mockResolvedValue({ id: "s9", abacateSubscriptionId: null })
    expect((await enviar(evento("subscription.renewed"))).status).toBe(200)
    expect(db.subscription.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "u1" } }))
    expect(db.subscription.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "s9" } }))
  })

  it("pagamento sem dono devolve 500 para ser reenviado", async () => {
    db.subscription.findFirst.mockResolvedValue(null)
    expect((await enviar(evento("subscription.completed", null))).status).toBe(500)
    expect(db.subscription.update).not.toHaveBeenCalled()
  })

  it("cancelamento de assinatura desconhecida não mexe no plano atual do aluno", async () => {
    db.subscription.findFirst.mockResolvedValue(null)
    expect((await enviar(evento("subscription.cancelled"))).status).toBe(200)
    expect(db.subscription.upsert).not.toHaveBeenCalled()
    expect(db.subscription.update).not.toHaveBeenCalled()
  })

  it("assinatura HMAC inválida devolve 401 sem tocar no banco", async () => {
    verificar.mockResolvedValue({ valido: false, payload: null })
    expect((await POST({} as Parameters<typeof POST>[0])).status).toBe(401)
    expect(db.$transaction).not.toHaveBeenCalled()
  })
})
