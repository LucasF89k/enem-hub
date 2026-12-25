"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import rehypeRaw from "rehype-raw"
import rehypeSanitize from "rehype-sanitize"
import { StudyTimer } from "@/components/study/StudyTimer"
import {
  BookOpen,
  Clock,
  Lightbulb,
  Star,
  Code2,
  Brain,
  Sparkles,
} from "lucide-react"
import Link from "next/link"
import { VideoList } from "@/components/study/VideoList"
import { CreateFlashcardDialog } from "@/components/flashcards/CreateFlashcardDialog"
import { TopicQuestionsInline, type QuestionIndexItem } from "@/components/study/TopicQuestionsInline"
import type { QuestaoTopico } from "@/lib/questoes-topico"
import { XpBadge } from "@/components/gamification/XpBadge"
import type { VideoWithWatched } from "@/app/actions/video.actions"

/** Links do conteúdo teórico: internos (para outro tópico) ficam azuis, estilo Wikipedia. */
const markdownComponents: Components = {
  a({ href, children }) {
    const h = typeof href === "string" ? href : "#"
    if (h.startsWith("/")) {
      return (
        <Link
          href={h}
          className="font-medium text-primary decoration-primary/50 underline-offset-2 hover:underline"
        >
          {children}
        </Link>
      )
    }
    return (
      <a
        href={h}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary hover:underline"
      >
        {children}
      </a>
    )
  },
}

interface TopicContent {
  id: string
  summary: string
  body: string
  keyConcepts: string[]
  tips: string[]
  formulas: string[]
  tricks: string[]
  readTime: number | null
}

interface TopicFlashcard {
  id: string
  front: string
  type: string
  tags: string[]
}

interface Props {
  topicId: string
  topicName: string
  content: TopicContent | null
  flashcards: TopicFlashcard[]
  /** todas as questões com gabarito do tópico (só id e dificuldade) */
  questionIndex: QuestionIndexItem[]
  /** primeiro lote já carregado; o resto vem sob demanda */
  initialQuestions: QuestaoTopico[]
  /** questões do tópico que existem mas ficaram de fora (sem gabarito ainda) */
  pendingQuestionsCount?: number
  wrongIds?: string[]
  pendingReviews: number
  videos: VideoWithWatched[]
  defaultTab?: string
}

export function TopicTabs({ topicId, topicName, content, flashcards, questionIndex, initialQuestions, pendingQuestionsCount, wrongIds, pendingReviews, videos, defaultTab }: Props) {
  return (
    <Tabs defaultValue={defaultTab ?? "teoria"}>
      <StudyTimer />
      <div className="sticky top-12 z-20 -mx-4 bg-background/90 px-4 py-2 backdrop-blur">
        <TabsList
          className="scroll-fade-x flex h-auto w-full justify-start gap-1 bg-muted p-1"
          onScroll={(e) => { e.currentTarget.dataset.scrolled = String(e.currentTarget.scrollLeft > 0) }}
        >
          {[
            { v: "teoria", label: "Teoria", n: 0 },
            { v: "resumo", label: "Resumo", n: 0 },
            { v: "flashcards", label: "Flashcards", n: flashcards.length },
            { v: "questoes", label: "Questões", n: questionIndex.length },
            { v: "videos", label: "Vídeos", n: videos.length },
          ].map((t) => (
            <TabsTrigger
              key={t.v}
              value={t.v}
              className="min-h-9 shrink-0 gap-1.5 px-3 text-[13px] data-[state=active]:bg-foreground data-[state=active]:text-background data-[state=active]:shadow-none"
            >
              {t.label}
              {t.n > 0 ? <span className="text-xs font-normal opacity-60">{t.n}</span> : null}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      {/* ── Teoria ── */}
      <TabsContent value="teoria" className="mt-2">
        {content ? (
          <article>
            <div className="flex items-center gap-2 mb-4 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              <span>~{content.readTime ?? 5} min de leitura</span>
            </div>
            <div className="prose prose-sm dark:prose-invert max-w-none prose-headings:font-semibold prose-p:leading-relaxed prose-p:text-pretty [&>h1:first-child]:hidden prose-h2:text-xl prose-h2:mt-6 prose-h2:mb-2 sm:prose-h2:text-2xl">
              <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize]} components={markdownComponents}>{content.body}</ReactMarkdown>
            </div>
          </article>
        ) : (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <BookOpen className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm font-medium">Teoria em construção</p>
            <p className="text-xs text-muted-foreground max-w-xs">
              O resumo aprofundado deste tópico está sendo adicionado aos poucos. Enquanto isso, use os flashcards, questões e vídeos.
            </p>
          </div>
        )}
      </TabsContent>

      {/* ── Resumo ── */}
      <TabsContent value="resumo" className="mt-4 space-y-4">
        {content ? (
          <>
            <Card>
              <CardContent className="pt-4">
                <p className="text-sm leading-relaxed">{content.summary}</p>
              </CardContent>
            </Card>

            {content.keyConcepts.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Conceitos-chave
                </h3>
                <div className="flex flex-wrap gap-2">
                  {content.keyConcepts.map((concept) => (
                    <Badge key={concept} variant="secondary" className="text-xs">
                      {concept}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {content.formulas.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                  <Code2 className="h-3.5 w-3.5" />
                  Fórmulas
                </h3>
                <div className="space-y-2">
                  {content.formulas.map((formula, i) => (
                    <div key={i} className="rounded-md bg-muted px-3 py-2 font-mono text-sm">
                      {formula}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {content.tips.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                  <Lightbulb className="h-3.5 w-3.5" />
                  Dicas de prova
                </h3>
                <ul className="space-y-2">
                  {content.tips.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <Lightbulb className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary" />
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {content.tricks.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                  <Star className="h-3.5 w-3.5" />
                  Macetes e pegadinhas
                </h3>
                <ul className="space-y-2">
                  {content.tricks.map((trick, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <Star className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary" />
                      {trick}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <Lightbulb className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm font-medium">Resumo em construção</p>
            <p className="text-xs text-muted-foreground max-w-xs">
              Os conceitos-chave, dicas e macetes deste tópico estão sendo adicionados aos poucos.
            </p>
          </div>
        )}
      </TabsContent>

      {/* ── Flashcards ── */}
      <TabsContent value="flashcards" className="mt-4 space-y-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
            <span>
              <span className="font-semibold">{flashcards.length}</span>
              <span className="text-muted-foreground"> flashcards</span>
              {pendingReviews > 0 && (
                <span className="text-muted-foreground">
                  {" · "}
                  <span className="font-semibold text-foreground">{pendingReviews}</span> para revisar
                </span>
              )}
            </span>
            <span className="text-[11px] text-muted-foreground">+5 XP por card</span>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild className="h-11 flex-1">
              <Link href={`/flashcards/review?topicId=${topicId}`}>
                <Brain className="mr-1.5 h-4 w-4" />
                Iniciar revisão
              </Link>
            </Button>
            <CreateFlashcardDialog
              fixedTopicId={topicId}
              fixedTopicName={topicName}
              label="Criar"
              variant="secondary"
            />
          </div>
        </div>

        {flashcards.length > 0 ? (
          (() => {
            const isIa = (c: TopicFlashcard) =>
              c.tags?.some((t) => t === "mentor" || t === "ia")
            const groups = [
              { key: "ia", label: "Criados pela IA (Mentor)", cards: flashcards.filter(isIa) },
              { key: "base", label: "Do banco", cards: flashcards.filter((c) => !isIa(c)) },
            ].filter((g) => g.cards.length > 0)
            return (
              <div className="space-y-5">
                {groups.map((group) => (
                  <div key={group.key} className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {group.key === "ia" ? (
                        <Sparkles className="h-3.5 w-3.5 text-primary" />
                      ) : (
                        <Brain className="h-3.5 w-3.5" />
                      )}
                      {group.label} · {group.cards.length}
                    </h3>
                    {group.cards.map((card) => (
                      <Card key={card.id} className="overflow-hidden">
                        <CardContent className="py-3 px-4">
                          <Badge variant="secondary" className="mb-1.5 text-[10px]">
                            {card.type === "CLOZE" ? "Lacuna" : card.type === "BASIC" ? "Pergunta" : card.type}
                          </Badge>
                          <p className="text-sm line-clamp-2 text-pretty">{card.front}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ))}
              </div>
            )
          })()
        ) : (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Brain className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              Nenhum flashcard neste tópico ainda
            </p>
          </div>
        )}
      </TabsContent>

      {/* ── Questões (respondidas aqui mesmo) ── */}
      <TabsContent value="questoes" className="mt-3 space-y-3">
        <TopicQuestionsInline questionIndex={questionIndex} initialQuestions={initialQuestions} wrongIds={wrongIds} pendingQuestionsCount={pendingQuestionsCount} />
      </TabsContent>

      {/* ── Vídeos ── */}
      <TabsContent value="videos" className="mt-4 space-y-3">
        <div className="flex items-center gap-1.5">
          <XpBadge xp={15} />
          <span className="text-[11px] text-muted-foreground">por vídeo assistido</span>
        </div>
        <VideoList initialVideos={videos} />
      </TabsContent>
    </Tabs>
  )
}
