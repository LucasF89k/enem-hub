import { describe, expect, it } from "vitest"
import { agruparSimulados } from "./simulados-grupos"

const simulados = [
  "Custom",
  "Simulado Completo ENEM",
  "ENEM PPL 2020",
  "ENEM 2009",
  "ENEM 2023",
  "UNESP 2023 · 2ª fase",
  "UNESP 2023 · 1ª fase",
  "UNESP 2024",
  "Exato 2025.1",
  "Exato 2025.2",
  "UNICEUB Medicina 2022",
].map((title) => ({ title }))

const resumo = (aba: "enem" | "vestibulares") =>
  agruparSimulados(simulados, aba).map((g) => [g.prova, g.itens.map((s) => s.title)])

describe("agruparSimulados", () => {
  it("aba ENEM traz regular, PPL e treinos, nessa ordem", () => {
    expect(resumo("enem")).toEqual([
      ["ENEM", ["ENEM 2023", "ENEM 2009"]],
      ["ENEM PPL", ["ENEM PPL 2020"]],
      ["Treinos", ["Custom", "Simulado Completo ENEM"]],
    ])
  })

  it("aba de vestibulares agrupa por prova, edição mais recente primeiro", () => {
    expect(resumo("vestibulares")).toEqual([
      ["Exato", ["Exato 2025.2", "Exato 2025.1"]],
      ["UNESP", ["UNESP 2024", "UNESP 2023 · 1ª fase", "UNESP 2023 · 2ª fase"]],
      ["UNICEUB Medicina", ["UNICEUB Medicina 2022"]],
    ])
  })
})
