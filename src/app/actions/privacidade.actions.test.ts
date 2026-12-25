/**
 * Testes dos direitos do titular (LGPD Art. 18): exportar dados e excluir conta.
 *
 * As duas ações pedem a senha de novo e só podem tocar nos dados de quem está
 * logado. Os testes conferem a autorização, a checagem de senha e o filtro por
 * userId de cada consulta, sem banco real (Prisma mockado).
 */
import { describe, it, expect, vi, beforeEach } from "vitest"
import bcrypt from "bcryptjs"

const dbMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), delete: vi.fn() },
  userProfile: { findUnique: vi.fn() },
  studySession: { findMany: vi.fn() },
  userQuestion: { findMany: vi.fn() },
  flashcardReview: { findMany: vi.fn() },
  userSimulado: { findMany: vi.fn() },
  essay: { findMany: vi.fn() },
  note: { findMany: vi.fn() },
  videoWatched: { findMany: vi.fn() },
  userAchievement: { findMany: vi.fn() },
  flashcard: { deleteMany: vi.fn() },
  flashcardDeck: { deleteMany: vi.fn() },
  $transaction: vi.fn(),
}))
const authMock = vi.hoisted(() => vi.fn())

vi.mock("@/lib/db", () => ({ db: dbMock }))
vi.mock("@/lib/auth", () => ({ auth: authMock }))

import { exportarMeusDados, excluirMinhaConta } from "./privacidade.actions"

const SESSAO = { user: { id: "u1" } }
const SENHA = "SenhaCerta1"
// bcrypt de verdade (custo baixo só pra ser rápido): a action usa bcrypt.compare.
const HASH = bcrypt.hashSync(SENHA, 4)

/** Todas as funções de consulta/escrita do mock, exceto a leitura da senha. */
const leiturasDeDados = () => [
  dbMock.userProfile.findUnique,
  dbMock.studySession.findMany,
  dbMock.userQuestion.findMany,
  dbMock.flashcardReview.findMany,
  dbMock.userSimulado.findMany,
  dbMock.essay.findMany,
  dbMock.note.findMany,
  dbMock.videoWatched.findMany,
  dbMock.userAchievement.findMany,
]
const escritas = () => [dbMock.user.delete, dbMock.flashcard.deleteMany, dbMock.flashcardDeck.deleteMany, dbMock.$transaction]

function todosOsMocksDoBanco() {
  return [dbMock.user.findUnique, ...leiturasDeDados(), ...escritas()]
}

beforeEach(() => {
  vi.clearAllMocks()
  authMock.mockResolvedValue(SESSAO)
  // 1ª chamada de user.findUnique = conferirSenha; a 2ª (exportar) = dados da conta.
  dbMock.user.findUnique.mockImplementation(({ select }: { select: Record<string, boolean> }) =>
    Promise.resolve(select.password ? { password: HASH } : { id: "u1", name: "Ana", email: "ana@x.com" }),
  )
  for (const fn of leiturasDeDados()) fn.mockResolvedValue([])
  dbMock.userProfile.findUnique.mockResolvedValue({ userId: "u1" })
  dbMock.flashcard.deleteMany.mockResolvedValue({ count: 0 })
  dbMock.flashcardDeck.deleteMany.mockResolvedValue({ count: 0 })
  dbMock.user.delete.mockResolvedValue({ id: "u1" })
  dbMock.$transaction.mockImplementation((ops: Promise<unknown>[]) => Promise.all(ops))
})

describe.each([
  ["exportarMeusDados", exportarMeusDados],
  ["excluirMinhaConta", excluirMinhaConta],
] as const)("%s: autorização", (_nome, acao) => {
  it("sem sessão devolve 'Não autorizado' e não consulta o banco", async () => {
    authMock.mockResolvedValue(null)

    const r = await acao(SENHA)

    expect(r).toEqual({ success: false, error: "Não autorizado" })
    for (const fn of todosOsMocksDoBanco()) expect(fn).not.toHaveBeenCalled()
  })

  it("sessão sem user.id também é recusada", async () => {
    authMock.mockResolvedValue({ user: {} })

    expect(await acao(SENHA)).toEqual({ success: false, error: "Não autorizado" })
    for (const fn of todosOsMocksDoBanco()) expect(fn).not.toHaveBeenCalled()
  })

  it("senha errada é recusada: só a senha é lida, nenhum dado é lido nem apagado", async () => {
    const r = await acao("SenhaErrada9")

    expect(r).toEqual({ success: false, error: "Senha incorreta." })
    // A única leitura é a da própria senha, do usuário da sessão.
    expect(dbMock.user.findUnique).toHaveBeenCalledTimes(1)
    expect(dbMock.user.findUnique).toHaveBeenCalledWith({ where: { id: "u1" }, select: { password: true } })
    for (const fn of [...leiturasDeDados(), ...escritas()]) expect(fn).not.toHaveBeenCalled()
  })

  it("conta não encontrada é recusada sem ler nem apagar nada", async () => {
    dbMock.user.findUnique.mockResolvedValue(null)

    expect(await acao(SENHA)).toEqual({ success: false, error: "Conta não encontrada." })
    for (const fn of [...leiturasDeDados(), ...escritas()]) expect(fn).not.toHaveBeenCalled()
  })
})

describe("exportarMeusDados", () => {
  it("com a senha certa exporta tudo, sem a senha em hash", async () => {
    const r = await exportarMeusDados(SENHA)

    expect(r.success).toBe(true)
    expect(r.dados).toMatchObject({
      conta: { id: "u1", name: "Ana", email: "ana@x.com" },
      perfil: { userId: "u1" },
      sessoesDeEstudo: [],
      questoesRespondidas: [],
      revisoesDeFlashcard: [],
      simulados: [],
      redacoes: [],
      anotacoes: [],
      videosAssistidos: [],
      conquistas: [],
    })
    // a consulta da conta não pede o campo password
    const consultaConta = dbMock.user.findUnique.mock.calls.find(([a]) => !a.select.password)![0]
    expect(consultaConta.select.password).toBeUndefined()
    expect(JSON.stringify(r.dados)).not.toContain(HASH)
  })

  it("todas as consultas filtram pelo userId da sessão", async () => {
    await exportarMeusDados(SENHA)

    for (const [args] of dbMock.user.findUnique.mock.calls) expect(args.where).toEqual({ id: "u1" })
    for (const fn of leiturasDeDados()) {
      expect(fn).toHaveBeenCalledTimes(1)
      expect(fn.mock.calls[0][0].where).toEqual({ userId: "u1" })
    }
  })

  it("não apaga nada", async () => {
    await exportarMeusDados(SENHA)
    for (const fn of escritas()) expect(fn).not.toHaveBeenCalled()
  })

  it("falha do banco devolve mensagem genérica, sem detalhes", async () => {
    dbMock.essay.findMany.mockRejectedValue(new Error("connect ECONNREFUSED db.interno:5432 (userId=u1)"))

    const r = await exportarMeusDados(SENHA)

    expect(r).toEqual({ success: false, error: "Não foi possível gerar seus dados agora." })
  })
})

describe("excluirMinhaConta", () => {
  it("com a senha certa apaga só os cards e decks privados do usuário e o próprio usuário, numa transação", async () => {
    const r = await excluirMinhaConta(SENHA)

    expect(r).toEqual({ success: true })
    // Os cards saem antes do deck: órfãos (SetNull), ficariam visíveis para todos.
    expect(dbMock.flashcard.deleteMany).toHaveBeenCalledWith({
      where: { deck: { is: { userId: "u1", isPublic: false } } },
    })
    expect(dbMock.flashcard.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(
      dbMock.flashcardDeck.deleteMany.mock.invocationCallOrder[0],
    )
    expect(dbMock.flashcardDeck.deleteMany).toHaveBeenCalledTimes(1)
    expect(dbMock.flashcardDeck.deleteMany).toHaveBeenCalledWith({ where: { userId: "u1", isPublic: false } })
    expect(dbMock.user.delete).toHaveBeenCalledTimes(1)
    expect(dbMock.user.delete).toHaveBeenCalledWith({ where: { id: "u1" } })
    expect(dbMock.$transaction).toHaveBeenCalledTimes(1)
    expect(dbMock.$transaction.mock.calls[0][0]).toHaveLength(3)
  })

  it("nunca toca em dados de outro userId", async () => {
    authMock.mockResolvedValue({ user: { id: "u2" } })

    await excluirMinhaConta(SENHA)

    const wheres = [
      ...dbMock.user.findUnique.mock.calls,
      ...dbMock.flashcard.deleteMany.mock.calls,
      ...dbMock.flashcardDeck.deleteMany.mock.calls,
      ...dbMock.user.delete.mock.calls,
    ].map(([args]) => JSON.stringify(args.where))
    expect(wheres.length).toBe(4)
    for (const w of wheres) {
      expect(w).toContain('"u2"')
      expect(w).not.toContain('"u1"')
    }
  })

  it("não lê os dados da pessoa (só apaga)", async () => {
    await excluirMinhaConta(SENHA)
    for (const fn of leiturasDeDados()) expect(fn).not.toHaveBeenCalled()
  })

  it("falha do banco devolve mensagem genérica, sem detalhes", async () => {
    dbMock.$transaction.mockRejectedValue(
      new Error("Foreign key constraint failed on the field: `UserSimulado_userId_fkey` (u1)"),
    )

    const r = await excluirMinhaConta(SENHA)

    expect(r).toEqual({ success: false, error: "Não foi possível excluir a conta agora." })
  })
})
