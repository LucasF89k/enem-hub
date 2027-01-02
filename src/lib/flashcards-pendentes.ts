import type { Prisma } from "@prisma/client"
import { db } from "@/lib/db"

/**
 * Revisões de flashcard pendentes (issue #25).
 *
 * FlashcardReview é um HISTÓRICO: cada revisão cria uma linha nova. Por isso
 * não dá pra contar linhas com nextReview <= agora (um card revisado várias
 * vezes contaria várias vezes, e um card já revisado de novo continuaria
 * contando pela linha antiga). A regra é a mesma da tela de revisão
 * (src/app/(app)/flashcards/review/page.tsx): para cada card vale só a revisão
 * MAIS RECENTE (por reviewedAt), e o card está vencido se o nextReview dela
 * for <= agora.
 */

export interface LinhaRevisao {
  flashcardId: string
  reviewedAt: Date
  nextReview: Date
}

/**
 * Função PURA: devolve os flashcardIds cuja revisão mais recente está vencida.
 * Empate de reviewedAt no mesmo card: vale a linha que vem DEPOIS na entrada
 * (por isso a consulta ordena por id, que cresce com o tempo de criação).
 */
export function ultimasRevisoesVencidas(reviews: LinhaRevisao[], agora: Date): string[] {
  const ultima = new Map<string, LinhaRevisao>()
  for (const r of reviews) {
    const atual = ultima.get(r.flashcardId)
    if (!atual || r.reviewedAt.getTime() >= atual.reviewedAt.getTime()) ultima.set(r.flashcardId, r)
  }
  const limite = agora.getTime()
  return [...ultima.values()].filter((r) => r.nextReview.getTime() <= limite).map((r) => r.flashcardId)
}

// ════════════════════════════════════════════════════════════════════
// ESCOPO DO PRODUTO — DECISÃO PENDENTE DO PO (#25)
//
// (a) [ATIVA] contam TODOS os cards que o aluno já revisou, de qualquer deck,
//     inclusive os decks públicos das matérias.
// (b) contam só os cards dos decks do próprio aluno.
//
// Para trocar para (b), substitua o corpo da função pela linha comentada.
// ════════════════════════════════════════════════════════════════════
function escopoDoProduto(userId: string): Prisma.FlashcardWhereInput {
  void userId // usado só na opção (b)
  return {} // (a) todos os cards revisados
  // return { deck: { is: { userId } } } // (b) só os decks do próprio aluno
}

/**
 * Ids dos cards com revisão pendente para o usuário. `escopo` é um filtro
 * opcional de Flashcard (ex.: { topicId } ou { deckId }), somado ao escopo do produto.
 */
export async function listarCardsPendentes(
  userId: string,
  escopo?: Prisma.FlashcardWhereInput,
  agora: Date = new Date(),
): Promise<string[]> {
  const reviews = await db.flashcardReview.findMany({
    where: { userId, flashcard: { AND: [{ hiddenReason: null }, escopoDoProduto(userId), escopo ?? {}] } },
    select: { flashcardId: true, reviewedAt: true, nextReview: true },
    orderBy: { id: "asc" },
  })
  return ultimasRevisoesVencidas(reviews, agora)
}

/** Quantos cards estão com revisão pendente (mesma regra em todas as telas). */
export async function contarRevisoesPendentes(
  userId: string,
  escopo?: Prisma.FlashcardWhereInput,
  agora: Date = new Date(),
): Promise<number> {
  return (await listarCardsPendentes(userId, escopo, agora)).length
}
