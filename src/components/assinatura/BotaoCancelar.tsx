"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { cancelarAssinatura } from "@/app/actions/assinatura.actions"
import { Button } from "@/components/ui/button"
import { invalidarCachePlano } from "@/hooks/use-plano"

export function BotaoCancelar() {
  const router = useRouter()
  const [confirmar, setConfirmar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function handleCancelar() {
    setErro(null)
    startTransition(async () => {
      const resultado = await cancelarAssinatura()
      if (resultado.ok) {
        invalidarCachePlano()
        router.refresh()
      } else {
        setErro(resultado.erro ?? "Erro ao cancelar")
        setConfirmar(false)
      }
    })
  }

  if (!confirmar) {
    return (
      <button
        onClick={() => setConfirmar(true)}
        className="text-sm text-zinc-500 underline underline-offset-2 hover:text-zinc-300"
      >
        Cancelar assinatura
      </button>
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-zinc-300">Tem certeza? Você voltará ao plano Grátis.</p>
      <div className="flex gap-2">
        <Button
          variant="destructive"
          onClick={handleCancelar}
          disabled={pending}
        >
          {pending ? "Cancelando..." : "Sim, cancelar"}
        </Button>
        <Button variant="outline" onClick={() => setConfirmar(false)}>
          Voltar
        </Button>
      </div>
      {erro && <p className="text-xs text-red-400">{erro}</p>}
    </div>
  )
}
