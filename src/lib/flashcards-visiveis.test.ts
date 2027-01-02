import { describe, expect, it } from "vitest"
import { cardsVisiveis } from "./flashcards-visiveis"

describe("cardsVisiveis", () => {
  it("deixa de fora os cards ocultos, inclusive os do próprio aluno", () => {
    expect(cardsVisiveis("u1").hiddenReason).toBeNull()
  })

  it("só mostra cards sem deck, de deck público ou do próprio aluno", () => {
    expect(cardsVisiveis("u1").OR).toEqual([
      { deckId: null },
      { deck: { is: { isPublic: true } } },
      { deck: { is: { userId: "u1" } } },
    ])
  })
})
