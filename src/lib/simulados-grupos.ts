export type AbaSimulados = "enem" | "vestibulares"

const TREINOS = "Treinos"
const ORDEM_ENEM = ["ENEM", "ENEM PPL", TREINOS]

/** Nome da prova sem o ano: "ENEM PPL 2020" → "ENEM PPL". Sem ano no título, é treino avulso. */
function provaDoTitulo(titulo: string): string {
  return titulo.match(/^(.+?)\s+(?:19|20)\d{2}/)?.[1] ?? TREINOS
}

function abaDoTitulo(titulo: string): AbaSimulados {
  return ORDEM_ENEM.includes(provaDoTitulo(titulo)) ? "enem" : "vestibulares"
}

/** "2024.1" vem antes de "2023": edição mais recente primeiro. */
function edicao(titulo: string): number {
  return Number(titulo.match(/(?:19|20)\d{2}(?:\.\d)?/)?.[0] ?? 0)
}

/** Separa os simulados por aba e, dentro dela, por prova. */
export function agruparSimulados<T extends { title: string }>(
  simulados: T[],
  aba: AbaSimulados,
): { prova: string; itens: T[] }[] {
  const grupos = new Map<string, T[]>()
  for (const s of simulados) {
    if (abaDoTitulo(s.title) !== aba) continue
    const prova = provaDoTitulo(s.title)
    grupos.set(prova, [...(grupos.get(prova) ?? []), s])
  }

  return [...grupos]
    .map(([prova, itens]) => ({
      prova,
      itens: itens.sort(
        (a, b) => edicao(b.title) - edicao(a.title) || a.title.localeCompare(b.title, "pt-BR"),
      ),
    }))
    .sort((a, b) =>
      aba === "enem"
        ? ORDEM_ENEM.indexOf(a.prova) - ORDEM_ENEM.indexOf(b.prova)
        : a.prova.localeCompare(b.prova, "pt-BR"),
    )
}
