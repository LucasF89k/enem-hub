/**
 * Vion Design System: referência em código.
 *
 * Fonte da verdade dos valores: src/app/globals.css (tokens) e
 * src/components/ui/* (componentes). Este arquivo documenta COMO usar,
 * com os utilitários Tailwind reais do projeto, e pode ser renderizado
 * numa rota de preview se precisar (ex.: importar em uma página /dev).
 * Versão visual: docs/design-system/design-system.html · tokens: tokens.json
 */
import type { ReactNode } from "react"

/** Tokens em formato TS, espelhando tokens.json. */
export const tokens = {
  color: {
    background: "hsl(220 26% 4%)",
    foreground: "hsl(210 20% 97%)",
    card: "hsl(213 15% 8%)",
    mutedForeground: "hsl(220 6% 60%)",
    border: "hsl(0 0% 100% / 0.08)",
    primary: "hsl(163 60% 58%)",
    destructive: "hsl(0 79% 71%)",
  },
  /** Estado só com 2 cores. Alerta, progresso e categoria: ícone e peso, não cor. */
  state: { success: "primary", error: "destructive" },
  shadow: ["shadow-hairline", "shadow-card", "shadow-float", "shadow-cta"],
  ease: "ease-soft", // cubic-bezier(0.2, 0.8, 0.2, 1): sem bounce
  typeScale: [16, 20, 26, 33, 42, 54, 68, 88], // passo √φ
  spacing: [4, 6, 10, 16, 26, 42, 68, 110], // passo φ
  radius: { input: 12, card: 16, panel: 24, pill: 9999 },
  icon: { library: "lucide-react", strokeWidth: 1.75, size: 20 },
} as const

/** Regras que mais quebram em telas geradas por IA. */
export const rules = [
  "Nunca recriar botão/campo à mão: use <Button> ou buttonVariants().",
  "Um acento (menta). Estado só sucesso (primary) e erro (destructive).",
  "Sombra difusa + hairline; nunca border sólida em tudo nem sombra dura.",
  "Radius concêntrico: interno = externo − padding.",
  "Sem linha órfã: text-balance em títulos, text-pretty no corpo, ≤ 75ch.",
  "Mobile: cabeçalho ≤ 30% da tela; uma linha = uma coisa; meta empilhada.",
  "Fileira rolável com scroll-fade-x; header sobre foto com header-scrim.",
  "Header, conteúdo e nav no mesmo wrapper (max-w) no desktop.",
  "Movimento só transform/opacity, 200–400ms, ease-soft, sem bounce.",
  "Clicável tem cara de clicável: superfície + seta + peso 600 + hover.",
] as const

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold tracking-tight text-balance">{title}</h2>
      {children}
    </section>
  )
}

/** Preview mínimo dos padrões, com as classes reais do app. */
export function DesignSystemPreview() {
  return (
    <div className="mx-auto max-w-[64rem] space-y-[68px] px-4 py-10">
      <Section title="Cores">
        <div className="flex flex-wrap gap-3">
          {(["bg-background", "bg-card", "bg-secondary", "bg-primary", "bg-destructive"] as const).map((c) => (
            <div key={c} className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className={`h-10 w-10 rounded-xl shadow-hairline ${c}`} />
              {c}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Superfícies">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-card p-4 shadow-hairline text-sm">shadow-hairline</div>
          <div className="rounded-2xl bg-card p-4 shadow-card text-sm">shadow-card</div>
          <div className="rounded-2xl bg-card p-4 shadow-float text-sm">shadow-float</div>
        </div>
      </Section>

      <Section title="Radius concêntrico">
        <div className="w-fit rounded-3xl bg-card p-2 shadow-card">
          <div className="rounded-2xl bg-foreground/[0.04] px-4 py-3 text-sm">24 − 8 = 16</div>
        </div>
      </Section>

      <Section title="Botão (use o componente)">
        <pre className="overflow-x-auto rounded-xl bg-card p-4 text-xs shadow-hairline">
{`import { Button, buttonVariants } from "@/components/ui/button"

<Button>Continuar <ArrowRight /></Button>
<Link href="/flashcards" className={buttonVariants({ size: "lg" })}>Revisar agora</Link>`}
        </pre>
      </Section>

      <Section title="Fileira rolável">
        <div className="scroll-fade-x flex gap-2">
          {["Todas", "Misturar", "Fáceis", "Médias", "Difíceis", "Marcadas"].map((c) => (
            <span key={c} className="shrink-0 rounded-full bg-foreground/[0.05] px-3 py-1.5 text-xs shadow-hairline">
              {c}
            </span>
          ))}
        </div>
      </Section>

      <Section title="Metais (só ranking)">
        <div className="flex gap-3">
          {(["metal-gold", "metal-silver", "metal-bronze"] as const).map((m, i) => (
            <span key={m} className={`metal ${m} grid h-10 w-10 place-items-center rounded-full text-sm font-bold`}>
              {i + 1}
            </span>
          ))}
        </div>
      </Section>

      <Section title="Regras">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
          {rules.map((r) => (
            <li key={r} className="text-pretty">
              {r}
            </li>
          ))}
        </ol>
      </Section>
    </div>
  )
}
