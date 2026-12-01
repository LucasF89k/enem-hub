"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { CheckCircle2, Loader2 } from "lucide-react"
import { invalidarCachePlano } from "@/hooks/use-plano"

const INTERVALO_MS = 4_000
const MAX_TENTATIVAS = 15 // ~1 minuto

export function AguardarConfirmacao({
  pro,
  plano,
  periodoFim,
}: {
  pro: boolean
  plano: "Mensal" | "Anual"
  periodoFim: string | null
}) {
  const router = useRouter()
  const [tentativas, setTentativas] = useState(0)
  const esgotou = !pro && tentativas >= MAX_TENTATIVAS

  // Enquanto o webhook não confirma, recarrega os dados do servidor.
  useEffect(() => {
    if (pro || esgotou) return
    const t = setTimeout(() => {
      setTentativas((n) => n + 1)
      router.refresh()
    }, INTERVALO_MS)
    return () => clearTimeout(t)
  }, [pro, esgotou, tentativas, router])

  // O plano fica em cache no cliente (usePlano); sem isso o app mostraria
  // "Free" por até 1 minuto depois de assinar.
  useEffect(() => {
    if (pro) invalidarCachePlano()
  }, [pro])

  if (pro) {
    return (
      <div className="w-full max-w-sm space-y-4 text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
        <h1 className="text-2xl font-bold">Bem-vindo ao Vion Pro!</h1>
        <p className="text-sm text-zinc-500">
          Pagamento confirmado. Seu plano {plano} já está ativo
          {periodoFim &&
            ` até ${new Date(periodoFim).toLocaleDateString("pt-BR", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            })}`}
          .
        </p>
        <Link
          href="/dashboard"
          className="block w-full rounded-xl bg-[#6b21a8] py-3 font-semibold text-white hover:bg-[#581c87]"
        >
          Começar a estudar
        </Link>
      </div>
    )
  }

  if (esgotou) {
    return (
      <div className="w-full max-w-sm space-y-4 text-center">
        <h1 className="text-xl font-bold">Ainda estamos confirmando seu pagamento</h1>
        <p className="text-sm text-zinc-500">
          O Pix pode levar alguns minutos para ser confirmado. Assim que a confirmação
          chegar, o Pro é liberado automaticamente na sua conta.
        </p>
        <button
          type="button"
          onClick={() => {
            setTentativas(0)
            router.refresh()
          }}
          className="block w-full rounded-xl bg-[#6b21a8] py-3 font-semibold text-white hover:bg-[#581c87]"
        >
          Verificar de novo
        </button>
        <Link href="/dashboard" className="block text-sm text-zinc-500 underline">
          Voltar ao início
        </Link>
      </div>
    )
  }

  return (
    <div className="w-full max-w-sm space-y-4 text-center" role="status" aria-live="polite">
      <Loader2 className="mx-auto h-12 w-12 animate-spin text-[#6b21a8]" />
      <h1 className="text-xl font-bold">Confirmando seu pagamento…</h1>
      <p className="text-sm text-zinc-500">Isso costuma levar só alguns segundos.</p>
    </div>
  )
}
