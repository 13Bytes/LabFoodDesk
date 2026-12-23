import { type LucideIcon, Plus, Trash2 } from "lucide-react"
import { type ReactNode } from "react"
import EmptyState from "../General/EmptyState"
import StatCard, { type StatCardProps } from "../PageComponents/StatsCard"

interface AdminSectionCardProps {
  icon: LucideIcon
  title: string
  actionButton?: { label: string; onClick: () => void }
  statistics?: StatCardProps[]
  bulkActions?: { selectedCount: number; onDelete: () => void }
  isLoading?: boolean
  isEmpty?: boolean
  emptyStateText?: string
  emptyStateSubtext?: string
  infoFooter?: string
  children: ReactNode
}

const AdminSectionCard = ({
  icon: Icon,
  title,
  actionButton,
  statistics,
  bulkActions,
  isLoading = false,
  isEmpty = false,
  emptyStateText = "Keine Einträge vorhanden",
  emptyStateSubtext,
  infoFooter,
  children,
}: AdminSectionCardProps) => (
  <section className="panel space-y-5 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-lg font-semibold text-white">
        <Icon className="text-primary h-5 w-5" aria-hidden="true" />
        {title}
      </h2>
      {actionButton && (
        <button type="button" className="btn btn-primary btn-sm" onClick={actionButton.onClick}>
          <Plus className="h-4 w-4" />
          {actionButton.label}
        </button>
      )}
    </div>

    {statistics && (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
        {statistics.map((stat) => (
          <StatCard key={stat.title} {...stat} />
        ))}
      </div>
    )}

    {!!bulkActions?.selectedCount && (
      <div className="rounded-field border-primary/40 bg-primary/10 flex items-center justify-between gap-3 border px-4 py-2">
        <span className="font-medium text-white">{bulkActions.selectedCount} ausgewählt</span>
        <button type="button" className="btn btn-error btn-sm" onClick={bulkActions.onDelete}>
          <Trash2 className="h-4 w-4" />
          Löschen
        </button>
      </div>
    )}

    {isLoading ? (
      <div className="skeleton h-64" role="status" aria-label="Wird geladen" />
    ) : isEmpty ? (
      <EmptyState icon={Icon} title={emptyStateText}>
        {emptyStateSubtext}
      </EmptyState>
    ) : (
      children
    )}

    {infoFooter && <p className="text-base-content/80 text-sm">{infoFooter}</p>}
  </section>
)

export default AdminSectionCard
