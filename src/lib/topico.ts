import { unstable_cache } from "next/cache"
import { db } from "@/lib/db"
import { CATALOGO_TAG } from "@/lib/catalogo"
import { resolveWikiLinks } from "@/lib/wiki-links"

/**
 * Parte da página de tópico que é igual para todos os alunos: cabeçalho, teoria
 * (com os links internos já resolvidos) e o índice das questões com gabarito.
 *
 * Nada aqui depende do usuário. O que é pessoal (favorito, vídeos assistidos,
 * flashcards próprios, respostas) é lido fora do cache.
 *
 * O índice tem só id e dificuldade: o texto das questões é carregado em lotes
 * (src/lib/questoes-topico.ts). O cache sobrevive a deploys e o conteúdo muda por
 * script, fora do site, por isso ele também vence sozinho a cada hora.
 */
export const getTopicoCompartilhado = unstable_cache(
  async (slug: string) => {
    const topic = await db.topic.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        description: true,
        importance: true,
        frequency: true,
        discipline: { select: { slug: true, area: { select: { slug: true } } } },
        contents: {
          take: 1,
          orderBy: { importance: "desc" },
          select: {
            id: true,
            summary: true,
            body: true,
            keyConcepts: true,
            tips: true,
            formulas: true,
            tricks: true,
            readTime: true,
          },
        },
        // Sem gabarito não dá para corrigir a resposta do aluno: essas questões
        // ficam fora da lista e viram só um aviso de manutenção na tela.
        questions: {
          where: { correctId: { not: null } },
          select: { id: true, difficulty: true },
          orderBy: [{ difficulty: "asc" }, { createdAt: "asc" }, { id: "asc" }],
        },
        _count: { select: { questions: { where: { correctId: null } } } },
      },
    })
    if (!topic) return null

    const { contents, questions, _count, ...resto } = topic
    const content = contents[0] ?? null
    return {
      ...resto,
      content: content ? { ...content, body: await resolveWikiLinks(content.body) } : null,
      questionIndex: questions.map((q) => ({ id: q.id, difficulty: q.difficulty as string })),
      pendingCount: _count.questions,
    }
  },
  ["topico-compartilhado"],
  { tags: [CATALOGO_TAG], revalidate: 3600 },
)
