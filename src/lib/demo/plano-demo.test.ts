import { describe, it, expect } from "vitest"
import { startOfDayBR, addDaysBR } from "@/lib/date-br"
import {
  SEMENTE_DEMO,
  TOTAL_DIAS_ESTUDO,
  JANELA_DIAS,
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
  xpSimulado,
  sessoesDeEstudo,
  type QuestaoBanco,
} from "./plano-demo"

// 30/11/2026 15:00 em Brasília (18:00 UTC)
const AGORA = new Date("2026-11-30T18:00:00.000Z")
const HOJE = startOfDayBR(AGORA)
const dia = (offset: number) => addDaysBR(HOJE, offset)

function questoesFake(area: string, n: number): QuestaoBanco[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `${area}-q${i}`,
    areaSlug: area,
    correctId: `${area}-q${i}-A`,
    opcoes: ["A", "B", "C", "D", "E"].map((l) => `${area}-q${i}-${l}`),
  }))
}

const CARDS = Array.from({ length: 40 }, (_, i) => `card-${i}`)

describe("criarRng", () => {
  it("é determinístico e fica em [0, 1)", () => {
    const a = criarRng(SEMENTE_DEMO)
    const b = criarRng(SEMENTE_DEMO)
    const xs = Array.from({ length: 100 }, () => a())
    expect(Array.from({ length: 100 }, () => b())).toEqual(xs)
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true)
  })
})

describe("diasDeEstudo", () => {
  const dias = diasDeEstudo(AGORA, criarRng(SEMENTE_DEMO))

  it("tem 16 dias na janela de 21, em ordem e sem repetição", () => {
    expect(dias).toHaveLength(TOTAL_DIAS_ESTUDO)
    expect(new Set(dias.map((d) => d.getTime())).size).toBe(TOTAL_DIAS_ESTUDO)
    for (let i = 1; i < dias.length; i++) expect(dias[i].getTime()).toBeGreaterThan(dias[i - 1].getTime())
    expect(dias[0].getTime()).toBeGreaterThanOrEqual(dia(-(JANELA_DIAS - 1)).getTime())
    expect(dias.every((d) => d.getTime() === startOfDayBR(d).getTime())).toBe(true)
  })

  it("os últimos 7 dias são consecutivos e terminam hoje; o 8º dia antes não tem estudo", () => {
    expect(dias.slice(-7).map((d) => d.getTime())).toEqual([-6, -5, -4, -3, -2, -1, 0].map((k) => dia(k).getTime()))
    expect(dias.some((d) => d.getTime() === dia(-7).getTime())).toBe(false)
  })
})

describe("calcularStreak", () => {
  it("o streak calculado bate com os dias de estudo da demo", () => {
    const dias = diasDeEstudo(AGORA, criarRng(SEMENTE_DEMO))
    const s = calcularStreak(dias, AGORA)
    expect(s.streak).toBe(7)
    expect(s.efetivo).toBe(7)
    expect(s.longestStreak).toBeGreaterThanOrEqual(7)
    expect(s.ultimoDia?.getTime()).toBe(HOJE.getTime())
  })

  it("segue a regra de recordStudyActivity: buraco reinicia em 1, longest guarda o máximo", () => {
    const s = calcularStreak([dia(-9), dia(-8), dia(-7), dia(-6), dia(-3), dia(-2)], AGORA)
    expect(s.streak).toBe(2)
    expect(s.longestStreak).toBe(4)
    expect(s.efetivo).toBe(0) // último estudo anteontem → effectiveStreak dá 0
  })

  it("estudou ontem (não hoje) → efetivo mantém o streak", () => {
    const s = calcularStreak([dia(-2), dia(-1)], AGORA)
    expect(s.streak).toBe(2)
    expect(s.efetivo).toBe(2)
  })

  it("sem dias → tudo zerado", () => {
    expect(calcularStreak([], AGORA)).toEqual({ streak: 0, longestStreak: 0, ultimoDia: null, efetivo: 0 })
  })
})

describe("instanteNoDia", () => {
  it("em dia passado usa o horário pedido; hoje nunca passa de agora", () => {
    expect(instanteNoDia(dia(-1), 19 * 60, AGORA).getTime()).toBe(dia(-1).getTime() + 19 * 3_600_000)
    const hojeTarde = instanteNoDia(HOJE, 23 * 60, AGORA)
    expect(hojeTarde.getTime()).toBeLessThan(AGORA.getTime())
    expect(hojeTarde.getTime()).toBeGreaterThanOrEqual(HOJE.getTime())
  })

  it("primeiraAtividadeNoDia pega o menor instante do dia", () => {
    const a = instanteNoDia(HOJE, 14 * 60, AGORA)
    const b = instanteNoDia(HOJE, 19 * 60, AGORA)
    expect(primeiraAtividadeNoDia([b, a, instanteNoDia(dia(-1), 60, AGORA)], HOJE)).toEqual(a)
    expect(primeiraAtividadeNoDia([b], dia(-2))).toBeNull()
  })
})

describe("planoQuestoes", () => {
  const dias = diasDeEstudo(AGORA, criarRng(SEMENTE_DEMO))
  const respostas = planoQuestoes(
    dias,
    [
      { taxaAcerto: 0.68, questoes: questoesFake("ciencias-natureza", 30) },
      { taxaAcerto: 0.55, questoes: questoesFake("matematica", 30) },
    ],
    AGORA,
    criarRng(SEMENTE_DEMO),
  )

  it("acerta exatamente round(taxa × n) por área e erra com alternativa real", () => {
    const cn = respostas.filter((r) => r.areaSlug === "ciencias-natureza")
    const mt = respostas.filter((r) => r.areaSlug === "matematica")
    expect(cn.filter((r) => r.isCorrect)).toHaveLength(20)
    expect(mt.filter((r) => r.isCorrect)).toHaveLength(17)
    for (const r of respostas) {
      expect(r.selectedId.startsWith(r.questionId)).toBe(true)
      expect(r.isCorrect).toBe(r.selectedId === `${r.questionId}-A`)
      expect(r.timeSpent).toBeGreaterThanOrEqual(60)
      expect(r.timeSpent).toBeLessThanOrEqual(180)
    }
  })

  it("todo dia de estudo recebe questão e nada fica no futuro", () => {
    const diasComQuestao = new Set(respostas.map((r) => startOfDayBR(r.answeredAt).getTime()))
    expect(diasComQuestao.size).toBe(dias.length)
    expect(respostas.every((r) => r.answeredAt.getTime() <= AGORA.getTime())).toBe(true)
  })

  it("ignora questão sem gabarito ou sem alternativa errada", () => {
    const r = planoQuestoes(
      [HOJE],
      [{ taxaAcerto: 1, questoes: [{ id: "x", areaSlug: "linguagens", correctId: null, opcoes: ["a", "b"] }, { id: "y", areaSlug: "linguagens", correctId: "y1", opcoes: ["y1"] }] }],
      AGORA,
      criarRng(1),
    )
    expect(r).toEqual([])
  })
})

describe("agendaFlashcards", () => {
  const dias = diasDeEstudo(AGORA, criarRng(SEMENTE_DEMO))
  const revisoes = agendaFlashcards(CARDS, dias, AGORA, criarRng(SEMENTE_DEMO), 8)

  it("8 cards têm a revisão MAIS RECENTE vencida hoje; os demais não", () => {
    expect(contarVencidos(revisoes, AGORA).porUltimaRevisao).toBe(8)
  })

  it("todo card tem ao menos uma revisão, sempre num dia de estudo e nunca no futuro", () => {
    const diasSet = new Set(dias.map((d) => d.getTime()))
    expect(new Set(revisoes.map((r) => r.flashcardId)).size).toBe(CARDS.length)
    for (const r of revisoes) {
      expect(diasSet.has(startOfDayBR(r.reviewedAt).getTime())).toBe(true)
      expect(r.reviewedAt.getTime()).toBeLessThanOrEqual(AGORA.getTime())
    }
  })

  it("nextReview = data da revisão + scheduled dias, e a próxima revisão só ocorre no dia do vencimento ou depois", () => {
    const porCard = new Map<string, typeof revisoes>()
    for (const r of revisoes) porCard.set(r.flashcardId, [...(porCard.get(r.flashcardId) ?? []), r])
    for (const lista of porCard.values()) {
      lista.forEach((r, i) => {
        expect(r.nextReview.getTime()).toBe(r.reviewedAt.getTime() + r.scheduled * 86_400_000)
        if (i > 0) {
          expect(startOfDayBR(r.reviewedAt).getTime()).toBeGreaterThanOrEqual(
            startOfDayBR(lista[i - 1].nextReview).getTime(),
          )
        }
      })
    }
  })

  it("contarVencidos separa a última revisão de todas as linhas vencidas", () => {
    const r = [
      { flashcardId: "a", reviewedAt: dia(-3), nextReview: dia(-2) },
      { flashcardId: "a", reviewedAt: dia(-2), nextReview: dia(1) },
      { flashcardId: "b", reviewedAt: dia(-4), nextReview: dia(-3) },
    ]
    expect(contarVencidos(r, AGORA)).toEqual({ porUltimaRevisao: 1, revisoesVencidas: 2 })
  })
})

describe("notasSimulado", () => {
  it("dá o mesmo resultado que finalizeSimulado num caso conhecido", () => {
    const questoes = [
      { questionId: "cn1", areaSlug: "ciencias-natureza" },
      { questionId: "cn2", areaSlug: "ciencias-natureza" },
      { questionId: "cn3", areaSlug: "ciencias-natureza" },
      { questionId: "cn4", areaSlug: "ciencias-natureza" },
      { questionId: "ch1", areaSlug: "ciencias-humanas" },
      { questionId: "ch2", areaSlug: "ciencias-humanas" },
      { questionId: "lc1", areaSlug: "linguagens" },
      { questionId: "lc2", areaSlug: "linguagens" },
      { questionId: "mt1", areaSlug: "matematica" },
      { questionId: "mt2", areaSlug: "matematica" },
      { questionId: "mt3", areaSlug: "matematica" },
    ]
    const respostas = [
      { questionId: "cn1", isCorrect: true, selectedId: "x" },
      { questionId: "cn2", isCorrect: true, selectedId: "x" },
      { questionId: "cn3", isCorrect: true, selectedId: "x" },
      { questionId: "cn4", isCorrect: false, selectedId: "x" },
      { questionId: "ch1", isCorrect: true, selectedId: "x" },
      { questionId: "ch2", isCorrect: true, selectedId: null }, // sem alternativa: não conta
      { questionId: "lc1", isCorrect: true, selectedId: "x" },
      { questionId: "lc2", isCorrect: true, selectedId: "x" },
      { questionId: "mt1", isCorrect: true, selectedId: "x" },
    ]
    // CN 3/4 = 75; CH 1/2 = 50; LCT 2/2 = 100; MT 1/3 = round(33.3) = 33
    // total = round((75 + 50 + 100 + 33) / 4) = round(64.5) = 65
    expect(notasSimulado(questoes, respostas)).toEqual({
      scoreCN: 75,
      scoreCH: 50,
      scoreLCT: 100,
      scoreMT: 33,
      scoreTotal: 65,
    })
  })

  it("questão com areaSlug nulo entra na média como área 'unknown', como no app", () => {
    const notas = notasSimulado(
      [
        { questionId: "a", areaSlug: "matematica" },
        { questionId: "b", areaSlug: null },
      ],
      [{ questionId: "a", isCorrect: true, selectedId: "x" }],
    )
    expect(notas.scoreMT).toBe(100)
    expect(notas.scoreTotal).toBe(50) // média de MT (100) e unknown (0)
  })

  it("respostasSimulado + notasSimulado: acertos por área seguem as taxas", () => {
    const questoes = [...questoesFake("ciencias-natureza", 20), ...questoesFake("matematica", 20)]
    const respostas = respostasSimulado(questoes, { "ciencias-natureza": 0.7, matematica: 0.5 }, criarRng(3))
    expect(respostas).toHaveLength(40)
    const notas = notasSimulado(
      questoes.map((q) => ({ questionId: q.id, areaSlug: q.areaSlug })),
      respostas,
    )
    expect(notas.scoreCN).toBe(70)
    expect(notas.scoreMT).toBe(50)
    expect(notas.scoreTotal).toBe(60)
  })
})

describe("xpDasAtividades", () => {
  it("soma pelas regras atuais do app", () => {
    const xp = xpDasAtividades({
      respostas: [{ isCorrect: true }, { isCorrect: true }, { isCorrect: false }],
      revisoesFlashcards: 4,
      simulados: [{ scoreTotal: 65 }],
      redacoes: 1,
    })
    expect(xp).toEqual({
      questoes: 10 + 10 + 2,
      flashcards: 4 * 5,
      simulados: Math.round(65 * 0.5) + 20, // 53
      redacoes: 20,
      total: 22 + 20 + 53 + 20,
    })
    expect(xpSimulado(65)).toBe(53)
  })
})

describe("sessoesDeEstudo", () => {
  it("uma sessão por dia e tipo, com os minutos pelas regras do app", () => {
    const sessoes = sessoesDeEstudo({
      respostas: [
        { timeSpent: 90, answeredAt: instanteNoDia(dia(-1), 14 * 60, AGORA) }, // round(1.5) = 2
        { timeSpent: 150, answeredAt: instanteNoDia(dia(-1), 15 * 60, AGORA) }, // round(2.5) = 3
        { timeSpent: 3600, answeredAt: instanteNoDia(HOJE, 14 * 60, AGORA) }, // teto de 30
      ],
      revisoes: [
        { tempoSegundos: 20, reviewedAt: instanteNoDia(dia(-1), 19 * 60, AGORA) }, // 20 s → 0 min
        { tempoSegundos: 40, reviewedAt: instanteNoDia(HOJE, 19 * 60, AGORA) },
        { tempoSegundos: 50, reviewedAt: instanteNoDia(HOJE, 19 * 60 + 1, AGORA) }, // 90 s → 2 min
      ],
      simulado: { finishedAt: instanteNoDia(dia(-5), 13 * 60, AGORA), timeSpentTotal: 5 * 3600 + 20 },
    })
    expect(sessoes).toEqual([
      { type: "SIMULADO", date: dia(-5), duration: 300 },
      { type: "FLASHCARDS", date: dia(-1), duration: 0 },
      { type: "QUESTIONS", date: dia(-1), duration: 5 },
      { type: "FLASHCARDS", date: HOJE, duration: 2 },
      { type: "QUESTIONS", date: HOJE, duration: 30 },
    ])
  })
})

describe("determinismo", () => {
  function gerarTudo() {
    const rng = criarRng(SEMENTE_DEMO)
    const dias = diasDeEstudo(AGORA, rng)
    const respostas = planoQuestoes(dias, [{ taxaAcerto: 0.7, questoes: questoesFake("linguagens", 30) }], AGORA, rng)
    const revisoes = agendaFlashcards(CARDS, dias, AGORA, rng)
    return { dias, respostas, revisoes }
  }

  it("mesma semente e mesmo 'agora' → mesmo resultado", () => {
    expect(gerarTudo()).toEqual(gerarTudo())
  })

  it("semente diferente → resultado diferente", () => {
    const outra = diasDeEstudo(AGORA, criarRng(SEMENTE_DEMO + 1))
    const base = diasDeEstudo(AGORA, criarRng(SEMENTE_DEMO))
    expect(outra.map((d) => d.getTime())).not.toEqual(base.map((d) => d.getTime()))
  })
})
