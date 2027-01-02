import type { Prisma } from "@prisma/client"

/**
 * Filtro de Flashcard: só o que este aluno pode ver.
 *
 * Visível = card do banco (sem deck), card de deck público ou card de deck do
 * próprio aluno. Cards pessoais de outros alunos (criados à mão ou pelo Mentor)
 * ficam ligados aos mesmos tópicos, então toda leitura de Flashcard por tópico,
 * disciplina, deck ou texto precisa deste filtro.
 *
 * Cards com `hiddenReason` (cópias e os que perderam a imagem) ficam de fora.
 */
export function cardsVisiveis(userId: string): Prisma.FlashcardWhereInput {
  return {
    hiddenReason: null,
    OR: [{ deckId: null }, { deck: { is: { isPublic: true } } }, { deck: { is: { userId } } }],
  }
}
