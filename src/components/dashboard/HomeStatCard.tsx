import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

type Metal = "gold" | "silver" | "bronze"

/** Card de estatística da home: ícone, valor grande e rótulo em mute. Mesmo formato nos 3. */
export function HomeStatCard({
  icon: Icon,
  value,
  label,
  href,
  metal,
}: {
  icon: LucideIcon
  value: string | number
  label: string
  href?: string
  /** Pódio: aro metálico discreto em volta do ícone. */
  metal?: Metal
}) {
  const body = (
    <>
      {metal ? (
        <span className={cn("metal-ring metal-" + metal, "grid h-9 w-9 place-items-center")}>
          <span className="grid h-full w-full place-items-center rounded-full bg-card">
            <Icon className="h-4 w-4 text-foreground" strokeWidth={1.75} />
          </span>
        </span>
      ) : (
        <span className="grid h-9 w-9 place-items-center rounded-full bg-foreground/[0.06]">
          <Icon className="h-4 w-4 text-foreground" strokeWidth={1.75} />
        </span>
      )}
      <span className="mt-3 block truncate text-xl font-semibold leading-none tracking-tight tabular-nums text-foreground">
        {value}
      </span>
      <span className="mt-1.5 block text-balance text-xs leading-tight text-muted-foreground">{label}</span>
    </>
  )
  const cls = "block min-w-0 rounded-2xl bg-card p-3.5 shadow-hairline transition-colors duration-200 ease-soft"
  return href ? (
    <Link
      href={href}
      className={cn(cls, "hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}
    >
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}
