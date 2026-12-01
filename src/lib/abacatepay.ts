import { AbacatePay } from "@abacatepay/sdk"

// Singleton — reutiliza a mesma instância em hot-reload do Next.js
const globalWithAbacate = global as typeof globalThis & {
  _abacatepay?: ReturnType<typeof AbacatePay>
}

export const abacate =
  globalWithAbacate._abacatepay ??
  (globalWithAbacate._abacatepay = AbacatePay({
    secret: process.env.ABACATEPAY_API_KEY!,
  }))

// IDs dos produtos cadastrados no painel AbacatePay.
// Preencher após criar os produtos em app.abacatepay.com/products.
export const ABACATE_PRODUTOS = {
  PRO_MENSAL: process.env.ABACATEPAY_PRODUTO_MENSAL_ID ?? "",
  PRO_ANUAL: process.env.ABACATEPAY_PRODUTO_ANUAL_ID ?? "",
} as const

// Preços exibidos na UI (fonte da verdade para o frontend).
export const PRECOS = {
  PRO_MENSAL: 1790, // R$17,90 em centavos
  PRO_ANUAL: 14990, // R$149,90 em centavos (~R$12,49/mês, ~30% OFF)
} as const

export type PlanoId = keyof typeof ABACATE_PRODUTOS

// Chave pública fixa da AbacatePay (a mesma para todas as contas), usada na
// assinatura HMAC do header X-Webhook-Signature. Fonte:
// https://docs.abacatepay.com/pages/notificacoes/seguranca
const ABACATEPAY_PUBLIC_KEY =
  "t9dXRhHHo3yDEj5pVDYz0frf7q6bMKyMRmxxCPIPp3RCplBfXRxqlC6ZpiWmOqj4L63qEaeUOtrCI8P0VMUgo6iIga2ri9ogaHFs0WIIywSMg0q7RmBfybe1E5XJcfC4IW3alNqym0tXoAKkzvfEjZxV6bE0oG2zJrNNYmUCKZyV0KZ3JS8Votf9EAWWYdiDkMkpbMdPggfh1EqHlVkMiTady6jOR3hyzGEHrIz2Ret0xHKMbiqkr9HS1JhNHDX9"

/** Compara duas strings em tempo constante (false se o tamanho difere). */
async function iguaisSeguro(a: string, b: string): Promise<boolean> {
  const { timingSafeEqual } = await import("crypto")
  const A = Buffer.from(a)
  const B = Buffer.from(b)
  return A.length === B.length && timingSafeEqual(A, B)
}

/**
 * Verifica um webhook da AbacatePay (API v2). São duas checagens, as duas
 * obrigatórias:
 *  1. Secret: o valor cadastrado no painel chega no header X-Webhook-Secret
 *     (ou na query ?webhookSecret=) e tem que bater com ABACATEPAY_WEBHOOK_SECRET.
 *  2. Assinatura: X-Webhook-Signature = HMAC-SHA256 do corpo cru, em base64,
 *     com a chave pública da AbacatePay (não com o secret).
 */
export async function verificarWebhookAbacate(
  req: Request,
): Promise<{ valido: boolean; payload: unknown }> {
  const segredo = process.env.ABACATEPAY_WEBHOOK_SECRET
  const secretRecebido =
    req.headers.get("x-webhook-secret") ??
    new URL(req.url).searchParams.get("webhookSecret") ??
    ""
  const assinatura = req.headers.get("x-webhook-signature") ?? ""

  const rawBody = await req.text()

  const parse = (): unknown => {
    try {
      return JSON.parse(rawBody)
    } catch {
      return null
    }
  }

  if (!segredo) {
    // Em dev sem segredo configurado, aceita mesmo assim
    if (process.env.NODE_ENV === "development") {
      return { valido: true, payload: parse() }
    }
    return { valido: false, payload: null }
  }

  if (!secretRecebido || !assinatura) return { valido: false, payload: null }
  if (!(await iguaisSeguro(secretRecebido, segredo))) return { valido: false, payload: null }

  const { createHmac } = await import("crypto")
  const esperado = createHmac("sha256", ABACATEPAY_PUBLIC_KEY).update(rawBody).digest("base64")
  if (!(await iguaisSeguro(assinatura, esperado))) return { valido: false, payload: null }

  const payload = parse()
  return { valido: payload !== null, payload }
}
