import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

/** Card de navegação com chevron: usado em "Continue de onde parou" e no incentivo do ranking. */
export function HomeLinkCard({
  href,
  eyebrow,
  title,
  meta,
  titleClassName = "text-lg",
}: {
  href: string
  eyebrow: string
  title: string
  meta?: string
  titleClassName?: string
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-2xl bg-card px-4 py-4 shadow-hairline transition-colors duration-200 ease-soft hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="min-w-0 flex-1">
        <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{eyebrow}</p>
        <p className={cn("mt-1 truncate font-semibold leading-tight tracking-tight text-foreground", titleClassName)}>
          {title}
        </p>
        {meta && <p className="mt-1 truncate text-xs text-muted-foreground">{meta}</p>}
      </div>
      <ChevronRight
        className="h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 ease-soft group-hover:translate-x-0.5"
        strokeWidth={1.75}
      />
    </Link>
  )
}
