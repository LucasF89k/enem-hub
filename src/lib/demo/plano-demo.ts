// Funções PURAS que planejam os dados da conta de demonstração (issue #8).
// Nada aqui acessa o banco nem lê o relógio: "agora" sempre chega por parâmetro
// e toda aleatoriedade vem de um PRNG com semente fixa, então o mesmo "agora"
// gera sempre o mesmo plano.
import type { ReviewState } from "@prisma/client"
import { startOfDayBR, addDaysBR } from "@/lib/date-br"
import { sm2 } from "@/lib/sm2"

const DIA_MS = 86_400_000
const MIN_MS = 60_000

// ── PRNG ─────────────────────────────────────────────────────────────

export type Rng = () => number

/** Semente fixa da conta demo (o número da issue). */
export const SEMENTE_DEMO = 8

/** mulberry32: PRNG pequeno e determinístico. Devolve números em [0, 1). */
export function criarRng(semente: number): Rng {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function inteiro(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

function embaralhar<T>(itens: readonly T[], rng: Rng): T[] {
  const copia = [...itens]
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
  }
  return copia
}

function escolher<T>(itens: readonly T[], rng: Rng): T {
  return itens[Math.floor(rng() * itens.length)]
}

// ── Horários ─────────────────────────────────────────────────────────

/**
 * Instante `minutos` depois da meia-noite (BR) de `dia`. Se `dia` for hoje, o
 * horário é comprimido proporcionalmente entre 00:00 e `agora`, para nenhuma
 * atividade ficar no futuro.
 */
export function instanteNoDia(dia: Date, minutos: number, agora: Date): Date {
  const inicio = startOfDayBR(dia).getTime()
  if (inicio !== startOfDayBR(agora).getTime()) {
    return new Date(inicio + Math.round(minutos * MIN_MS))
  }
  const decorrido = agora.getTime() - inicio
  return new Date(inicio + Math.floor((decorrido * Math.min(minutos, 1439)) / 1440))
}

/** Primeira atividade no dia (BR) de `dia`, ou null. */
export function primeiraAtividadeNoDia(instantes: Date[], dia: Date): Date | null {
  const alvo = startOfDayBR(dia).getTime()
  const doDia = instantes.filter((d) => startOfDayBR(d).getTime() === alvo)
  if (doDia.length === 0) return null
  return new Date(Math.min(...doDia.map((d) => d.getTime())))
}

// ── a) Dias de estudo ────────────────────────────────────────────────

export const JANELA_DIAS = 21
export const DIAS_CONSECUTIVOS = 7
export const TOTAL_DIAS_ESTUDO = 16

/**
 * Janela de 21 dias terminando hoje (fuso BR), com estudo em 16 deles: os
 * últimos 7 são consecutivos e terminam hoje; o 8º dia antes de hoje fica sem
 * estudo (para o streak ser exatamente 7) e os outros 9 são sorteados entre os
 * 13 dias mais antigos. Devolve o início de cada dia (BR), em ordem crescente.
 */
export function diasDeEstudo(hoje: Date, rng: Rng): Date[] {
  const hojeBR = startOfDayBR(hoje)
  const consecutivos = Array.from({ length: DIAS_CONSECUTIVOS }, (_, k) => addDaysBR(hojeBR, -k))
  const antigos = Array.from(
    { length: JANELA_DIAS - DIAS_CONSECUTIVOS - 1 },
    (_, k) => addDaysBR(hojeBR, -(DIAS_CONSECUTIVOS + 1 + k)),
  )
  const sorteados = embaralhar(antigos, rng).slice(0, TOTAL_DIAS_ESTUDO - DIAS_CONSECUTIVOS)
  return [...sorteados, ...consecutivos].sort((a, b) => a.getTime() - b.getTime())
}

// ── b) Streak ────────────────────────────────────────────────────────

export interface StreakCalculado {
  /** valor gravado em UserProfile.streak */
  streak: number
  longestStreak: number
  /** início (BR) do último dia com estudo */
  ultimoDia: Date | null
  /** o que effectiveStreak() mostraria hoje */
  efetivo: number
}

/**
 * Reproduz recordStudyActivity() (src/lib/xp.ts) dia a dia: na 1ª atividade de
 * cada dia, "estudou ontem → +1; senão → 1"; longest = max. O `efetivo` segue
 * effectiveStreak(): só vale se o último dia for hoje ou ontem.
 */
export function calcularStreak(dias: Date[], hoje: Date): StreakCalculado {
  const unicos = [...new Set(dias.map((d) => startOfDayBR(d).getTime()))].sort((a, b) => a - b)
  let streak = 0
  let longest = 0
  let ultimo: number | null = null
  for (const dia of unicos) {
    const estudouOntem = ultimo !== null && addDaysBR(new Date(ultimo), 1).getTime() === dia
    streak = estudouOntem ? streak + 1 : 1
    longest = Math.max(longest, streak)
    ultimo = dia
  }
  const hojeBR = startOfDayBR(hoje).getTime()
  const ontemBR = addDaysBR(new Date(hojeBR), -1).getTime()
  const efetivo = ultimo === hojeBR || ultimo === ontemBR ? streak : 0
  return { streak, longestStreak: longest, ultimoDia: ultimo === null ? null : new Date(ultimo), efetivo }
}

// ── Questões avulsas ─────────────────────────────────────────────────

export interface QuestaoBanco {
  id: string
  areaSlug: string | null
  correctId: string | null
  opcoes: string[]
}

export interface RespostaPlanejada {
  questionId: string
  areaSlug: string | null
  selectedId: string
  isCorrect: boolean
  /** segundos */
  timeSpent: number
  answeredAt: Date
}

/** Escolhe exatamente round(taxa × n) acertos; nos erros, uma alternativa errada real. */
function responder(
  questoes: QuestaoBanco[],
  taxaAcerto: number,
  rng: Rng,
): { questao: QuestaoBanco; selectedId: string; isCorrect: boolean }[] {
  const utilizaveis = questoes.filter(
    (q) => q.correctId !== null && q.opcoes.includes(q.correctId) && q.opcoes.length >= 2,
  )
  const nCertas = Math.round(taxaAcerto * utilizaveis.length)
  const certas = new Set(embaralhar(utilizaveis.map((_, i) => i), rng).slice(0, nCertas))
  return utilizaveis.map((questao, i) => {
    if (certas.has(i)) return { questao, selectedId: questao.correctId!, isCorrect: true }
    const erradas = questao.opcoes.filter((o) => o !== questao.correctId)
    return { questao, selectedId: escolher(erradas, rng), isCorrect: false }
  })
}

/**
 * Respostas a questões reais, distribuídas pelos dias de estudo (todo dia
 * recebe ao menos uma). timeSpent 60–180 s; horário a partir das 14:00 (BR).
 */
export function planoQuestoes(
  dias: Date[],
  porArea: { taxaAcerto: number; questoes: QuestaoBanco[] }[],
  agora: Date,
  rng: Rng,
): RespostaPlanejada[] {
  const todas = embaralhar(
    porArea.flatMap((a) => responder(a.questoes, a.taxaAcerto, rng)),
    rng,
  )
  const porDia = new Map<number, number>()
  return todas.map((r, i) => {
    const dia = dias[i % dias.length]
    const ordem = porDia.get(dia.getTime()) ?? 0
    porDia.set(dia.getTime(), ordem + 1)
    return {
      questionId: r.questao.id,
      areaSlug: r.questao.areaSlug,
      selectedId: r.selectedId,
      isCorrect: r.isCorrect,
      timeSpent: inteiro(rng, 60, 180),
      answeredAt: instanteNoDia(dia, 14 * 60 + ordem * 4, agora),
    }
  })
}

// ── c) Flashcards ────────────────────────────────────────────────────

export interface RevisaoPlanejada {
  flashcardId: string
  rating: 1 | 2 | 3 | 4
  stability: number
  difficulty: number
  elapsed: number
  scheduled: number
  nextReview: Date
  state: ReviewState
  reviewedAt: Date
  /** segundos gastos no card (para o tempo da sessão de flashcards) */
  tempoSegundos: number
}

function sortearRating(rng: Rng): 1 | 2 | 3 | 4 {
  const r = rng()
  if (r < 0.1) return 1
  if (r < 0.25) return 2
  if (r < 0.8) return 3
  return 4
}

/**
 * Sequência de revisões de cada card nos dias de estudo, com sm2() para
 * stability/difficulty/scheduled/state (mesmos defaults de
 * submitFlashcardReview: stability 1, difficulty 5). nextReview = data da
 * revisão + scheduled dias (o nextReview do sm2 é relativo a "agora", por
 * isso não é usado).
 *
 * - Os `vencidos` primeiros cards foram "abandonados": de 1 a 3 revisões,
 *   todas até anteontem; a última fica vencida hoje.
 * - Os demais começam num dos 5 últimos dias de estudo e são revisados sempre
 *   que vencem num dia de estudo, inclusive hoje; a última revisão não vence hoje.
 */
export function agendaFlashcards(
  cardIds: string[],
  dias: Date[],
  agora: Date,
  rng: Rng,
  vencidos = 8,
): RevisaoPlanejada[] {
  const hojeBR = startOfDayBR(agora)
  const limiteAbandonados = addDaysBR(hojeBR, -2)
  const diasAntigos = dias.filter((d) => d.getTime() <= limiteAbandonados.getTime())
  const diasRecentes = dias.slice(-5)
  const revisoes: RevisaoPlanejada[] = []

  cardIds.forEach((flashcardId, i) => {
    const abandonado = i < vencidos && diasAntigos.length > 0
    const inicio = escolher(abandonado ? diasAntigos : diasRecentes, rng)
    const limite = abandonado ? limiteAbandonados : hojeBR
    const maxRevisoes = abandonado ? inteiro(rng, 1, 3) : Infinity

    let dia: Date | undefined = inicio
    let anterior: RevisaoPlanejada | null = null
    let feitas = 0
    while (dia && feitas < maxRevisoes) {
      const reviewedAt = instanteNoDia(dia, 19 * 60 + i * 0.5, agora)
      const elapsed = anterior
        ? Math.max(0, Math.floor((reviewedAt.getTime() - anterior.reviewedAt.getTime()) / DIA_MS))
        : 0
      const rating = sortearRating(rng)
      const r = sm2({
        rating,
        stability: anterior?.stability ?? 1,
        difficulty: anterior?.difficulty ?? 5,
        elapsed,
      })
      const revisao: RevisaoPlanejada = {
        flashcardId,
        rating,
        stability: r.stability,
        difficulty: r.difficulty,
        elapsed,
        scheduled: r.scheduled,
        nextReview: new Date(reviewedAt.getTime() + r.scheduled * DIA_MS),
        state: r.state,
        reviewedAt,
        tempoSegundos: inteiro(rng, 20, 45),
      }
      revisoes.push(revisao)
      anterior = revisao
      feitas++

      const vence = startOfDayBR(revisao.nextReview).getTime()
      const atual: number = dia.getTime()
      dia = dias.find((d) => d.getTime() > atual && d.getTime() >= vence && d.getTime() <= limite.getTime())
    }
  })
  return revisoes
}

/**
 * Cards vencidos em `agora`:
 * - porUltimaRevisao: só a revisão mais recente de cada card (como a tela de revisão);
 * - revisoesVencidas: toda linha com nextReview <= agora (como o Dashboard conta hoje).
 */
export function contarVencidos(
  revisoes: Pick<RevisaoPlanejada, "flashcardId" | "reviewedAt" | "nextReview">[],
  agora: Date,
): { porUltimaRevisao: number; revisoesVencidas: number } {
  const ultima = new Map<string, Pick<RevisaoPlanejada, "reviewedAt" | "nextReview">>()
  for (const r of revisoes) {
    const atual = ultima.get(r.flashcardId)
    if (!atual || r.reviewedAt.getTime() > atual.reviewedAt.getTime()) ultima.set(r.flashcardId, r)
  }
  const vencido = (r: { nextReview: Date }) => r.nextReview.getTime() <= agora.getTime()
  return {
    porUltimaRevisao: [...ultima.values()].filter(vencido).length,
    revisoesVencidas: revisoes.filter(vencido).length,
  }
}

// ── Simulado ─────────────────────────────────────────────────────────

export interface RespostaSimuladoPlanejada {
  questionId: string
  selectedId: string | null
  isCorrect: boolean
  /** segundos */
  timeSpent: number
}

/**
 * Responde todas as questões do simulado: por área, round(taxa × n) acertos.
 * Questão sem alternativas fica sem resposta (selectedId null); questão sem
 * correctId recebe uma alternativa qualquer e conta como erro, como em saveAnswer().
 */
export function respostasSimulado(
  questoes: QuestaoBanco[],
  taxas: Record<string, number>,
  rng: Rng,
  taxaPadrao = 0.6,
): RespostaSimuladoPlanejada[] {
  const porArea = new Map<string, QuestaoBanco[]>()
  for (const q of questoes) {
    const area = q.areaSlug ?? "unknown"
    porArea.set(area, [...(porArea.get(area) ?? []), q])
  }
  const certas = new Set<string>()
  for (const [area, qs] of porArea) {
    const comGabarito = qs.filter((q) => q.correctId !== null && q.opcoes.includes(q.correctId))
    const n = Math.round((taxas[area] ?? taxaPadrao) * comGabarito.length)
    for (const q of embaralhar(comGabarito, rng).slice(0, n)) certas.add(q.id)
  }
  return questoes.map((q) => {
    const timeSpent = inteiro(rng, 80, 200)
    if (q.opcoes.length === 0) return { questionId: q.id, selectedId: null, isCorrect: false, timeSpent }
    if (certas.has(q.id)) return { questionId: q.id, selectedId: q.correctId, isCorrect: true, timeSpent }
    const erradas = q.opcoes.filter((o) => o !== q.correctId)
    const selectedId = escolher(erradas.length > 0 ? erradas : q.opcoes, rng)
    return { questionId: q.id, selectedId, isCorrect: selectedId === q.correctId, timeSpent }
  })
}

// ── d) Notas do simulado ─────────────────────────────────────────────

export interface NotasSimulado {
  scoreTotal: number
  scoreCN: number
  scoreCH: number
  scoreLCT: number
  scoreMT: number
}

/**
 * Cópia da lógica de finalizeSimulado() em src/app/actions/simulado.actions.ts:
 * pct por área = round(acertos/total × 100); scoreTotal = round(média dos pct
 * das áreas com questões), incluindo a área "unknown" (areaSlug nulo).
 * Só conta acerto com isCorrect && selectedId.
 */
export function notasSimulado(
  questoes: { questionId: string; areaSlug: string | null }[],
  respostas: { questionId: string; isCorrect: boolean; selectedId: string | null }[],
): NotasSimulado {
  const areaMap: Record<string, string> = {}
  for (const sq of questoes) areaMap[sq.questionId] = sq.areaSlug ?? "unknown"

  type AreaStats = { correct: number; total: number }
  const areaStats: Record<string, AreaStats> = {}
  for (const sq of questoes) {
    const area = areaMap[sq.questionId] ?? "unknown"
    if (!areaStats[area]) areaStats[area] = { correct: 0, total: 0 }
    areaStats[area].total++
  }
  for (const ans of respostas) {
    const area = areaMap[ans.questionId]
    if (!area || !areaStats[area]) continue
    if (ans.isCorrect && ans.selectedId) areaStats[area].correct++
  }

  const pct = (s: AreaStats) => (s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0)
  const vazio = { correct: 0, total: 0 }
  const areasWithQ = Object.values(areaStats).filter((s) => s.total > 0)
  return {
    scoreCN: pct(areaStats["ciencias-natureza"] ?? vazio),
    scoreCH: pct(areaStats["ciencias-humanas"] ?? vazio),
    scoreLCT: pct(areaStats["linguagens"] ?? vazio),
    scoreMT: pct(areaStats["matematica"] ?? vazio),
    scoreTotal:
      areasWithQ.length > 0
        ? Math.round(areasWithQ.reduce((sum, s) => sum + pct(s), 0) / areasWithQ.length)
        : 0,
  }
}

// ── e) XP ────────────────────────────────────────────────────────────

/** Valores de XP por atividade, com a origem de cada um. */
export const XP_REGRAS = {
  /** answerQuestion(): awardXP(userId, isCorrect ? 10 : 2), src/app/actions/question.actions.ts */
  questaoCerta: 10,
  questaoErrada: 2,
  /** submitFlashcardReview(): awardXP(userId, 5), src/app/actions/flashcard.actions.ts */
  flashcard: 5,
  /** evaluateEssay(): awardXP(userId, 20), src/app/actions/essay.actions.ts */
  redacao: 20,
} as const

/** finalizeSimulado(): awardXP(userId, Math.round(scoreTotal * 0.5) + 20), src/app/actions/simulado.actions.ts */
export function xpSimulado(scoreTotal: number): number {
  return Math.round(scoreTotal * 0.5) + 20
}

export interface XpDetalhado {
  questoes: number
  flashcards: number
  simulados: number
  redacoes: number
  total: number
}

/** Soma o XP das atividades pelas regras atuais (sem o XP das conquistas). */
export function xpDasAtividades(a: {
  respostas: { isCorrect: boolean }[]
  revisoesFlashcards: number
  simulados: { scoreTotal: number }[]
  redacoes: number
}): XpDetalhado {
  const questoes = a.respostas.reduce(
    (s, r) => s + (r.isCorrect ? XP_REGRAS.questaoCerta : XP_REGRAS.questaoErrada),
    0,
  )
  const flashcards = a.revisoesFlashcards * XP_REGRAS.flashcard
  const simulados = a.simulados.reduce((s, x) => s + xpSimulado(x.scoreTotal), 0)
  const redacoes = a.redacoes * XP_REGRAS.redacao
  return { questoes, flashcards, simulados, redacoes, total: questoes + flashcards + simulados + redacoes }
}

// ── Sessões de estudo ────────────────────────────────────────────────

export type TipoSessao = "QUESTIONS" | "FLASHCARDS" | "SIMULADO"

export interface SessaoPlanejada {
  type: TipoSessao
  /** início do dia (BR), como recordStudyActivity() grava */
  date: Date
  /** minutos */
  duration: number
}

/**
 * Uma StudySession por dia e tipo, com os minutos pelas regras do app:
 * - QUESTIONS: soma de min(30, round(timeSpent/60)) por resposta (answerQuestion);
 * - FLASHCARDS: min(180, round(segundos da sessão/60)) (recordFlashcardSessionTime);
 *   a linha existe mesmo com 0 min, porque submitFlashcardReview grava 0 min;
 * - SIMULADO: round(tempo total/60) (finalizeSimulado).
 */
export function sessoesDeEstudo(a: {
  respostas: Pick<RespostaPlanejada, "timeSpent" | "answeredAt">[]
  revisoes: Pick<RevisaoPlanejada, "tempoSegundos" | "reviewedAt">[]
  simulado: { finishedAt: Date; timeSpentTotal: number } | null
}): SessaoPlanejada[] {
  const sessoes = new Map<string, SessaoPlanejada>()
  const somar = (type: TipoSessao, instante: Date, minutos: number) => {
    const date = startOfDayBR(instante)
    const chave = `${type}:${date.getTime()}`
    const atual = sessoes.get(chave)
    if (atual) atual.duration += minutos
    else sessoes.set(chave, { type, date, duration: minutos })
  }

  for (const r of a.respostas) somar("QUESTIONS", r.answeredAt, Math.min(30, Math.round(r.timeSpent / 60)))

  const segundosPorDia = new Map<number, { instante: Date; segundos: number }>()
  for (const r of a.revisoes) {
    const dia = startOfDayBR(r.reviewedAt).getTime()
    const atual = segundosPorDia.get(dia) ?? { instante: r.reviewedAt, segundos: 0 }
    atual.segundos += r.tempoSegundos
    segundosPorDia.set(dia, atual)
  }
  for (const { instante, segundos } of segundosPorDia.values()) {
    somar("FLASHCARDS", instante, Math.min(180, Math.round(segundos / 60)))
  }

  if (a.simulado) somar("SIMULADO", a.simulado.finishedAt, Math.round(a.simulado.timeSpentTotal / 60))

  return [...sessoes.values()].sort((x, y) => x.date.getTime() - y.date.getTime() || x.type.localeCompare(y.type))
}
