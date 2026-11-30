import { describe, it, expect } from "vitest"
import { PlanoTipo } from "@prisma/client"
import { extrairIdsEvento, detectarPlano } from "./abacatepay-webhook"

const PRODUTOS = { PRO_MENSAL: "prod_mensal", PRO_ANUAL: "prod_anual" }

function payloadV2(produtoId: string, externalId: string | null) {
  return {
    subscription: { id: "subs_123", status: "ACTIVE" },
    checkout: {
      id: "bill_456",
      externalId,
      items: [{ id: produtoId, quantity: 1 }],
    },
    payment: { id: "pay_789", externalId },
    customer: { id: "cust_1" },
  }
}

describe("extrairIdsEvento", () => {
  it("lê o formato v2 aninhado", () => {
    expect(extrairIdsEvento(payloadV2("prod_anual", "u1_PRO_ANUAL_123"))).toEqual({
      checkoutId: "bill_456",
      subscriptionId: "subs_123",
      externalId: "u1_PRO_ANUAL_123",
      produtoId: "prod_anual",
    })
  })

  it("usa payment.externalId quando checkout.externalId é null", () => {
    const data = payloadV2("prod_x", null)
    data.payment.externalId = "u1_PRO_MENSAL_1"
    expect(extrairIdsEvento(data).externalId).toBe("u1_PRO_MENSAL_1")
  })

  it("lê o formato plano antigo { id, externalId } como alternativa", () => {
    expect(extrairIdsEvento({ id: "bill_old", externalId: "u1_PRO_ANUAL_1" })).toEqual({
      checkoutId: "bill_old",
      subscriptionId: null,
      externalId: "u1_PRO_ANUAL_1",
      produtoId: null,
    })
  })

  it.each([undefined, null, {}, "texto", 42])("data inválido/vazio (%s) -> todos os ids null", (data) => {
    expect(extrairIdsEvento(data)).toEqual({
      checkoutId: null,
      subscriptionId: null,
      externalId: null,
      produtoId: null,
    })
  })
})

describe("detectarPlano", () => {
  it("payload v2 com produto anual -> PRO_ANUAL", () => {
    const ids = extrairIdsEvento(payloadV2("prod_anual", null))
    expect(detectarPlano(ids, PRODUTOS)).toBe(PlanoTipo.PRO_ANUAL)
  })

  it("payload v2 com produto mensal -> PRO_MENSAL", () => {
    const ids = extrairIdsEvento(payloadV2("prod_mensal", null))
    expect(detectarPlano(ids, PRODUTOS)).toBe(PlanoTipo.PRO_MENSAL)
  })

  it("produto mensal prevalece sobre externalId anual", () => {
    const ids = extrairIdsEvento(payloadV2("prod_mensal", "u1_PRO_ANUAL_123"))
    expect(detectarPlano(ids, PRODUTOS)).toBe(PlanoTipo.PRO_MENSAL)
  })

  it("produto desconhecido + externalId anual -> PRO_ANUAL", () => {
    const ids = extrairIdsEvento(payloadV2("prod_desconhecido", "u1_PRO_ANUAL_123"))
    expect(detectarPlano(ids, PRODUTOS)).toBe(PlanoTipo.PRO_ANUAL)
  })

  it("externalId null e produto desconhecido -> PRO_MENSAL", () => {
    const ids = extrairIdsEvento(payloadV2("prod_desconhecido", null))
    expect(detectarPlano(ids, PRODUTOS)).toBe(PlanoTipo.PRO_MENSAL)
  })

  it("produtos vazios não casam com produtoId vazio ou nulo", () => {
    const vazios = { PRO_MENSAL: "", PRO_ANUAL: "" }
    const comProdutoVazio = extrairIdsEvento(payloadV2("", "u1_PRO_ANUAL_1"))
    expect(comProdutoVazio.produtoId).toBeNull()
    expect(detectarPlano(comProdutoVazio, vazios)).toBe(PlanoTipo.PRO_ANUAL)

    const idsDiretos = { checkoutId: "bill_1", subscriptionId: null, externalId: null, produtoId: "" }
    expect(detectarPlano(idsDiretos, { PRO_MENSAL: "prod_mensal", PRO_ANUAL: "" })).toBe(PlanoTipo.PRO_MENSAL)
    expect(detectarPlano({ ...idsDiretos, produtoId: null }, vazios)).toBe(PlanoTipo.PRO_MENSAL)
  })
})
