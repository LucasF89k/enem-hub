import { PlanoTipo } from "@prisma/client"

// Funções puras (sem acesso ao banco) para interpretar os eventos de webhook da AbacatePay.

export type IdsEventoAbacate = {
  checkoutId: string | null
  subscriptionId: string | null
  externalId: string | null
  produtoId: string | null
}

export type ProdutosAbacate = { PRO_MENSAL: string; PRO_ANUAL: string }

function obj(valor: unknown): Record<string, unknown> | null {
  return typeof valor === "object" && valor !== null ? (valor as Record<string, unknown>) : null
}

function str(valor: unknown): string | null {
  return typeof valor === "string" && valor !== "" ? valor : null
}

/**
 * Extrai os identificadores de `evento.data`.
 *
 * Formato v2 (subscription.completed / renewed / cancelled):
 *   data.subscription.id, data.checkout.id, data.checkout.externalId,
 *   data.checkout.items[0].id, data.payment.externalId.
 *   Em `renewed`, data.checkout é o checkout ORIGINAL da contratação.
 * Formato plano antigo (alternativa): data.id (id do checkout) e data.externalId.
 */
export function extrairIdsEvento(data: unknown): IdsEventoAbacate {
  const d = obj(data)
  const checkout = obj(d?.checkout)
  const subscription = obj(d?.subscription)
  const payment = obj(d?.payment)
  const items = checkout?.items
  const primeiroItem = Array.isArray(items) ? obj(items[0]) : null

  return {
    checkoutId: str(checkout?.id) ?? str(d?.id),
    subscriptionId: str(subscription?.id),
    externalId: str(checkout?.externalId) ?? str(payment?.externalId) ?? str(d?.externalId),
    produtoId: str(primeiroItem?.id),
  }
}

/**
 * Define o plano pelo produto do checkout; se o produto não for reconhecido, usa o
 * externalId (formato `${userId}_${planoId}_${timestamp}`). Padrão: PRO_MENSAL.
 */
export function detectarPlano(ids: IdsEventoAbacate, produtos: ProdutosAbacate): PlanoTipo {
  const { produtoId, externalId } = ids
  if (produtoId) {
    if (produtoId === produtos.PRO_ANUAL) return PlanoTipo.PRO_ANUAL
    if (produtoId === produtos.PRO_MENSAL) return PlanoTipo.PRO_MENSAL
  }
  if (externalId?.includes("PRO_ANUAL")) return PlanoTipo.PRO_ANUAL
  return PlanoTipo.PRO_MENSAL
}

/**
 * Recupera o id do usuário do externalId que o app gera ao criar o checkout
 * (`${userId}_${planoId}_${timestamp}`). Null se não estiver nesse formato.
 */
export function usuarioDoExternalId(externalId: string | null): string | null {
  return externalId?.match(/^(.+)_PRO_(?:MENSAL|ANUAL)_\d+$/)?.[1] ?? null
}
