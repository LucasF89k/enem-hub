import { db } from "@/lib/db"

export interface QuestaoTopico {
  id: string
  statement: string
  difficulty: string
  images: string[]
  options: { id: string; letter: string; text: string }[]
}

/**
 * Lê as questões pedidas, na ordem dos ids. Não devolve gabarito nem explicação:
 * eles só chegam ao navegador depois da resposta (answerQuestion).
 */
export async function lerQuestoes(ids: string[]): Promise<QuestaoTopico[]> {
  if (ids.length === 0) return []
  const questoes = await db.question.findMany({
    where: { id: { in: ids }, correctId: { not: null } },
    select: {
      id: true,
      statement: true,
      difficulty: true,
      images: true,
      options: { orderBy: { order: "asc" }, select: { id: true, letter: true, text: true } },
    },
  })
  const porId = new Map(questoes.map((q) => [q.id, q]))
  return ids.flatMap((id) => porId.get(id) ?? [])
}
