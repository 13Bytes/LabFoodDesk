import { type LucideIcon } from "lucide-react"

// complete class names, otherwise Tailwind doesn't generate them
const colorClasses = {
  primary: "text-primary",
  secondary: "text-secondary",
  accent: "text-accent",
  info: "text-info",
  success: "text-success",
  warning: "text-warning",
  error: "text-error",
}

export interface StatCardProps {
  icon: LucideIcon
  title: string
  value: string | number
  description: string
  colorClass?: keyof typeof colorClasses
}

const StatCard = ({
  icon: Icon,
  title,
  value,
  description,
  colorClass = "primary",
}: StatCardProps) => (
  <div className="rounded-box border-base-content/10 bg-base-200 min-w-0 border p-3 sm:p-4">
    <p className="flex items-start justify-between gap-2 text-sm font-medium">
      <span className="min-w-0 wrap-anywhere">{title}</span>
      <Icon aria-hidden="true" className={`h-5 w-5 shrink-0 ${colorClasses[colorClass]}`} />
    </p>
    <p className="mt-1 text-xl font-bold text-white tabular-nums sm:text-2xl">{value}</p>
    <p className="text-base-content/80 mt-1 text-xs">{description}</p>
  </div>
)

export default StatCard
