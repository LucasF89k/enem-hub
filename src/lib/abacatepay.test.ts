import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { createHmac } from "crypto"

vi.mock("@abacatepay/sdk", () => ({ AbacatePay: () => ({}) }))

import { verificarWebhookAbacate } from "./abacatepay"

// Chave pública documentada pela AbacatePay para X-Webhook-Signature.
const CHAVE_PUBLICA =
  "t9dXRhHHo3yDEj5pVDYz0frf7q6bMKyMRmxxCPIPp3RCplBfXRxqlC6ZpiWmOqj4L63qEaeUOtrCI8P0VMUgo6iIga2ri9ogaHFs0WIIywSMg0q7RmBfybe1E5XJcfC4IW3alNqym0tXoAKkzvfEjZxV6bE0oG2zJrNNYmUCKZyV0KZ3JS8Votf9EAWWYdiDkMkpbMdPggfh1EqHlVkMiTady6jOR3hyzGEHrIz2Ret0xHKMbiqkr9HS1JhNHDX9"

const SECRET = "segredo-de-teste"
const corpo = JSON.stringify({
  id: "log_1",
  event: "subscription.completed",
  data: { subscription: { id: "subs_1" } },
})
const assinar = (body: string) =>
  createHmac("sha256", CHAVE_PUBLICA).update(body).digest("base64")

function req(body: string, headers: Record<string, string>, query = "") {
  return new Request(`https://app.test/api/abacatepay/webhook${query}`, {
    method: "POST",
    body,
    headers,
  })
}

describe("verificarWebhookAbacate", () => {
  beforeEach(() => {
    vi.stubEnv("ABACATEPAY_WEBHOOK_SECRET", SECRET)
    vi.stubEnv("NODE_ENV", "production")
  })
  afterEach(() => vi.unstubAllEnvs())

  it("aceita secret e assinatura base64 corretos", async () => {
    const r = await verificarWebhookAbacate(
      req(corpo, { "x-webhook-secret": SECRET, "x-webhook-signature": assinar(corpo) }),
    )
    expect(r.valido).toBe(true)
    expect(r.payload).toMatchObject({ event: "subscription.completed" })
  })

  it("aceita o secret vindo na query ?webhookSecret=", async () => {
    const r = await verificarWebhookAbacate(
      req(corpo, { "x-webhook-signature": assinar(corpo) }, `?webhookSecret=${SECRET}`),
    )
    expect(r.valido).toBe(true)
  })

  it("recusa secret errado", async () => {
    const r = await verificarWebhookAbacate(
      req(corpo, { "x-webhook-secret": "outro", "x-webhook-signature": assinar(corpo) }),
    )
    expect(r.valido).toBe(false)
  })

  it("recusa corpo alterado depois de assinado", async () => {
    const r = await verificarWebhookAbacate(
      req(corpo.replace("subs_1", "subs_2"), {
        "x-webhook-secret": SECRET,
        "x-webhook-signature": assinar(corpo),
      }),
    )
    expect(r.valido).toBe(false)
  })

  it("recusa assinatura de tamanho diferente sem lançar erro", async () => {
    const r = await verificarWebhookAbacate(
      req(corpo, { "x-webhook-secret": SECRET, "x-webhook-signature": "abc" }),
    )
    expect(r.valido).toBe(false)
  })

  it("recusa tudo em produção sem ABACATEPAY_WEBHOOK_SECRET", async () => {
    vi.stubEnv("ABACATEPAY_WEBHOOK_SECRET", "")
    const r = await verificarWebhookAbacate(
      req(corpo, { "x-webhook-signature": assinar(corpo) }),
    )
    expect(r.valido).toBe(false)
  })
})
