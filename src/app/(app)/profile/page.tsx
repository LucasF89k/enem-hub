import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { getTrailConfig } from "@/lib/trail"
import { ACHIEVEMENT_DEFS } from "@/lib/achievements"
import { effectiveStreak } from "@/lib/xp"
import { differenceInDays } from "date-fns"
import Link from "next/link"
import { AvatarUpload } from "@/components/profile/AvatarUpload"
import { Badge } from "@/components/ui/badge"
import {
  Hourglass,
  Flame,
  Globe2,
  Target,
  Trophy,
  Calendar,
  Clock,
  GraduationCap,
  ChevronRight,
  Lock,
  Crown,
} from "lucide-react"
import { findCurso } from "@/constants/cursos"
import { findUniversidade } from "@/constants/universidades"
import { PlanoTipo } from "@prisma/client"

export const metadata = { title: "Perfil" }

export default async function ProfilePage() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const userId = session.user.id

  const [user, profile, focusAgg, myXPRow, earnedRows, sub] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, image: true, createdAt: true },
    }),
    db.userProfile.findUnique({
      where: { userId },
      select: {
        targetScore: true,
        targetCourse: true,
        targetInstitution: true,
        examDate: true,
        dailyStudyGoal: true,
        currentLevel: true,
        totalXP: true,
        streak: true,
        longestStreak: true,
        lastStudyDate: true,
        trail: true,
        estimatedScore: true,
      },
    }),
    db.studySession.aggregate({ where: { userId }, _sum: { duration: true } }),
    db.userProfile.findUnique({ where: { userId }, select: { totalXP: true } }),
    db.userAchievement.findMany({
      where: { userId },
      select: { earnedAt: true, achievement: { select: { condition: true } } },
    }),
    db.subscription.findUnique({
      where: { userId },
      select: { plano: true, status: true, periodoFim: true },
    }),
  ])

  const isPro =
    sub &&
    (sub.status === "ATIVA" || sub.status === "TRIAL") &&
    sub.plano !== PlanoTipo.FREE &&
    (!sub.periodoFim || sub.periodoFim > new Date())

  if (!user) redirect("/login")

  const initials = user.name
    ? user.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : "U"

  const trailConfig = profile ? getTrailConfig(profile.trail) : null
  const daysLeft = profile?.examDate
    ? Math.max(0, differenceInDays(profile.examDate, new Date()))
    : null

  const xpToNext = profile ? 500 - (profile.totalXP % 500) : 500
  const levelProgress = profile ? ((profile.totalXP % 500) / 500) * 100 : 0

  // Horas de foco (total acumulado)
  const focusMinutes = focusAgg._sum.duration ?? 0
  const focusHours = focusMinutes / 60
  const focusLabel =
    focusMinutes === 0
      ? "--"
      : focusHours >= 10
        ? `${Math.round(focusHours)}h`
        : `${(Math.round(focusHours * 10) / 10).toString().replace(".", ",")}h`

  // Posição no ranking global (Top X%)
  const myXP = myXPRow?.totalXP ?? 0
  const [totalPlayers, ahead] = await Promise.all([
    db.userProfile.count(),
    db.userProfile.count({ where: { totalXP: { gt: myXP } } }),
  ])
  const rankPercent =
    totalPlayers > 0 ? Math.max(1, Math.round(((ahead + 1) / totalPlayers) * 100)) : null

  // Conquistas
  const earnedKeys = new Set(
    earnedRows.map((e) => JSON.parse(e.achievement.condition).key as string)
  )
  const visibleDefs = ACHIEVEMENT_DEFS.filter((d) => !d.isHidden)
  const earnedCount = visibleDefs.filter((d) => earnedKeys.has(d.key)).length
  // Próximas a desbloquear (não ganhas), ordenadas por xpReward: as "mais fáceis" primeiro.
  const lockedNext = visibleDefs
    .filter((d) => !earnedKeys.has(d.key))
    .sort((a, b) => a.xpReward - b.xpReward)
    .slice(0, 4)
  const earnedList = visibleDefs.filter((d) => earnedKeys.has(d.key))

  return (
    <div className="relative pb-6">
      {/* Hero com nebulosa (só no topo, atrás do avatar). A imagem fica FORA
          da coluna limitada (max-w-2xl) de propósito, pra esticar até a
          borda da tela em telas largas, igual à nebulosa da Home. */}
      <div className="relative -mt-12 overflow-x-clip pt-16 pb-6">
        <div
          aria-hidden
          className="opal-nebula pointer-events-none absolute inset-x-0 top-0 z-0 h-[340px] overflow-hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/opal/space-bg.webp"
            alt=""
            className="opal-space-drift h-full w-full object-cover motion-reduce:animate-none"
          />
        </div>

        {/* Scrim: garante leitura do nome/nível sobre a nebulosa */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-[340px] bg-[linear-gradient(to_bottom,transparent_0%,rgb(0_0_0/0.45)_45%,rgb(0_0_0/0.3)_70%,transparent_100%)]"
        />

        <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center px-4">
          <AvatarUpload currentImage={user.image ?? null} initials={initials} />
          <h1 className="mt-3 text-2xl font-bold tracking-tight">{user.name ?? "Usuário"}</h1>
          <p className="text-sm text-muted-foreground">
            Nível {profile?.currentLevel ?? 1} · {(profile?.totalXP ?? 0).toLocaleString("pt-BR")} XP
          </p>
        </div>

      </div>

      {/* Do XP bar em diante, a coluna volta a ser limitada (max-w-2xl),
          igual ao resto do app: só o hero acima tem a imagem esticada. */}
      {/* relative z-10: a nebulosa do hero continua por trás dos cards até o fade terminar */}
      <div className="relative z-10 mx-auto max-w-2xl">
        {/* Estatísticas em cards (superfície sólida) */}
        <div className="grid grid-cols-3 gap-2.5 px-4">
          <StatCard icon={<Hourglass className="h-5 w-5" />} value={focusLabel} label="Horas de foco" />
          <StatCard
            icon={<Flame className="h-5 w-5" />}
            value={String(effectiveStreak(profile?.streak ?? 0, profile?.lastStudyDate ?? null))}
            label="Dias seguidos"
          />
          <StatCard
            icon={<Globe2 className="h-5 w-5" />}
            value={rankPercent !== null ? `Top ${rankPercent}%` : "--"}
            label="No ranking"
          />
        </div>

        {/* XP bar */}
        {profile && (
          <div className="mt-3 px-4">
            <div className="opal-glass-card rounded-2xl p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">Nível {profile.currentLevel}</span>
                <span className="text-muted-foreground">{xpToNext} XP para o nível {profile.currentLevel + 1}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${levelProgress}%` }} />
              </div>
            </div>
          </div>
        )}

        {/* Conquistas (carrossel horizontal) */}
        <div className="mt-8">
          <div className="flex items-center justify-between px-4">
            <h2 className="text-base font-semibold">Conquistas</h2>
            <Link href="/conquistas" className="flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground">
              {earnedCount}/{visibleDefs.length}
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-3 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {earnedList.map((def) => (
              <div key={def.key} className="flex w-24 shrink-0 flex-col items-center gap-2">
                <div
                  className="flex h-24 w-24 items-center justify-center rounded-2xl border border-primary/10 bg-primary/8 text-4xl"
                  style={{ boxShadow: "0 0 16px -8px color-mix(in srgb, var(--glow-mint) 25%, transparent)" }}
                >
                  {def.icon}
                </div>
                <p className="line-clamp-2 text-center text-xs font-medium leading-tight">{def.name}</p>
              </div>
            ))}
            {lockedNext.map((def) => (
              <div key={def.key} className="flex w-24 shrink-0 flex-col items-center gap-2">
                <div className="relative flex h-24 w-24 items-center justify-center rounded-2xl border border-border bg-muted/40 text-4xl grayscale">
                  <span className="opacity-30">{def.icon}</span>
                  <Lock className="absolute h-4 w-4 text-muted-foreground" />
                </div>
                <p className="line-clamp-2 text-center text-xs text-muted-foreground leading-tight">{def.name}</p>
              </div>
            ))}
            {earnedList.length === 0 && lockedNext.length === 0 && (
              <p className="py-6 text-sm text-muted-foreground">Nenhuma conquista ainda.</p>
            )}
          </div>
        </div>

        {/* Metas */}
        {profile && (
          <div className="mt-6 px-4">
            <div className="opal-glass-card space-y-3 rounded-2xl p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Metas</p>
              <Row icon={<Target className="h-4 w-4" />} label="Nota alvo" value={`${profile.targetScore} pts`} />
              <Row
                icon={<Trophy className="h-4 w-4" />}
                label="Curso"
                value={findCurso(profile.targetCourse)?.nome ?? profile.targetCourse}
              />
              {(() => {
                const uni = findUniversidade(profile.targetInstitution)
                if (!uni) return null
                return (
                  <Row
                    icon={<GraduationCap className="h-4 w-4" />}
                    label="Universidade"
                    value={`${uni.sigla} · ${uni.cidade}/${uni.uf}`}
                  />
                )
              })()}
              {daysLeft !== null && (
                <Row
                  icon={<Calendar className="h-4 w-4" />}
                  label="ENEM"
                  value={daysLeft > 0 ? `${daysLeft} dias` : "Encerrado"}
                />
              )}
              <Row icon={<Clock className="h-4 w-4" />} label="Meta diária" value={`${profile.dailyStudyGoal} min`} />
              {trailConfig && (
                <div className="flex items-center justify-between">
                  <span className="text-sm">Trilha</span>
                  <Badge variant="outline" className={trailConfig.badgeColor}>
                    {trailConfig.label}
                  </Badge>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Links */}
        <div className="mt-6 flex flex-col gap-2 px-4">
          <LinkRow href="/analytics" label="Ver desempenho" />
          <LinkRow href="/ranking" label="Ranking semanal" />
          {/* Assinatura — destaque se Free, simples se Pro */}
          {isPro ? (
            <Link
              href="/assine"
              className="opal-glass-card flex items-center justify-between rounded-xl px-4 py-3 text-sm transition-colors hover:bg-muted/40"
            >
              <span className="flex items-center gap-2">
                <Crown className="h-4 w-4 text-primary" />
                Assinatura
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase text-primary ring-1 ring-primary/30">
                  Pro
                </span>
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          ) : (
            <Link
              href="/assine"
              className="flex items-center justify-between rounded-xl bg-primary/10 px-4 py-3 text-sm ring-1 ring-primary/30 transition-colors hover:bg-primary/15"
            >
              <span className="flex items-center gap-2 font-semibold text-foreground">
                <Crown className="h-4 w-4 text-primary" />
                Assine o Vion Pro
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          )}
          <LinkRow href="/profile/settings" label="Configurações" />
        </div>
      </div>
    </div>
  )
}

function StatCard({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-start gap-2 rounded-2xl bg-card p-3.5 shadow-hairline">
      <span className="text-primary">{icon}</span>
      <p className="text-[22px] font-semibold leading-none tabular-nums text-foreground">{value}</p>
      <p className="text-[11px] leading-tight text-muted-foreground">{label}</p>
    </div>
  )
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">{icon}</span>
        <span>{label}</span>
      </div>
      <span className="font-semibold">{value}</span>
    </div>
  )
}

function LinkRow({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="opal-glass-card flex items-center justify-between rounded-xl px-4 py-3 text-sm transition-colors hover:bg-muted/40"
    >
      {label}
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  )
}
