import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { PlanoTipo } from "@prisma/client"
import { redirect } from "next/navigation"
import { AguardarConfirmacao } from "./aguardar-confirmacao"

export const metadata = {
  title: "Vion Pro — Pagamento",
}

// Página de retorno do checkout da AbacatePay (completionUrl em
// iniciarAssinatura). O Pro só é liberado pelo webhook, que pode chegar alguns
// segundos depois do redirecionamento; até lá a tela mostra "confirmando" e
// se atualiza sozinha.
export const dynamic = "force-dynamic"

export default async function AssineSucessoPage() {
  const sessao = await auth()
  if (!sessao?.user?.id) redirect("/login?callbackUrl=/assine/sucesso")

  const sub = await db.subscription.findUnique({
    where: { userId: sessao.user.id },
    select: { plano: true, status: true, periodoFim: true },
  })

  const pro =
    !!sub &&
    sub.plano !== PlanoTipo.FREE &&
    (sub.status === "ATIVA" || sub.status === "TRIAL") &&
    (!sub.periodoFim || sub.periodoFim > new Date())

  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-4 dark:bg-zinc-950">
      <AguardarConfirmacao
        pro={pro}
        plano={sub?.plano === PlanoTipo.PRO_ANUAL ? "Anual" : "Mensal"}
        periodoFim={pro && sub?.periodoFim ? sub.periodoFim.toISOString() : null}
      />
    </div>
  )
}
