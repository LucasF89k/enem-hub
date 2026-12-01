import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="opal-hero-bg relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      {/* Saída sempre visível: o usuário sabe como voltar ao início */}
      <Link
        href="/"
        className="absolute left-4 top-4 inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground sm:left-6 sm:top-6"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
        Início
      </Link>

      {/* Logo e formulário no mesmo wrapper (região comum) */}
      <div className="opal-glass-card w-full max-w-[400px] rounded-3xl px-6 pb-6 pt-8 sm:px-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-app.png" alt="Vion" className="mx-auto mb-4 h-20 w-20 object-contain" />
        {children}
      </div>
    </div>
  )
}
