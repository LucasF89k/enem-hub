import { auth } from "@/lib/auth"
import { redirect, notFound } from "next/navigation"
import { db } from "@/lib/db"
import { getTopicosEstudados } from "@/lib/progresso"
import Link from "next/link"
import { ChevronRight, CheckCircle2, Star, Flame } from "lucide-react"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ areaSlug: string; disciplineSlug: string }>
}) {
  const { disciplineSlug } = await params
  const discipline = await db.discipline.findUnique({
    where: { slug: disciplineSlug },
    select: { name: true },
  })
  return { title: discipline ? `${discipline.name} · Vion` : "Disciplina" }
}

export default async function DisciplinePage({
  params,
}: {
  params: Promise<{ areaSlug: string; disciplineSlug: string }>
}) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const userId = session.user.id

  const { areaSlug, disciplineSlug } = await params

  // Em paralelo: o progresso do aluno não depende da disciplina (é lido só
  // por userId), então não precisa esperar a leitura dos tópicos terminar.
  // Aqui os tópicos vêm inteiros mesmo, diferente das telas de cima: esta
  // lista mostra o conteúdo de cada um, não só a contagem.
  const [discipline, studiedSet] = await Promise.all([
    db.discipline.findUnique({
      where: { slug: disciplineSlug },
      include: {
        area: { select: { name: true, slug: true } },
        topics: {
          orderBy: [{ importance: "desc" }, { frequency: "desc" }, { order: "asc" }],
        },
      },
    }),
    getTopicosEstudados(userId),
  ])

  if (!discipline || discipline.area.slug !== areaSlug) notFound()

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-xs text-muted-foreground flex-wrap">
        <Link href="/study" className="hover:text-foreground transition-colors">Estudar</Link>
        <ChevronRight className="h-3 w-3 shrink-0" />
        <Link href={`/study/${areaSlug}`} className="hover:text-foreground transition-colors">
          {discipline.area.name}
        </Link>
        <ChevronRight className="h-3 w-3 shrink-0" />
        <span className="text-foreground font-medium">{discipline.name}</span>
      </nav>

      <div>
        <h1 className="text-2xl font-bold">{discipline.name}</h1>
        <p className="text-sm text-muted-foreground">{discipline.topics.length} tópicos</p>
      </div>

      <div className="space-y-2">
        {discipline.topics.map((topic) => {
          const isStudied = studiedSet.has(topic.id)

          return (
            <Link
              key={topic.slug}
              href={`/study/${areaSlug}/${disciplineSlug}/${topic.slug}`}
              className="group flex items-center gap-3 rounded-xl bg-card px-4 py-3 shadow-hairline transition-colors duration-200 ease-soft hover:bg-foreground/[0.04]"
            >
              {/* Check indicator */}
              <CheckCircle2
                className={[
                  "h-4 w-4 shrink-0",
                  isStudied ? "text-accent" : "text-muted-foreground/30",
                ].join(" ")}
              />

              {/* Nome com a largura toda; meta empilhada embaixo */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium leading-snug text-pretty">{topic.name}</p>
                {topic.description && (
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {topic.description}
                  </p>
                )}
                {(topic.importance >= 4 || topic.frequency === 5) && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    {topic.importance >= 4 && (
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3 fill-current" />
                        Importância {topic.importance === 5 ? "alta" : "média-alta"}
                      </span>
                    )}
                    {topic.frequency === 5 && (
                      <span className="inline-flex items-center gap-1 text-foreground">
                        <Flame className="h-3 w-3" />
                        Muito cobrado
                      </span>
                    )}
                  </div>
                )}
              </div>

              <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
            </Link>
          )
        })}
      </div>
    </div>
  )
}
