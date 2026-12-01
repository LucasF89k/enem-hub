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
import { resolveWikiLinks } from "@/lib/wiki-links"
import { contarRevisoesPendentes } from "@/lib/flashcards-pendentes"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ areaSlug: string; disciplineSlug: string; topicSlug: string }>
}) {
  const { topicSlug } = await params
  const topic = await db.topic.findUnique({
    where: { slug: topicSlug },
    select: { name: true },
  })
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

  const topic = await db.topic.findUnique({
    where: { slug: topicSlug },
    include: {
      discipline: {
        include: { area: { select: { name: true, slug: true } } },
      },
      contents: { take: 1, orderBy: { importance: "desc" } },
      flashcards: {
        select: { id: true, front: true, type: true, tags: true },
        orderBy: { createdAt: "asc" },
      },
      questions: {
        select: {
          id: true,
          statement: true,
          difficulty: true,
          images: true,
          explanation: true,
          correctId: true,
          options: { orderBy: { order: "asc" }, select: { id: true, letter: true, text: true } },
        },
        orderBy: [{ difficulty: "asc" }, { createdAt: "asc" }],
        take: 60,
      },
    },
  })

  if (
    !topic ||
    topic.discipline.slug !== disciplineSlug ||
    topic.discipline.area.slug !== areaSlug
  ) {
    notFound()
  }

  const content = topic.contents[0] ?? null

  // Resolve links internos ([[slug|texto]]) do corpo teórico → âncoras azuis
  const resolvedBody = content ? await resolveWikiLinks(content.body) : ""

  // Videos for this topic
  const videos = await getTopicVideos(topic.id)

  // Pending flashcard reviews for this topic
  const pendingReviews = await contarRevisoesPendentes(userId, { topicId: topic.id })

  // Is this topic favorited?
  const favorite = await db.favorite.findUnique({
    where: {
      userId_type_itemId: {
        userId,
        type: FavoriteType.CONTENT,
        itemId: topic.id,
      },
    },
  })
  const isFavorited = favorite !== null

  const flashcards = topic.flashcards.map((f) => ({
    id: f.id,
    front: f.front,
    type: f.type as string,
    tags: f.tags,
  }))

  // Questões sem gabarito cadastrado (`correctId` nulo, tipicamente as que
  // dependem de uma imagem/gráfico do PDF original ainda não extraída) ficam
  // FORA da lista interativa: sem gabarito não dá pra corrigir a resposta do
  // aluno, e um "sempre errado" silencioso é pior que não aparecer. O total
  // some pra `pendingCount`, que vira um aviso de manutenção na tela.
  const questoesComGabarito = topic.questions.filter((q) => q.correctId !== null)
  const pendingCount = topic.questions.length - questoesComGabarito.length

  const questions = questoesComGabarito.map((q) => ({
    id: q.id,
    statement: q.statement,
    difficulty: q.difficulty as string,
    images: q.images,
    explanation: q.explanation,
    correctId: q.correctId,
    options: q.options.map((o) => ({ id: o.id, letter: o.letter, text: o.text })),
  }))

  // Questões que o usuário já errou (última resposta incorreta) → filtro "Revisar erradas"
  const answers = await db.userQuestion.findMany({
    where: { userId, questionId: { in: questions.map((q) => q.id) } },
    orderBy: { answeredAt: "desc" },
    select: { questionId: true, isCorrect: true },
  })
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
        content={content ? {
          id: content.id,
          summary: content.summary,
          body: resolvedBody,
          keyConcepts: content.keyConcepts,
          tips: content.tips,
          formulas: content.formulas,
          tricks: content.tricks,
          readTime: content.readTime,
        } : null}
        flashcards={flashcards}
        questions={questions}
        pendingQuestionsCount={pendingCount}
        wrongIds={wrongIds}
        pendingReviews={pendingReviews}
        videos={videos}
      />
    </div>
  )
}
