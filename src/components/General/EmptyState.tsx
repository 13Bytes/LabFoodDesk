import { type LucideIcon } from "lucide-react"
import { type ReactNode } from "react"

const EmptyState = (props: { icon: LucideIcon; title: string; children?: ReactNode }) => (
  <div className="text-base-content/70 px-4 py-12 text-center">
    <props.icon className="mx-auto h-12 w-12 opacity-40" aria-hidden="true" />
    <p className="text-base-content mt-3 text-lg font-medium">{props.title}</p>
    {props.children && <div className="mt-1 text-sm">{props.children}</div>}
  </div>
)

export default EmptyState
