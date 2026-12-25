import { auth } from "@/lib/auth"
import { redirect, notFound } from "next/navigation"
import { db } from "@/lib/db"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { ChevronLeft, Star, Flame } from "lucide-react"
import { FavoriteButton } from "@/components/study/FavoriteButton"
import { TopicTabs } from "./topic-tabs"
import { FavoriteType } from "@prisma/client"
import { getTopicVideos } from "@/app/actions/video.actions"
import { getTopicoCompartilhado } from "@/lib/topico"
import { lerQuestoes } from "@/lib/questoes-topico"
import { LOTE_QUESTOES } from "@/constants/questoes"
import { cardsVisiveis } from "@/lib/flashcards-visiveis"
import { contarRevisoesPendentes } from "@/lib/flashcards-pendentes"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ areaSlug: string; disciplineSlug: string; topicSlug: string }>
}) {
  const { topicSlug } = await params
  const topic = await getTopicoCompartilhado(topicSlug)
  return { title: topic ? `${topic.name} · Vion` : "Tópico" }
}

const VALID_TABS = ["teoria", "resumo", "flashcards", "questoes", "videos"]

export default async function TopicPage({
  params,
  searchParams,
}: {
  params: Promise<{ areaSlug: string; disciplineSlug: string; topicSlug: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const userId = session.user.id

  const { areaSlug, disciplineSlug, topicSlug } = await params
  const { tab } = await searchParams
  const defaultTab = tab && VALID_TABS.includes(tab) ? tab : "teoria"

  const topic = await getTopicoCompartilhado(topicSlug)

  if (
    !topic ||
    topic.discipline.slug !== disciplineSlug ||
    topic.discipline.area.slug !== areaSlug
  ) {
    notFound()
  }

  // Tudo que falta é independente entre si: uma ida ao banco em vez de seis em fila.
  const [videos, pendingReviews, favorite, flashcards, initialQuestions, answers] = await Promise.all([
    getTopicVideos(topic.id),
    contarRevisoesPendentes(userId, { AND: [{ topicId: topic.id }, cardsVisiveis(userId)] }),
    db.favorite.findUnique({
      where: { userId_type_itemId: { userId, type: FavoriteType.CONTENT, itemId: topic.id } },
      select: { id: true },
    }),
    db.flashcard.findMany({
      where: { AND: [{ topicId: topic.id }, cardsVisiveis(userId)] },
      select: { id: true, front: true, type: true, tags: true },
      orderBy: { createdAt: "asc" },
    }),
    lerQuestoes(topic.questionIndex.slice(0, LOTE_QUESTOES).map((q) => q.id)),
    // Última resposta do aluno em cada questão do tópico (filtro "Revisar erradas").
    db.userQuestion.findMany({
      where: { userId, question: { topicId: topic.id } },
      orderBy: { answeredAt: "desc" },
      select: { questionId: true, isCorrect: true },
    }),
  ])
  const isFavorited = favorite !== null

  const latestByQ = new Map<string, boolean>()
  for (const a of answers) if (!latestByQ.has(a.questionId)) latestByQ.set(a.questionId, a.isCorrect)
  const wrongIds = [...latestByQ.entries()].filter(([, ok]) => !ok).map(([id]) => id)

  return (
    <div className="max-w-3xl mx-auto px-4 py-3 sm:py-6 space-y-3">
      {/* Cabeçalho compacto: voltar + título + favorito numa linha */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1">
          <Link
            href={`/study/${areaSlug}/${disciplineSlug}`}
            aria-label="Voltar"
            className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <h1 className="min-w-0 flex-1 text-balance text-[22px] font-bold leading-tight tracking-tight sm:text-2xl">
            {topic.name}
          </h1>
          <FavoriteButton
            type={FavoriteType.CONTENT}
            itemId={topic.id}
            isFavorited={isFavorited}
          />
        </div>
        {(topic.importance >= 4 || topic.frequency === 5) && (
          <div className="scroll-fade-x flex flex-nowrap gap-1.5">
            {topic.importance >= 4 && (
              <Badge
                variant="outline"
                className="shrink-0 gap-1 whitespace-nowrap border-border bg-foreground/[0.06] px-2 py-0 text-[11px] text-foreground"
              >
                <Star className="h-3 w-3 fill-current" />
                {topic.importance === 5 ? "Alta importância" : "Importância média-alta"}
              </Badge>
            )}
            {topic.frequency === 5 && (
              <Badge
                variant="outline"
                className="shrink-0 gap-1 whitespace-nowrap border-border bg-foreground/[0.06] px-2 py-0 text-[11px] text-foreground"
              >
                <Flame className="h-3 w-3" />
                Muito cobrado no ENEM
              </Badge>
            )}
          </div>
        )}
        {topic.description && (
          <p className="hidden text-sm text-muted-foreground sm:block">{topic.description}</p>
        )}
      </div>

      {/* Tabs */}
      <TopicTabs
        topicId={topic.id}
        topicName={topic.name}
        defaultTab={defaultTab}
        content={topic.content}
        flashcards={flashcards}
        questionIndex={topic.questionIndex}
        initialQuestions={initialQuestions}
        pendingQuestionsCount={topic.pendingCount}
        wrongIds={wrongIds}
        pendingReviews={pendingReviews}
        videos={videos}
      />
    </div>
  )
}
