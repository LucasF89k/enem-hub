import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { differenceInDays } from "date-fns"
import { startOfDayBR, addDaysBR } from "@/lib/date-br"
import { Flame, Trophy, Layers, Brain, CalendarDays, Crown, Zap } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import Link from "next/link"

import { detectTrail, getTrailConfig } from "@/lib/trail"
import { effectiveStreak } from "@/lib/xp"
import { seasonKey, MIN_ROOM_FOR_PODIUM } from "@/lib/league"
import { contarRevisoesPendentes } from "@/lib/flashcards-pendentes"
import { StudyScoreGauge } from "@/components/dashboard/StudyScoreGauge"
import { HomeStatCard } from "@/components/dashboard/HomeStatCard"
import { HomeLinkCard } from "@/components/dashboard/HomeLinkCard"
import { HomeCascade, HomeCascadeItem } from "@/components/dashboard/HomeCascade"
import { TargetInstitutionCard } from "@/components/dashboard/TargetInstitutionCard"
import { NotasCorteBoard } from "@/components/dashboard/NotasCorteBoard"
import { ExamCountdown } from "@/components/dashboard/ExamCountdown"
import { findUniversidade } from "@/constants/universidades"
import { findCurso } from "@/constants/cursos"

export const metadata = { title: "Dashboard" }

async function getLeagueRank(userId: string) {
  try {
    const mine = await db.leagueMembership.findUnique({
      where: { userId_season: { userId, season: seasonKey() } },
      select: { roomId: true },
    })
    if (!mine) return null
    const members = await db.leagueMembership.findMany({
      where: { roomId: mine.roomId },
      orderBy: { monthlyXP: "desc" },
      select: { userId: true, monthlyXP: true },
    })
    const idx = members.findIndex((m) => m.userId === userId)
    if (idx < 0) return null
    return {
      position: idx + 1,
      size: members.length,
      xp: members[idx].monthlyXP,
      thirdXP: members[2]?.monthlyXP ?? null,
    }
  } catch {
    return null
  }
}

async function getLastTopic(userId: string) {
  try {
    const last = await db.studySession.findFirst({
      where: { userId, topicId: { not: null } },
      orderBy: { date: "desc" },
      select: { topicId: true, date: true },
    })
    if (!last?.topicId) return null
    const topic = await db.topic.findUnique({
      where: { id: last.topicId },
      select: {
        name: true,
        slug: true,
        discipline: { select: { name: true, slug: true, area: { select: { slug: true } } } },
      },
    })
    if (!topic) return null
    const days = differenceInDays(startOfDayBR(), startOfDayBR(last.date))
    const when = days <= 0 ? "hoje" : days === 1 ? "ontem" : `há ${days} dias`
    return {
      name: topic.name,
      href: `/study/${topic.discipline.area.slug}/${topic.discipline.slug}/${topic.slug}`,
      meta: `${topic.discipline.name} · estudado ${when}`,
    }
  } catch {
    return null
  }
}

export default async function DashboardPage() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const userId = session.user.id

  const todayStart = startOfDayBR()
  const tomorrowStart = addDaysBR(todayStart, 1)

  const [profile, todayAgg, dueReviews, sub] = await Promise.all([
    db.userProfile.findUnique({
      where: { userId },
      select: {
        streak: true,
        lastStudyDate: true,
        examDate: true,
        estimatedScore: true,
        dailyStudyGoal: true,
        targetCourse: true,
        targetInstitution: true,
      },
    }),
    db.studySession.aggregate({
      where: { userId, date: { gte: todayStart, lt: tomorrowStart } },
      _sum: { duration: true },
    }),
    contarRevisoesPendentes(userId),
    db.subscription.findUnique({
      where: { userId },
      select: { plano: true, status: true, periodoFim: true },
    }),
  ])

  const isPro =
    sub &&
    (sub.status === "ATIVA" || sub.status === "TRIAL") &&
    sub.plano !== "FREE" &&
    (!sub.periodoFim || sub.periodoFim > new Date())

  const minutesToday = todayAgg._sum.duration ?? 0
  const dailyGoal = profile?.dailyStudyGoal ?? 120
  const streak = effectiveStreak(profile?.streak ?? 0, profile?.lastStudyDate ?? null)
  const estimatedScore = profile?.estimatedScore ?? 0
  const trailConfig = getTrailConfig(detectTrail(profile?.examDate))


  // Contexto pessoal (somente leitura): posição na liga do mês e último tópico estudado.
  const [rank, lastTopic] = await Promise.all([getLeagueRank(userId), getLastTopic(userId)])
  let incentive: { title: string; meta: string } | null = null
  if (rank && rank.size >= MIN_ROOM_FOR_PODIUM) {
    if (rank.position === 1) incentive = { title: "Você lidera a liga", meta: "Defenda o topo até o fim do mês" }
    else if (rank.position <= 3)
      incentive = { title: `Você está em ${rank.position}º lugar`, meta: "Defenda o pódio até o fim do mês" }
    else if (rank.thirdXP !== null)
      incentive = {
        title: `Faltam ${Math.max(1, rank.thirdXP - rank.xp + 1)} XP para o pódio`,
        meta: `Você está em ${rank.position}º de ${rank.size} na sua liga`,
      }
  }

  const cta =
    dueReviews > 0
      ? {
          href: "/flashcards",
          icon: Brain,
          label: "Revisar agora",
          hint: `${dueReviews} card${dueReviews === 1 ? "" : "s"} esperando revisão hoje`,
        }
      : {
          href: "/planner",
          icon: CalendarDays,
          label: "Ver plano de estudos",
          hint:
            minutesToday < dailyGoal
              ? `Faltam ${dailyGoal - minutesToday} min para bater sua meta de hoje`
              : "Meta batida! Que tal adiantar amanhã?",
        }

  const curso = findCurso(profile?.targetCourse) ?? findCurso("medicina")!
  const selectedUniId = findUniversidade(profile?.targetInstitution)?.id ?? null
  const examDateISO = profile?.examDate ? profile.examDate.toISOString() : null

  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col px-6 pb-16 pt-1 sm:px-8">
      {/* Hero: saudação/streak agora ficam no header (economia de espaço no topo) */}
      <div className="relative flex flex-col items-center">
        {/* Scrim: garante leitura do texto sobre a nebulosa */}
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-x-6 -top-1 z-0 h-[420px] bg-gradient-to-t from-black/60 via-black/30 to-transparent sm:-inset-x-8"
        />
        <div className="opal-enter relative z-10 mt-2 mb-5" style={{ animationDelay: "0ms" }}>
          <StudyScoreGauge minutes={minutesToday} goalMinutes={dailyGoal} label="Meta de estudo hoje" />
        </div>

        <HomeCascade className="relative z-10 flex w-full flex-col gap-4">
          <HomeCascadeItem>
            <div className="grid grid-cols-3 gap-3">
              <HomeStatCard icon={Flame} value={streak} label={streak === 1 ? "dia de sequência" : "dias de sequência"} />
              <HomeStatCard
                icon={Trophy}
                value={rank ? `#${rank.position}` : "-"}
                label={rank ? "na sua liga" : "ranking"}
                href="/ranking"
                metal={rank && rank.position <= 3 && rank.size >= MIN_ROOM_FOR_PODIUM ? (["gold", "silver", "bronze"] as const)[rank.position - 1] : undefined}
              />
              <HomeStatCard icon={Layers} value={dueReviews} label={dueReviews === 1 ? "revisão pendente" : "revisões pendentes"} href="/flashcards" />
            </div>
          </HomeCascadeItem>

          {incentive && (
            <HomeCascadeItem>
              <HomeLinkCard href="/ranking" eyebrow="Ranking da liga" title={incentive.title} meta={incentive.meta} titleClassName="text-base" />
            </HomeCascadeItem>
          )}

          <HomeCascadeItem className="mt-2">
            <Link href={cta.href} className={buttonVariants({ size: "lg", className: "w-full" })}>
              <cta.icon strokeWidth={1.75} />
              {cta.label}
            </Link>
            <p className="mt-2 text-center text-xs text-muted-foreground">{cta.hint}</p>
          </HomeCascadeItem>

          {lastTopic && (
            <HomeCascadeItem className="mt-2">
              <HomeLinkCard href={lastTopic.href} eyebrow="Continue de onde parou" title={lastTopic.name} meta={lastTopic.meta} />
            </HomeCascadeItem>
          )}
        </HomeCascade>

        <div className="my-10 h-px w-full bg-border" />

        {/* Contador regressivo do ENEM, com a trilha embutida.
            Antes tinha max-w-[360px] enquanto os cards vizinhos são w-full,
            isso fazia as bordas não baterem ao rolar (o "torto" real). */}
        <div className="opal-enter w-full" style={{ animationDelay: "280ms" }}>
          <ExamCountdown
            examDate={examDateISO}
            trailLabel={trailConfig.label}
            trailPeriod={trailConfig.description}
            trailColor={trailConfig.color}
          />
        </div>

        <div className="h-8" />

        <div className="opal-enter w-full" style={{ animationDelay: "420ms" }}>
          <TargetInstitutionCard
            institution={profile?.targetInstitution}
            cursoSlug={curso.slug}
            estimatedScore={estimatedScore}
          />
        </div>
      </div>

      {/* Notas de corte: visível no fluxo principal, adaptado ao curso */}
      <section className="opal-enter mt-10" style={{ animationDelay: "490ms" }}>
        <NotasCorteBoard
          cursoSlug={curso.slug}
          selectedUniId={selectedUniId}
          estimatedScore={estimatedScore}
        />
      </section>

      {/* Banner Pro — só para usuários Free */}
      {!isPro && (
        <Link
          href="/assine"
          className="opal-enter mt-8 flex items-center gap-3 rounded-2xl bg-card px-4 py-4 shadow-card transition-all hover:bg-foreground/[0.04] active:scale-[0.98]"
          style={{ animationDelay: "560ms" }}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Crown className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-foreground">Torne-se Vion Pro</p>
            <p className="text-xs text-muted-foreground">Mentor ilimitado, sem anúncios e muito mais</p>
          </div>
          <Zap className="h-4 w-4 shrink-0 text-primary" />
        </Link>
      )}
    </div>
  )
}
