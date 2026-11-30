import { describe, it, expect, vi } from "vitest"

// O módulo também exporta funções com banco; a função pura não usa o db.
vi.mock("@/lib/db", () => ({ db: {} }))

import { ultimasRevisoesVencidas, type LinhaRevisao } from "./flashcards-pendentes"

const AGORA = new Date("2026-11-30T15:00:00.000Z")
const h = (horas: number) => new Date(AGORA.getTime() + horas * 3_600_000)

const linha = (flashcardId: string, reviewedAt: Date, nextReview: Date): LinhaRevisao => ({
  flashcardId,
  reviewedAt,
  nextReview,
})

describe("ultimasRevisoesVencidas", () => {
  it("card revisado 2x (antiga vencida, nova no futuro) NÃO conta", () => {
    const reviews = [linha("a", h(-72), h(-48)), linha("a", h(-2), h(22))]
    expect(ultimasRevisoesVencidas(reviews, AGORA)).toEqual([])
  })

  it("a ordem da entrada não importa: vale a de reviewedAt mais recente", () => {
    const reviews = [linha("a", h(-2), h(22)), linha("a", h(-72), h(-48))]
    expect(ultimasRevisoesVencidas(reviews, AGORA)).toEqual([])
  })

  it("última revisão vencida conta (uma vez, mesmo com várias linhas antigas vencidas)", () => {
    const reviews = [linha("a", h(-96), h(-72)), linha("a", h(-72), h(-48)), linha("a", h(-48), h(-24))]
    expect(ultimasRevisoesVencidas(reviews, AGORA)).toEqual(["a"])
  })

  it("nextReview exatamente igual a agora conta como vencido (<=)", () => {
    expect(ultimasRevisoesVencidas([linha("a", h(-24), AGORA)], AGORA)).toEqual(["a"])
  })

  it("vários cards: só os com a última revisão vencida", () => {
    const reviews = [
      linha("a", h(-48), h(-24)), // vencido
      linha("b", h(-48), h(-24)),
      linha("b", h(-1), h(23)), // revisado de novo → em dia
      linha("c", h(-5), h(19)), // em dia
      linha("d", h(-30), h(-6)), // vencido
    ]
    expect(ultimasRevisoesVencidas(reviews, AGORA).sort()).toEqual(["a", "d"])
  })

  it("lista vazia → nenhum card", () => {
    expect(ultimasRevisoesVencidas([], AGORA)).toEqual([])
  })

  it("empate de reviewedAt: vale a linha que vem depois na entrada, de forma estável", () => {
    const vencida = linha("a", h(-10), h(-1))
    const emDia = linha("a", h(-10), h(14))
    expect(ultimasRevisoesVencidas([vencida, emDia], AGORA)).toEqual([])
    expect(ultimasRevisoesVencidas([emDia, vencida], AGORA)).toEqual(["a"])
    // mesma entrada → mesmo resultado
    expect(ultimasRevisoesVencidas([emDia, vencida], AGORA)).toEqual(
      ultimasRevisoesVencidas([emDia, vencida], AGORA),
    )
  })
})
