/**
 * Testes de posse da tentativa de simulado.
 *
 * Um usuário não pode responder, marcar nem finalizar a tentativa (attemptId)
 * de outra pessoa. A proteção é a busca da tentativa com where { id, userId }:
 * com o attemptId de outro, ela não encontra nada. Sem banco real (Prisma mockado).
 */
import { describe, it, expect, vi, beforeEach } from "vitest"

const dbMock = vi.hoisted(() => ({
  userSimulado: { findFirst: vi.fn(), update: vi.fn(), create: vi.fn() },
  userSimuladoAnswer: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
  question: { findUnique: vi.fn() },
}))
const authMock = vi.hoisted(() => vi.fn())
const awardXPMock = vi.hoisted(() => vi.fn())
const recordStudyActivityMock = vi.hoisted(() => vi.fn())
const checkAchievementsMock = vi.hoisted(() => vi.fn())
const revalidateMock = vi.hoisted(() => vi.fn())

vi.mock("@/lib/db", () => ({ db: dbMock }))
vi.mock("@/lib/auth", () => ({ auth: authMock }))
vi.mock("@/lib/xp", () => ({ awardXP: awardXPMock, recordStudyActivity: recordStudyActivityMock }))
vi.mock("@/lib/achievements", () => ({ checkAchievements: checkAchievementsMock }))
vi.mock("next/cache", () => ({ revalidatePath: revalidateMock }))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))

import { saveAnswer, toggleMarkForReview, finalizeSimulado } from "./simulado.actions"

const SESSAO = { user: { id: "u1" } }

/** Nada foi gravado nem pontuado. */
function esperarNadaGravado() {
  expect(dbMock.userSimuladoAnswer.create).not.toHaveBeenCalled()
  expect(dbMock.userSimuladoAnswer.update).not.toHaveBeenCalled()
  expect(dbMock.userSimulado.update).not.toHaveBeenCalled()
  expect(awardXPMock).not.toHaveBeenCalled()
  expect(recordStudyActivityMock).not.toHaveBeenCalled()
  expect(checkAchievementsMock).not.toHaveBeenCalled()
}

beforeEach(() => {
  vi.clearAllMocks()
  authMock.mockResolvedValue(SESSAO)
  // Padrão: a tentativa NÃO é do usuário da sessão (a busca por { id, userId } não acha).
  dbMock.userSimulado.findFirst.mockResolvedValue(null)
  dbMock.question.findUnique.mockResolvedValue({ correctId: "opt-certa" })
  dbMock.userSimuladoAnswer.findFirst.mockResolvedValue(null)
  checkAchievementsMock.mockResolvedValue([])
})

describe("sem sessão: lança Unauthorized e não faz nada", () => {
  it.each([
    ["saveAnswer", () => saveAnswer("att-1", "q1", "opt-certa", 30)],
    ["toggleMarkForReview", () => toggleMarkForReview("att-1", "q1")],
    ["finalizeSimulado", () => finalizeSimulado("att-1", 600)],
  ])("%s", async (_nome, chamar) => {
    authMock.mockResolvedValue(null)

    await expect(chamar()).rejects.toThrow("Unauthorized")

    expect(dbMock.userSimulado.findFirst).not.toHaveBeenCalled()
    expect(dbMock.question.findUnique).not.toHaveBeenCalled()
    esperarNadaGravado()
  })
})

describe("attemptId de OUTRO usuário", () => {
  it("saveAnswer não grava a resposta", async () => {
    await expect(saveAnswer("att-de-outro", "q1", "opt-certa", 30)).resolves.toBeUndefined()

    expect(dbMock.userSimulado.findFirst).toHaveBeenCalledWith({
      where: { id: "att-de-outro", userId: "u1", status: "IN_PROGRESS" },
      select: { id: true },
    })
    expect(dbMock.question.findUnique).not.toHaveBeenCalled()
    esperarNadaGravado()
  })

  it("toggleMarkForReview lança Unauthorized e não marca nada", async () => {
    await expect(toggleMarkForReview("att-de-outro", "q1")).rejects.toThrow("Unauthorized")

    expect(dbMock.userSimulado.findFirst).toHaveBeenCalledWith({
      where: { id: "att-de-outro", userId: "u1" },
      select: { id: true },
    })
    expect(dbMock.userSimuladoAnswer.findFirst).not.toHaveBeenCalled()
    esperarNadaGravado()
  })

  it("finalizeSimulado não finaliza e não dá XP", async () => {
    await expect(finalizeSimulado("att-de-outro", 600)).rejects.toThrow("Attempt not found")

    expect(dbMock.userSimulado.findFirst.mock.calls[0][0].where).toEqual({ id: "att-de-outro", userId: "u1" })
    esperarNadaGravado()
    expect(revalidateMock).not.toHaveBeenCalled()
  })
})

describe("tentativa do próprio usuário", () => {
  it("saveAnswer grava a resposta com o acerto calculado pelo gabarito", async () => {
    dbMock.userSimulado.findFirst.mockResolvedValue({ id: "att-1" })

    await saveAnswer("att-1", "q1", "opt-certa", 45)

    expect(dbMock.userSimuladoAnswer.create).toHaveBeenCalledWith({
      data: { userSimuladoId: "att-1", questionId: "q1", selectedId: "opt-certa", isCorrect: true, timeSpent: 45 },
    })
  })

  it("toggleMarkForReview marca a questão", async () => {
    dbMock.userSimulado.findFirst.mockResolvedValue({ id: "att-1" })

    await expect(toggleMarkForReview("att-1", "q1")).resolves.toEqual({ marked: true })
    expect(dbMock.userSimuladoAnswer.create.mock.calls[0][0].data).toMatchObject({
      userSimuladoId: "att-1",
      questionId: "q1",
      markedForReview: true,
    })
  })

  it("finalizeSimulado calcula as notas por área e dá round(score × 0.5) + 20 de XP", async () => {
    const q = (id: string, area: string | null) => ({ questionId: id, question: { areaSlug: area } })
    dbMock.userSimulado.findFirst.mockResolvedValue({
      id: "att-1",
      userId: "u1",
      status: "IN_PROGRESS",
      simulado: {
        questions: [
          q("cn1", "ciencias-natureza"),
          q("cn2", "ciencias-natureza"),
          q("cn3", "ciencias-natureza"),
          q("cn4", "ciencias-natureza"),
          q("ch1", "ciencias-humanas"),
          q("ch2", "ciencias-humanas"),
          q("lc1", "linguagens"),
          q("lc2", "linguagens"),
          q("mt1", "matematica"),
          q("mt2", "matematica"),
          q("mt3", "matematica"),
        ],
      },
      answers: [
        { questionId: "cn1", isCorrect: true, selectedId: "a" },
        { questionId: "cn2", isCorrect: true, selectedId: "a" },
        { questionId: "cn3", isCorrect: true, selectedId: "a" },
        { questionId: "cn4", isCorrect: false, selectedId: "b" },
        { questionId: "ch1", isCorrect: true, selectedId: "a" },
        { questionId: "ch2", isCorrect: true, selectedId: null }, // só marcada: não conta
        { questionId: "lc1", isCorrect: true, selectedId: "a" },
        { questionId: "lc2", isCorrect: true, selectedId: "a" },
        { questionId: "mt1", isCorrect: true, selectedId: "a" },
      ],
    })

    const r = await finalizeSimulado("att-1", 3000)

    expect(r).toEqual({ success: true, newAchievements: [] })
    // CN 3/4 = 75; CH 1/2 = 50; LCT 2/2 = 100; MT 1/3 = 33; total = round(258 / 4) = 65
    const update = dbMock.userSimulado.update.mock.calls[0][0]
    expect(update.where).toEqual({ id: "att-1" })
    expect(update.data).toMatchObject({
      status: "COMPLETED",
      scoreCN: 75,
      scoreCH: 50,
      scoreLCT: 100,
      scoreMT: 33,
      scoreTotal: 65,
      timeSpent: 3000,
    })
    expect(update.data.finishedAt).toBeInstanceOf(Date)
    expect(awardXPMock).toHaveBeenCalledTimes(1)
    expect(awardXPMock).toHaveBeenCalledWith("u1", Math.round(65 * 0.5) + 20) // 53
    expect(recordStudyActivityMock).toHaveBeenCalledWith("u1", 50, "SIMULADO") // 3000 s = 50 min
    expect(checkAchievementsMock).toHaveBeenCalledWith("u1")
  })

  it("finalizeSimulado de tentativa já concluída não dá XP de novo", async () => {
    dbMock.userSimulado.findFirst.mockResolvedValue({
      id: "att-1",
      status: "COMPLETED",
      simulado: { questions: [] },
      answers: [],
    })

    await expect(finalizeSimulado("att-1", 600)).resolves.toEqual({ success: true, newAchievements: [] })
    esperarNadaGravado()
  })
})
