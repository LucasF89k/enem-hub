import Link from "next/link"
import { ArrowLeft, BookOpenCheck, Layers, MessageCircleQuestion } from "lucide-react"
import { AuthMotion } from "./auth-motion"

const HIGHLIGHTS = [
  { icon: BookOpenCheck, label: "Plano de estudos até o ENEM" },
  { icon: Layers, label: "Flashcards com revisão espaçada" },
  { icon: MessageCircleQuestion, label: "Mentor IA que conhece seus erros" },
]

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-2 lg:gap-0 lg:p-4">
      {/* Painel Orbit: só desktop. */}
      {/* TODO: efeito de lente WebGL da referência Aurora (fora do escopo antes da banca: peso/risco). */}
      <aside className="orbit-panel relative hidden rounded-[28px] lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-12">
        <div className="orbit-stars" aria-hidden />
        <div className="orbit-stars orbit-stars-2" aria-hidden />

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-app.png" alt="Vion" className="h-14 w-14 object-contain" />

        {/* Texto na parte escura do degradê (base do painel) */}
        <div>
          <h1 className="max-w-[16ch] text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] text-white xl:text-[48px]">
            Seu plano para Medicina começa aqui
          </h1>
          <ol className="mt-8 space-y-2.5">
            {HIGHLIGHTS.map(({ icon: Icon, label }, i) => (
              <li
                key={label}
                className={
                  i === 0
                    ? "flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 text-[15px] font-medium text-[hsl(220_26%_6%)]"
                    : "flex items-center gap-3 rounded-2xl bg-white/[0.06] px-4 py-3.5 text-[15px] font-medium text-white/90 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]"
                }
              >
                <span
                  className={
                    i === 0
                      ? "grid h-7 w-7 place-items-center rounded-full bg-[hsl(220_26%_6%)] text-xs font-semibold text-white"
                      : "grid h-7 w-7 place-items-center rounded-full bg-white/10 text-xs font-semibold text-white/50"
                  }
                >
                  {i + 1}
                </span>
                <span className="flex-1">{label}</span>
                <Icon className="h-4 w-4 opacity-70" strokeWidth={1.75} aria-hidden />
              </li>
            ))}
          </ol>
        </div>
      </aside>

      {/* Lado do formulário */}
      <div className="orbit-bg relative isolate flex min-h-screen flex-col px-4 pb-6 pt-4 lg:min-h-0 lg:items-center lg:justify-center lg:bg-transparent lg:px-10 lg:py-16">
        {/* Mobile: o mesmo céu Orbit do painel, atrás de tudo */}
        <div className="orbit-panel absolute inset-0 -z-10 lg:hidden" aria-hidden>
          <div className="orbit-stars" />
          <div className="orbit-stars orbit-stars-2" />
        </div>

        {/* Saída sempre visível: o usuário sabe como voltar ao início */}
        <Link
          href="/"
          className="inline-flex h-10 w-fit items-center gap-2 rounded-full px-3 text-sm text-white/80 transition-colors hover:bg-white/10 hover:text-white lg:absolute lg:left-6 lg:top-6 lg:text-muted-foreground lg:hover:bg-foreground/5 lg:hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          Início
        </Link>

        {/* Mobile: marca e promessa no topo, sobre a parte clara da luz */}
        <div className="mx-auto mt-6 w-full max-w-[400px] lg:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-app.png" alt="Vion" className="h-12 w-12 object-contain" />
          <p className="mt-5 max-w-[14ch] text-balance text-[30px] font-semibold leading-[1.05] tracking-[-0.03em] text-white">
            Seu plano para Medicina começa aqui
          </p>
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {HIGHLIGHTS.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-2.5 py-1 text-xs font-medium text-white/85 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]"
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
                {label.split(" ")[0]}
              </li>
            ))}
          </ul>
        </div>

        {/* Formulário: no mobile é um painel de vidro na parte de baixo; no desktop, limpo */}
        <AuthMotion className="opal-glass-card auth-card mx-auto mt-auto w-full max-w-[400px] rounded-[28px] px-5 pb-5 pt-6 sm:px-7 lg:mt-0">
          {children}
        </AuthMotion>
      </div>
    </div>
  )
}
