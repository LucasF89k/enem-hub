import Link from "next/link"
import { ArrowRight, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface ActionCardProps {
  href: string
  icon: LucideIcon
  title: string
  description: string
  className?: string
}

/** Card de ação para navegação/atalho contextual: ícone + título em cima, descrição + seta embaixo. */
export function ActionCard({ href, icon: Icon, title, description, className }: ActionCardProps) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex flex-col overflow-hidden rounded-[14px] bg-card shadow-hairline transition-colors duration-200 ease-soft hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <div className="flex items-center gap-2.5 px-3 py-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
          <Icon className="h-4 w-4" />
        </span>
        <span className="text-sm font-semibold text-foreground">{title}</span>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-border bg-background/40 px-3 py-2.5 text-xs text-muted-foreground">
        <span className="truncate">{description}</span>
        <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-soft group-hover:translate-x-0.5" />
      </div>
    </Link>
  )
}
