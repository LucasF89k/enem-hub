/**
 * Cria (ou recria) a conta de demonstração com dados CONSISTENTES (issue #8).
 *
 * Nenhum número exibido no app é escrito à mão: o script grava as atividades
 * (respostas, revisões, simulado, redação, sessões) e calcula o resto com as
 * regras do próprio app (src/lib/demo/plano-demo.ts + funções de src/lib).
 *
 * Uso:
 *   npx tsx scripts/seed-demo.ts            → SIMULAÇÃO: só lê e imprime o plano
 *   npx tsx scripts/seed-demo.ts --confirm  → grava (exige DEMO_CONFIRM_HOST)
 *
 * Variáveis de ambiente:
 *   DEMO_EMAIL               obrigatório; precisa conter "demo"
 *   DEMO_PASSWORD            obrigatório; mesmas regras do cadastro (nunca é impressa)
 *   DEMO_NAME                opcional (padrão "Estudante Vion")
 *   DEMO_EXAM_DATE           obrigatório, ISO (ex.: 2027-11-07)
 *   DEMO_TARGET_INSTITUTION  opcional; id ou sigla de src/constants/universidades.ts
 *                            que ofereça Medicina
 *   DEMO_CONFIRM_HOST        obrigatório com --confirm; igual ao host do DATABASE_URL
 */
import "dotenv/config"
import bcrypt from "bcryptjs"
import { Prisma } from "@prisma/client"
import { db } from "@/lib/db"
import { calcLevel, effectiveStreak } from "@/lib/xp"
import { checkAchievements } from "@/lib/achievements"
import { ensureLeagueMembership, seasonKey } from "@/lib/league"
import { generateStudyPlan, syncTrail } from "@/lib/planner"
import { startOfDayBR, addDaysBR } from "@/lib/date-br"
import { registerSchema, onboardingSchema } from "@/lib/validations"
import { findCurso, estimateCutoff } from "@/constants/cursos"
import { findUniversidade, universidadesDoCurso } from "@/constants/universidades"
import { TEMAS_HISTORICOS } from "@/constants/redacao-bank"
import {
  SEMENTE_DEMO,
  criarRng,
  diasDeEstudo,
  calcularStreak,
  instanteNoDia,
  primeiraAtividadeNoDia,
  planoQuestoes,
  agendaFlashcards,
  contarVencidos,
  respostasSimulado,
  notasSimulado,
  xpDasAtividades,
  sessoesDeEstudo,
  type QuestaoBanco,
} from "@/lib/demo/plano-demo"

// ── Parâmetros da demo (comportamento, não números exibidos) ─────────

const AREAS = [
  { slug: "ciencias-natureza", nome: "Natureza", taxaAcerto: 0.68 },
  { slug: "ciencias-humanas", nome: "Humanas", taxaAcerto: 0.74 },
  { slug: "linguagens", nome: "Linguagens", taxaAcerto: 0.71 },
  { slug: "matematica", nome: "Matemática", taxaAcerto: 0.55 },
] as const
const QUESTOES_POR_AREA = 30
const TOTAL_FLASHCARDS = 40
const FLASHCARDS_VENCIDOS = 8
const DIAS_ATRAS_SIMULADO = 5
const DIAS_ATRAS_REDACAO = 3
const META_DIARIA_MIN = 120
const CURSO_SLUG = "medicina"
/** nota-alvo padrão do onboarding (onboarding-steps.tsx) quando não há faculdade */
const NOTA_ALVO_PADRAO_ONBOARDING = 850

// ── Redação (texto original) ─────────────────────────────────────────

const REDACAO_ANO_TEMA = 2020
const REDACAO_TITULO = "O peso do silêncio"
const REDACAO_TEXTO = [
  "Na obra \"O Alienista\", de Machado de Assis, o médico Simão Bacamarte interna quase toda a população de Itaguaí, o que revela como a fronteira entre sanidade e loucura pode ser traçada de forma arbitrária e excludente. Embora escrita no século XIX, a narrativa dialoga com a realidade brasileira contemporânea, na qual o estigma associado às doenças mentais ainda afasta milhões de pessoas do tratamento adequado. Esse cenário decorre, sobretudo, da desinformação sobre a saúde mental e da insuficiência da rede pública de atendimento psicossocial.",
  "Em primeiro lugar, a falta de informação contribui para a perpetuação de preconceitos. Com frequência, transtornos como a depressão e a ansiedade são interpretados como fraqueza de caráter ou falta de força de vontade, e não como condições de saúde que exigem cuidado profissional. Segundo a Organização Mundial da Saúde, o Brasil está entre os países com maior prevalência de transtornos de ansiedade no mundo. Ainda assim, o tema permanece cercado de silêncio nas famílias, nas escolas e nos ambientes de trabalho, o que leva muitos indivíduos a esconder seus sintomas por medo de julgamento.",
  "Além disso, a estrutura de atendimento é insuficiente para a demanda existente. Os Centros de Atenção Psicossocial, criados para substituir o modelo manicomial após a Reforma Psiquiátrica, instituída pela Lei 10.216 de 2001, representaram um avanço importante, mas ainda não estão presentes em todos os municípios e frequentemente enfrentam longas filas. Dessa forma, quem finalmente supera o receio de buscar ajuda pode encontrar portas fechadas, o que reforça a sensação de abandono e a ideia equivocada de que o sofrimento psíquico não merece atenção.",
  "Portanto, é necessário combater o estigma por meio da informação e da ampliação do acesso ao cuidado. Para isso, o Ministério da Saúde, em parceria com o Ministério da Educação, deve promover campanhas permanentes nas escolas e nas mídias digitais, com a participação de psicólogos e psiquiatras, a fim de esclarecer que os transtornos mentais são comuns e tratáveis. Paralelamente, cabe ao poder público ampliar a rede de atenção psicossocial e integrar o atendimento psicológico às unidades básicas de saúde, por meio de recursos garantidos no orçamento federal. Assim, a sociedade brasileira poderá se afastar da lógica de Itaguaí e tratar a saúde mental com o respeito que ela exige.",
].join("\n\n")

const REDACAO_NOTAS = { comp1: 160, comp2: 160, comp3: 120, comp4: 160, comp5: 160 }
const REDACAO_FEEDBACK =
  "Texto bem estruturado, com tese clara na introdução e repertório legitimado (Machado de Assis e a Reforma Psiquiátrica) articulado ao tema. A norma culta é bem dominada e os conectivos garantem a progressão entre os parágrafos. O principal ponto de melhoria está na organização dos argumentos: o segundo e o terceiro parágrafos apresentam causas paralelas, mas pouco relacionadas entre si, e o dado da OMS aparece sem aprofundamento. A proposta de intervenção é completa, com agente, ação, meio e finalidade."
const REDACAO_SUGESTOES = [
  "Competência 1: revise períodos muito longos, como o que apresenta os Centros de Atenção Psicossocial, dividindo-os para dar mais fluidez.",
  "Competência 2: o tema foi compreendido; para chegar a 200, aprofunde o recorte \"sociedade brasileira\" com um exemplo concreto do cotidiano.",
  "Competência 3: relacione explicitamente a desinformação à falta de estrutura (uma alimenta a outra) e desenvolva o dado da OMS em vez de apenas citá-lo.",
  "Competência 4: bom uso de conectivos; varie as retomadas para evitar a repetição de \"saúde mental\" e \"atendimento\".",
  "Competência 5: proposta completa; detalhe melhor o meio de financiamento para torná-la mais exequível.",
]
const REDACAO_ERROS = [
  "Dado da Organização Mundial da Saúde citado sem fonte específica nem aprofundamento, o que enfraquece a argumentação.",
  "O segundo e o terceiro parágrafos apresentam causas paralelas, com pouca articulação entre a desinformação e a falta de estrutura.",
  "Período extenso no terceiro parágrafo (\"Os Centros de Atenção Psicossocial, criados para...\") compromete a fluidez da leitura.",
]

// ── Utilitários de IO ────────────────────────────────────────────────

class Abortar extends Error {}

function hostDoBanco(): string {
  const url = process.env.DATABASE_URL
  if (!url) throw new Abortar("DATABASE_URL não está definida.")
  try {
    const host = new URL(url).hostname
    if (!host) throw new Error()
    return host
  } catch {
    throw new Abortar("Não foi possível extrair o host do DATABASE_URL.")
  }
}

interface Config {
  email: string
  senha: string
  nome: string
  examDate: Date
  targetInstitution: string | null
  targetScore: number
}

function lerConfig(): Config {
  const email = (process.env.DEMO_EMAIL ?? "").trim()
  const senha = process.env.DEMO_PASSWORD ?? ""
  const nome = (process.env.DEMO_NAME ?? "").trim() || "Estudante Vion"
  const erros: string[] = []

  if (!email) erros.push("DEMO_EMAIL é obrigatório.")
  else if (!email.toLowerCase().includes("demo")) erros.push("DEMO_EMAIL precisa conter \"demo\".")
  if (!senha) erros.push("DEMO_PASSWORD é obrigatório.")

  // Mesmas regras do cadastro (register → registerSchema).
  const cadastro = registerSchema.safeParse({ name: nome, email, password: senha, confirmPassword: senha })
  if (email && senha && !cadastro.success) {
    // Mensagens do schema não contêm o valor da senha.
    for (const issue of cadastro.error.issues) erros.push(`${issue.path.join(".")}: ${issue.message}`)
  }

  const examRaw = (process.env.DEMO_EXAM_DATE ?? "").trim()
  const examDate = new Date(examRaw)
  if (!examRaw) erros.push("DEMO_EXAM_DATE é obrigatório (ISO, ex.: 2027-11-07).")
  else if (Number.isNaN(examDate.getTime())) erros.push("DEMO_EXAM_DATE não é uma data ISO válida.")

  const curso = findCurso(CURSO_SLUG)
  if (!curso) erros.push(`Curso "${CURSO_SLUG}" não encontrado em src/constants/cursos.ts.`)

  // O onboarding grava o id de src/constants/universidades.ts (findUniversidade),
  // e é esse id que Dashboard, Perfil e Mentor leem.
  let targetInstitution: string | null = null
  let targetScore = NOTA_ALVO_PADRAO_ONBOARDING
  const instRaw = (process.env.DEMO_TARGET_INSTITUTION ?? "").trim()
  if (instRaw && curso) {
    const uni = findUniversidade(instRaw)
    if (!uni) erros.push(`DEMO_TARGET_INSTITUTION "${instRaw}" não existe em src/constants/universidades.ts.`)
    else if (!universidadesDoCurso(curso.slug, curso.area).some((u) => u.id === uni.id)) {
      erros.push(`DEMO_TARGET_INSTITUTION "${instRaw}" não oferece ${curso.nome}.`)
    } else {
      targetInstitution = uni.id
      // Como o onboarding: ao escolher a faculdade, a nota-alvo vira a nota de corte estimada.
      targetScore = estimateCutoff(curso, uni)
    }
  }

  const onboarding = onboardingSchema.safeParse({
    name: nome,
    targetScore,
    targetCourse: CURSO_SLUG,
    targetInstitution: targetInstitution ?? undefined,
    examDate: Number.isNaN(examDate.getTime()) ? undefined : examDate,
    dailyStudyGoal: META_DIARIA_MIN,
  })
  if (!onboarding.success) {
    for (const issue of onboarding.error.issues) erros.push(`onboarding.${issue.path.join(".")}: ${issue.message}`)
  }

  if (erros.length > 0) throw new Abortar(`Configuração inválida:\n  - ${erros.join("\n  - ")}`)
  return { email, senha, nome, examDate, targetInstitution, targetScore }
}

/** Segunda-feira da semana atual em UTC (mesma regra de getThisMondayUTC em planner.actions.ts). */
function segundaDaSemanaUTC(agora: Date): Date {
  const daysSinceMonday = (agora.getUTCDay() + 6) % 7
  return new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate() - daysSinceMonday))
}

const fmtDia = (d: Date) =>
  d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" })
const pct = (a: number, n: number) => (n > 0 ? `${Math.round((a / n) * 100)}%` : "-")

// ── Leitura do banco (só o necessário) ───────────────────────────────

async function lerQuestoes(rng: () => number): Promise<{ slug: string; taxaAcerto: number; questoes: QuestaoBanco[] }[]> {
  const resultado = []
  for (const area of AREAS) {
    const linhas = await db.question.findMany({
      where: { areaSlug: area.slug, correctId: { not: null } },
      select: { id: true, areaSlug: true, correctId: true, options: { select: { id: true }, orderBy: { order: "asc" } } },
      orderBy: { id: "asc" },
      take: 400,
    })
    const candidatas: QuestaoBanco[] = linhas
      .map((q) => ({ id: q.id, areaSlug: q.areaSlug, correctId: q.correctId, opcoes: q.options.map((o) => o.id) }))
      .filter((q) => q.correctId !== null && q.opcoes.includes(q.correctId) && q.opcoes.length >= 2)
    // Embaralha com o PRNG (determinístico) e pega as primeiras.
    const escolhidas = [...candidatas]
    for (let i = escolhidas.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[escolhidas[i], escolhidas[j]] = [escolhidas[j], escolhidas[i]]
    }
    if (escolhidas.length < QUESTOES_POR_AREA) {
      console.warn(`⚠ ${area.nome}: só ${escolhidas.length} questões utilizáveis (pedido: ${QUESTOES_POR_AREA}).`)
    }
    resultado.push({ slug: area.slug, taxaAcerto: area.taxaAcerto, questoes: escolhidas.slice(0, QUESTOES_POR_AREA) })
  }
  return resultado
}

async function lerFlashcards(rng: () => number): Promise<string[]> {
  const cards = await db.flashcard.findMany({
    where: { deck: { is: { isPublic: true } } },
    select: { id: true },
    orderBy: { id: "asc" },
    take: 1000,
  })
  const ids = cards.map((c) => c.id)
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  if (ids.length < TOTAL_FLASHCARDS) console.warn(`⚠ Só ${ids.length} flashcards públicos (pedido: ${TOTAL_FLASHCARDS}).`)
  return ids.slice(0, TOTAL_FLASHCARDS)
}

/** Simulado público real: o menor com pelo menos 20 questões (ou o maior, se nenhum tiver 20). */
async function lerSimulado(): Promise<{ id: string; title: string; questoes: QuestaoBanco[] } | null> {
  const simulados = await db.simulado.findMany({
    where: { isPublic: true, questions: { some: {} } },
    select: { id: true, title: true, _count: { select: { questions: true } } },
    orderBy: { id: "asc" },
  })
  if (simulados.length === 0) return null
  const comVinte = simulados
    .filter((s) => s._count.questions >= 20)
    .sort((a, b) => a._count.questions - b._count.questions || a.id.localeCompare(b.id))
  const escolhido =
    comVinte[0] ?? [...simulados].sort((a, b) => b._count.questions - a._count.questions || a.id.localeCompare(b.id))[0]

  const linhas = await db.simuladoQuestion.findMany({
    where: { simuladoId: escolhido.id },
    select: {
      questionId: true,
      question: { select: { areaSlug: true, correctId: true, options: { select: { id: true }, orderBy: { order: "asc" } } } },
    },
    orderBy: { order: "asc" },
  })
  return {
    id: escolhido.id,
    title: escolhido.title,
    questoes: linhas.map((l) => ({
      id: l.questionId,
      areaSlug: l.question.areaSlug,
      correctId: l.question.correctId,
      opcoes: l.question.options.map((o) => o.id),
    })),
  }
}

// ── Plano (puro, a partir do que foi lido) ───────────────────────────

function montarPlano(
  agora: Date,
  rng: () => number,
  questoesPorArea: Awaited<ReturnType<typeof lerQuestoes>>,
  cardIds: string[],
  simulado: NonNullable<Awaited<ReturnType<typeof lerSimulado>>>,
) {
  const hoje = startOfDayBR(agora)
  const dias = diasDeEstudo(agora, rng)
  const respostas = planoQuestoes(dias, questoesPorArea, agora, rng)
  const revisoes = agendaFlashcards(cardIds, dias, agora, rng, FLASHCARDS_VENCIDOS)

  const taxas = Object.fromEntries(AREAS.map((a) => [a.slug, a.taxaAcerto]))
  const respostasSim = respostasSimulado(simulado.questoes, taxas, rng)
  const notasSim = notasSimulado(
    simulado.questoes.map((q) => ({ questionId: q.id, areaSlug: q.areaSlug })),
    respostasSim,
  )
  const tempoSimulado = respostasSim.reduce((s, r) => s + r.timeSpent, 0)
  const simuladoInicio = instanteNoDia(addDaysBR(hoje, -DIAS_ATRAS_SIMULADO), 8 * 60, agora)
  const simuladoFim = new Date(simuladoInicio.getTime() + tempoSimulado * 1000)

  const redacaoEm = instanteNoDia(addDaysBR(hoje, -DIAS_ATRAS_REDACAO), 16 * 60, agora)

  const streak = calcularStreak(dias, agora)
  const sessoes = sessoesDeEstudo({
    respostas,
    revisoes,
    simulado: { finishedAt: simuladoFim, timeSpentTotal: tempoSimulado },
  })

  // recordStudyActivity grava lastStudyDate = instante da 1ª atividade do dia que conta pro streak.
  const instantesQueContam = [...respostas.map((r) => r.answeredAt), ...revisoes.map((r) => r.reviewedAt), simuladoFim]
  const lastStudyDate = streak.ultimoDia ? primeiraAtividadeNoDia(instantesQueContam, streak.ultimoDia) : null

  const xp = xpDasAtividades({
    respostas,
    revisoesFlashcards: revisoes.length,
    simulados: [notasSim],
    redacoes: 1,
  })
  // XP da liga = só o que foi ganho no mês (season) corrente.
  const temporada = seasonKey(agora)
  const doMes = (d: Date) => seasonKey(d) === temporada
  const xpMes = xpDasAtividades({
    respostas: respostas.filter((r) => doMes(r.answeredAt)),
    revisoesFlashcards: revisoes.filter((r) => doMes(r.reviewedAt)).length,
    simulados: doMes(simuladoFim) ? [notasSim] : [],
    redacoes: doMes(redacaoEm) ? 1 : 0,
  })

  return {
    dias,
    respostas,
    revisoes,
    simulado: { ...simulado, respostas: respostasSim, notas: notasSim, inicio: simuladoInicio, fim: simuladoFim, tempo: tempoSimulado },
    redacaoEm,
    streak,
    lastStudyDate,
    sessoes,
    xp,
    xpMes,
    vencidos: contarVencidos(revisoes, agora),
    // Conta criada antes da primeira atividade (07:00 do primeiro dia de estudo).
    contaCriadaEm: instanteNoDia(dias[0], 7 * 60, agora),
  }
}

type Plano = ReturnType<typeof montarPlano>

function imprimirPlano(plano: Plano, cfg: Config, host: string) {
  const { streak, xp, simulado } = plano
  const totalRedacao = Object.values(REDACAO_NOTAS).reduce((s, n) => s + n, 0)
  console.log(`\nBanco (host): ${host}`)
  console.log(`Conta: ${cfg.email} (${cfg.nome}) — senha não exibida`)
  console.log(`Dias de estudo: ${plano.dias.length} (${plano.dias.map(fmtDia).join(", ")})`)
  console.log(`Streak gravado: ${streak.streak} | maior: ${streak.longestStreak} | efetivo hoje: ${streak.efetivo}`)
  console.log(`Questões: ${plano.respostas.length}`)
  for (const area of AREAS) {
    const r = plano.respostas.filter((x) => x.areaSlug === area.slug)
    console.log(`  ${area.nome.padEnd(11)} ${r.filter((x) => x.isCorrect).length}/${r.length} (${pct(r.filter((x) => x.isCorrect).length, r.length)})`)
  }
  console.log(`Flashcards: ${new Set(plano.revisoes.map((r) => r.flashcardId)).size} cards, ${plano.revisoes.length} revisões`)
  console.log(`  vencidos hoje (só a última revisão de cada card): ${plano.vencidos.porUltimaRevisao}`)
  console.log(`  linhas de revisão com nextReview <= agora (como o Dashboard conta): ${plano.vencidos.revisoesVencidas}`)
  console.log(
    `Simulado: "${simulado.title}" (${simulado.questoes.length} questões) em ${fmtDia(simulado.fim)} — ` +
      `total ${simulado.notas.scoreTotal} | CN ${simulado.notas.scoreCN} CH ${simulado.notas.scoreCH} ` +
      `LCT ${simulado.notas.scoreLCT} MT ${simulado.notas.scoreMT}`,
  )
  console.log(`Redação: ${totalRedacao} em ${fmtDia(plano.redacaoEm)}`)
  console.log(`Sessões de estudo: ${plano.sessoes.length} (${plano.sessoes.reduce((s, x) => s + x.duration, 0)} min no total)`)
  console.log(
    `XP das atividades: ${xp.total} (questões ${xp.questoes}, flashcards ${xp.flashcards}, simulado ${xp.simulados}, redação ${xp.redacoes}) → nível ${calcLevel(xp.total)}`,
  )
  console.log(`XP do mês (liga): ${plano.xpMes.total}`)
  console.log(`(Conquistas, liga e plano de estudos são calculados pelo app depois da gravação.)`)
}

// ── Gravação ─────────────────────────────────────────────────────────

/**
 * Apaga SOMENTE o usuário demo. Quase todas as relações de User têm
 * onDelete: Cascade; as exceções são tratadas aqui:
 * - FlashcardDeck (SetNull): os decks do demo e seus cards são apagados, desde
 *   que sejam privados e nenhum outro usuário tenha revisado esses cards;
 * - RankingGroup (Cascade no grupo inteiro): se um grupo do demo tiver outros
 *   membros, aborta, porque apagar levaria junto a participação de outras pessoas;
 * - PasswordResetToken (sem relação, por e-mail): apaga os tokens do e-mail demo.
 */
async function apagarDemoExistente(tx: Prisma.TransactionClient, email: string): Promise<boolean> {
  const user = await tx.user.findUnique({ where: { email }, select: { id: true } })
  if (!user) return false

  const gruposComOutros = await tx.rankingGroup.count({
    where: { ownerId: user.id, members: { some: { userId: { not: user.id } } } },
  })
  if (gruposComOutros > 0) {
    throw new Abortar(`O usuário demo é dono de ${gruposComOutros} grupo(s) de ranking com outros membros. Nada foi apagado.`)
  }

  const decks = await tx.flashcardDeck.findMany({ where: { userId: user.id }, select: { id: true, isPublic: true } })
  if (decks.some((d) => d.isPublic)) throw new Abortar("O usuário demo tem deck público. Nada foi apagado.")
  const deckIds = decks.map((d) => d.id)
  if (deckIds.length > 0) {
    const revisoesDeOutros = await tx.flashcardReview.count({
      where: { flashcard: { deckId: { in: deckIds } }, userId: { not: user.id } },
    })
    if (revisoesDeOutros > 0) {
      throw new Abortar("Outros usuários revisaram cards dos decks do demo. Nada foi apagado.")
    }
    await tx.flashcard.deleteMany({ where: { deckId: { in: deckIds } } })
    await tx.flashcardDeck.deleteMany({ where: { id: { in: deckIds }, userId: user.id } })
  }

  await tx.passwordResetToken.deleteMany({ where: { email } })
  await tx.user.delete({ where: { id: user.id } })
  return true
}

async function gravarAtividades(plano: Plano, cfg: Config): Promise<{ userId: string; recriado: boolean }> {
  const senhaHash = await bcrypt.hash(cfg.senha, 10) // mesmo custo do register()
  const totalRedacao = Object.values(REDACAO_NOTAS).reduce((s, n) => s + n, 0)
  const tema = TEMAS_HISTORICOS.find((t) => t.ano === REDACAO_ANO_TEMA)
  if (!tema) throw new Abortar(`Tema de ${REDACAO_ANO_TEMA} não encontrado em src/constants/redacao-bank.ts.`)

  return db.$transaction(
    async (tx) => {
      const recriado = await apagarDemoExistente(tx, cfg.email)

      // Cadastro (register) + onboarding (completeOnboarding) + estatísticas calculadas.
      const user = await tx.user.create({
        data: {
          name: cfg.nome,
          email: cfg.email,
          password: senhaHash,
          createdAt: plano.contaCriadaEm,
          profile: {
            create: {
              theme: "dark",
              createdAt: plano.contaCriadaEm,
              targetScore: cfg.targetScore,
              targetCourse: CURSO_SLUG,
              targetInstitution: cfg.targetInstitution,
              examDate: cfg.examDate,
              dailyStudyGoal: META_DIARIA_MIN,
              streak: plano.streak.streak,
              longestStreak: plano.streak.longestStreak,
              lastStudyDate: plano.lastStudyDate,
              totalXP: plano.xp.total,
              currentLevel: calcLevel(plano.xp.total),
            },
          },
        },
        select: { id: true },
      })
      const userId = user.id

      await tx.userQuestion.createMany({
        data: plano.respostas.map((r) => ({
          userId,
          questionId: r.questionId,
          selectedId: r.selectedId,
          isCorrect: r.isCorrect,
          timeSpent: r.timeSpent,
          mode: "practice",
          answeredAt: r.answeredAt,
        })),
      })

      await tx.flashcardReview.createMany({
        data: plano.revisoes.map((r) => ({
          userId,
          flashcardId: r.flashcardId,
          rating: r.rating,
          stability: r.stability,
          difficulty: r.difficulty,
          elapsed: r.elapsed,
          scheduled: r.scheduled,
          nextReview: r.nextReview,
          state: r.state,
          reviewedAt: r.reviewedAt,
        })),
      })

      const s = plano.simulado
      await tx.userSimulado.create({
        data: {
          userId,
          simuladoId: s.id,
          status: "COMPLETED",
          examDay: null,
          extraTime: false,
          scoreTotal: s.notas.scoreTotal,
          scoreCN: s.notas.scoreCN,
          scoreCH: s.notas.scoreCH,
          scoreLCT: s.notas.scoreLCT,
          scoreMT: s.notas.scoreMT,
          startedAt: s.inicio,
          finishedAt: s.fim,
          timeSpent: s.tempo,
          answers: {
            createMany: {
              data: s.respostas.map((r) => ({
                questionId: r.questionId,
                selectedId: r.selectedId,
                isCorrect: r.isCorrect,
                timeSpent: r.timeSpent,
              })),
            },
          },
        },
      })

      // Mesmas contagens do editor (essay-editor.tsx: countWords / countLines).
      const palavras = REDACAO_TEXTO.trim().split(/\s+/).length
      const linhas = REDACAO_TEXTO.split("\n").length
      await tx.essay.create({
        data: {
          userId,
          title: REDACAO_TITULO,
          theme: tema.tema,
          body: REDACAO_TEXTO,
          wordCount: palavras,
          lineCount: linhas,
          comp1Score: REDACAO_NOTAS.comp1,
          comp2Score: REDACAO_NOTAS.comp2,
          comp3Score: REDACAO_NOTAS.comp3,
          comp4Score: REDACAO_NOTAS.comp4,
          comp5Score: REDACAO_NOTAS.comp5,
          totalScore: totalRedacao,
          // Mesmo formato de evaluateEssay(): feedback + "\n\n" + sugestões por competência.
          feedback: REDACAO_FEEDBACK + "\n\n" + REDACAO_SUGESTOES.join("\n"),
          errors: REDACAO_ERROS,
          createdAt: plano.redacaoEm,
          updatedAt: plano.redacaoEm,
        },
      })

      await tx.studySession.createMany({
        data: plano.sessoes.map((x) => ({ userId, type: x.type, date: x.date, duration: x.duration })),
      })

      return { userId, recriado }
    },
    { maxWait: 10_000, timeout: 120_000 },
  )
}

async function relatorioFinal(userId: string, plano: Plano, cfg: Config, agora: Date) {
  const [profile, conquistas, membership, planoEstudo] = await Promise.all([
    db.userProfile.findUnique({
      where: { userId },
      select: { streak: true, longestStreak: true, lastStudyDate: true, totalXP: true, currentLevel: true, trail: true },
    }),
    db.userAchievement.findMany({
      where: { userId },
      select: { achievement: { select: { name: true, xpReward: true } } },
      orderBy: { earnedAt: "asc" },
    }),
    db.leagueMembership.findUnique({
      where: { userId_season: { userId, season: seasonKey(agora) } },
      select: { roomId: true, monthlyXP: true, room: { select: { tier: true } } },
    }),
    db.studyPlan.findFirst({
      where: { userId, isActive: true },
      select: { items: { select: { type: true } } },
    }),
  ])

  let posicao = "-"
  if (membership) {
    const [acima, total] = await Promise.all([
      db.leagueMembership.count({ where: { roomId: membership.roomId, monthlyXP: { gt: membership.monthlyXP } } }),
      db.leagueMembership.count({ where: { roomId: membership.roomId } }),
    ])
    posicao = `${acima + 1}º de ${total} (liga ${membership.room.tier}, ${membership.monthlyXP} XP no mês)`
  }

  const itensPorTipo = new Map<string, number>()
  for (const item of planoEstudo?.items ?? []) itensPorTipo.set(item.type, (itensPorTipo.get(item.type) ?? 0) + 1)

  console.log("\n══════ Conta demo criada ══════")
  console.log(`E-mail: ${cfg.email}`)
  console.log(`Dias estudados: ${plano.dias.length}`)
  console.log(
    `Streak: ${effectiveStreak(profile?.streak ?? 0, profile?.lastStudyDate ?? null)} (maior: ${profile?.longestStreak ?? 0})`,
  )
  console.log(`XP: ${profile?.totalXP ?? 0} | nível ${profile?.currentLevel ?? 1} | trilha ${profile?.trail ?? "-"}`)
  console.log(
    `Conquistas (${conquistas.length}): ${conquistas.map((c) => `${c.achievement.name} (+${c.achievement.xpReward})`).join(", ") || "nenhuma"}`,
  )
  console.log("Acertos por área:")
  for (const area of AREAS) {
    const r = plano.respostas.filter((x) => x.areaSlug === area.slug)
    const certas = r.filter((x) => x.isCorrect).length
    console.log(`  ${area.nome.padEnd(11)} ${certas}/${r.length} (${pct(certas, r.length)})`)
  }
  console.log(`Simulado: ${plano.simulado.notas.scoreTotal} ("${plano.simulado.title}")`)
  console.log(`Redação: ${Object.values(REDACAO_NOTAS).reduce((s, n) => s + n, 0)}`)
  console.log(`Cards vencidos hoje (última revisão de cada card): ${plano.vencidos.porUltimaRevisao}`)
  console.log(`Liga: ${posicao}`)
  console.log(
    `Plano da semana: ${planoEstudo?.items.length ?? 0} itens (${[...itensPorTipo].map(([t, n]) => `${t} ${n}`).join(", ") || "-"})`,
  )
}

// ── Main ─────────────────────────────────────────────────────────────

async function main() {
  const cfg = lerConfig()
  const host = hostDoBanco()
  const gravar = process.argv.includes("--confirm")

  // Trava ANTES de qualquer acesso ao banco.
  if (gravar && (process.env.DEMO_CONFIRM_HOST ?? "").trim() !== host) {
    throw new Abortar(
      `--confirm exige DEMO_CONFIRM_HOST igual ao host do DATABASE_URL (${host}). Nada foi gravado.`,
    )
  }

  const agora = new Date()
  const rng = criarRng(SEMENTE_DEMO)

  console.log(gravar ? "Modo GRAVAÇÃO" : "Modo SIMULAÇÃO (nada será gravado; use --confirm para gravar)")
  const questoesPorArea = await lerQuestoes(rng)
  const cardIds = await lerFlashcards(rng)
  const simulado = await lerSimulado()
  if (!simulado) throw new Abortar("Nenhum simulado público com questões encontrado.")
  if (questoesPorArea.some((a) => a.questoes.length === 0)) throw new Abortar("Alguma área não tem questões utilizáveis.")
  if (cardIds.length === 0) throw new Abortar("Nenhum flashcard público encontrado.")

  const plano = montarPlano(agora, rng, questoesPorArea, cardIds, simulado)
  imprimirPlano(plano, cfg, host)
  if (!gravar) return

  // Fase 1: tudo que é do usuário demo, numa transação só.
  const { userId, recriado } = await gravarAtividades(plano, cfg)
  console.log(`\n✔ Fase 1 gravada (${recriado ? "usuário demo anterior apagado e recriado" : "usuário novo"}).`)

  // Fase 2: funções do app que usam o `db` global (não entram na transação).
  const etapas: [string, () => Promise<unknown>][] = [
    ["syncTrail", () => syncTrail(userId)],
    [
      "liga (ensureLeagueMembership + XP do mês)",
      async () => {
        await ensureLeagueMembership(userId)
        await db.leagueMembership.update({
          where: { userId_season: { userId, season: seasonKey(agora) } },
          data: { monthlyXP: plano.xpMes.total },
        })
      },
    ],
    ["checkAchievements", () => checkAchievements(userId)],
    [
      "generateStudyPlan",
      async () => {
        const perfil = await db.userProfile.findUnique({ where: { userId }, select: { dailyStudyGoal: true } })
        return generateStudyPlan({
          userId,
          startDate: segundaDaSemanaUTC(agora),
          daysCount: 7,
          dailyGoalMinutes: perfil?.dailyStudyGoal ?? META_DIARIA_MIN,
          weekDays: [1, 2, 3, 4, 5, 6],
        })
      },
    ],
  ]
  const feitas: string[] = []
  for (const [nome, executar] of etapas) {
    try {
      await executar()
      feitas.push(nome)
    } catch (err) {
      const faltam = etapas.map(([n]) => n).filter((n) => n !== nome && !feitas.includes(n))
      console.error(`\n✖ Falha na etapa "${nome}".`)
      console.error("  Já gravado: fase 1 completa (usuário, perfil, questões, flashcards, simulado, redação, sessões).")
      console.error(`  Etapas da fase 2 concluídas: ${feitas.join(", ") || "nenhuma"}.`)
      console.error(`  Não executadas: ${[nome, ...faltam].join(", ")}.`)
      console.error("  Rode o script de novo com --confirm para recriar a conta do zero.")
      throw err
    }
  }

  await relatorioFinal(userId, plano, cfg, agora)
}

main()
  .catch((err) => {
    if (err instanceof Abortar) console.error(`\n✖ Abortado: ${err.message}`)
    else console.error("\n✖ Erro:", err instanceof Error ? err.message : err)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
