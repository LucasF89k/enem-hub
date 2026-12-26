import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Clock, FileText, Trophy, ArrowRight, ChevronRight, BookOpen } from "lucide-react"
import { cn } from "@/lib/utils"
import { agruparSimulados, type AbaSimulados } from "@/lib/simulados-grupos"

export const metadata = { title: "Simulados" }

const TYPE_LABEL: Record<string, string> = {
  FULL: "Completo",
  AREA: "Por área",
  DISCIPLINE: "Por disciplina",
  CUSTOM: "Personalizado",
}

const TYPE_STYLE: Record<string, string> = {
  FULL: "bg-foreground/[0.06] text-foreground",
  AREA: "bg-foreground/[0.06] text-foreground",
  DISCIPLINE: "bg-foreground/[0.06] text-foreground",
  CUSTOM: "bg-foreground/[0.06] text-foreground",
}

const ABAS: { aba: AbaSimulados; label: string; href: string }[] = [
  { aba: "enem", label: "ENEM", href: "/simulados" },
  { aba: "vestibulares", label: "Outros vestibulares", href: "/simulados?prova=vestibulares" },
]

export default async function SimuladosPage({
  searchParams,
}: {
  searchParams: Promise<{ prova?: string | string[] }>
}) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const userId = session.user.id

  const simulados = await db.simulado.findMany({
    where: { isPublic: true },
    include: {
      _count: { select: { questions: true } },
      userAttempts: {
        where: { userId },
        select: { id: true, status: true, scoreTotal: true, startedAt: true },
        orderBy: { startedAt: "desc" },
      },
    },
    orderBy: { createdAt: "asc" },
  })

  const aba: AbaSimulados = (await searchParams).prova === "vestibulares" ? "vestibulares" : "enem"
  const grupos = agruparSimulados(simulados, aba)

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Simulados</h1>
        <p className="text-sm text-muted-foreground">
          Provas reais, com cronômetro e gabarito.
        </p>
      </div>

      <nav aria-label="Tipo de prova" className="flex gap-1 rounded-lg bg-muted p-1">
        {ABAS.map((a) => (
          <Link
            key={a.aba}
            href={a.href}
            aria-current={a.aba === aba ? "page" : undefined}
            className={cn(
              "flex-1 rounded-md px-3 py-2 text-center text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              a.aba === aba
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {a.label}
          </Link>
        ))}
      </nav>

      {grupos.length === 0 && (
        <div className="flex flex-col items-center gap-4 rounded-2xl border bg-muted/30 py-16 text-center">
          <BookOpen className="h-12 w-12 text-muted-foreground/40" />
          <div className="space-y-1">
            <p className="font-semibold">Nenhum simulado disponível</p>
            <p className="text-sm text-muted-foreground">
              Simulados serão adicionados em breve. Continue estudando!
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/study">
              Ir para o conteúdo
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      )}

      <div className="space-y-4">
        {grupos.map(({ prova, itens }) => (
          <details key={prova} open className="group">
            <summary className="flex cursor-pointer list-none items-center gap-2 py-1">
              <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-90" />
              <span className="text-sm font-semibold uppercase tracking-wide">{prova}</span>
              <Badge variant="secondary" className="text-xs">
                {itens.length} simulado{itens.length !== 1 ? "s" : ""}
              </Badge>
            </summary>
            <div className="space-y-3 mt-3">
        {itens.map((s) => {
          const completed = s.userAttempts.filter((a) => a.status === "COMPLETED")
          const inProgress = s.userAttempts.find((a) => a.status === "IN_PROGRESS")
          const bestScore = completed.length > 0
            ? Math.max(...completed.map((a) => a.scoreTotal ?? 0))
            : null

          return (
            <Card key={s.id} className="overflow-hidden hover:border-primary/30 transition-colors">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={cn(
                          "text-[11px] font-medium px-2 py-0.5 rounded-full",
                          TYPE_STYLE[s.type] ?? TYPE_STYLE.CUSTOM
                        )}
                      >
                        {TYPE_LABEL[s.type] ?? s.type}
                      </span>
                    </div>
                    <h2 className="font-semibold text-base leading-snug">{s.title}</h2>
                    {s.description && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                        {s.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" />
                        {s._count.questions} questões
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {s.duration} min
                      </span>
                      {bestScore !== null && (
                        <span className="flex items-center gap-1 text-primary font-medium">
                          <Trophy className="h-3.5 w-3.5" />
                          Melhor: {bestScore}%
                        </span>
                      )}
                      {completed.length > 0 && (
                        <span>{completed.length} tentativa{completed.length !== 1 ? "s" : ""}</span>
                      )}
                    </div>
                  </div>

                  <Button asChild size="sm" className="shrink-0 gap-1" variant={inProgress ? "default" : "outline"}>
                    <Link href={`/simulados/${s.id}`}>
                      {inProgress ? "Continuar" : completed.length > 0 ? "Tentar novamente" : "Iniciar"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>

                {inProgress && (
                  <div className="mt-3 rounded-lg border border-border bg-foreground/[0.04] px-3 py-2 text-xs text-muted-foreground">
                    Tentativa em andamento, clique em Continuar para retomar
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
            </div>
          </details>
        ))}
      </div>
    </div>
  )
}
