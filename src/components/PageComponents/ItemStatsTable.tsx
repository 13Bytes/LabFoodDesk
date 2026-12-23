import { type LucideIcon } from "lucide-react"
import { useState } from "react"
import { formatEuro } from "~/helper/generalFunctions"
import { switchClasses, switchOptionClasses } from "../Layout/PageHeader"

type ItemStats = {
  key: string
  name: string
  groupOrder: boolean
  count: number
  averagePerWeek: number
  lastSoldDaysAgo: number
  /** adds a column if given */
  revenue?: number
}

const sortModes = [
  { key: "count", label: "Meistgekauft" },
  { key: "last", label: "Zuletzt gekauft" },
] as const

const COLLAPSED_LENGTH = 10
const relativeDay = new Intl.RelativeTimeFormat("de", { numeric: "auto" })

/** Items with their number of sales, sortable by most and last bought */
const ItemStatsTable = (props: {
  icon: LucideIcon
  title: string
  items: ItemStats[]
  emptyText: string
}) => {
  const [sortMode, setSortMode] = useState<(typeof sortModes)[number]["key"]>("count")
  const [kind, setKind] = useState("all")
  const [expanded, setExpanded] = useState(false)

  const hasBothKinds = new Set(props.items.map((item) => item.groupOrder)).size > 1
  const items = props.items
    .filter((item) => kind === "all" || !hasBothKinds || item.groupOrder === (kind === "group"))
    // the items arrive sorted by count
    .sort((a, b) => (sortMode === "last" ? a.lastSoldDaysAgo - b.lastSoldDaysAgo : 0))
  const shownItems = expanded ? items : items.slice(0, COLLAPSED_LENGTH)
  const showRevenue = props.items.some((item) => item.revenue !== undefined)

  return (
    <section className="panel min-w-0 p-4 sm:p-6">
      <h2 className="flex items-center gap-3 text-lg font-semibold text-white">
        <props.icon aria-hidden="true" className="text-primary h-5 w-5 shrink-0" />
        {props.title}
      </h2>
      {props.items.length === 0 ? (
        <p className="text-base-content/80 mt-4 text-sm">{props.emptyText}</p>
      ) : (
        <>
          <div className="my-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className={switchClasses} role="group" aria-label="Sortierung">
              {sortModes.map((mode) => (
                <button
                  key={mode.key}
                  type="button"
                  aria-pressed={sortMode === mode.key}
                  className={switchOptionClasses(sortMode === mode.key)}
                  onClick={() => setSortMode(mode.key)}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            {hasBothKinds && (
              <select
                aria-label="Art des Kaufs"
                className="select w-full sm:w-48"
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                <option value="all">Alle Käufe</option>
                <option value="shop">Nur Kaufen</option>
                <option value="group">Nur Gruppen-Kauf</option>
              </select>
            )}
          </div>

          <table className="w-full text-sm">
            <caption className="sr-only">{props.title}</caption>
            <thead className="text-base-content/80 text-xs">
              <tr>
                <th scope="col" className="pb-2 text-left font-medium">
                  Artikel
                </th>
                <th scope="col" className="pb-2 pl-3 text-right font-medium">
                  Anzahl
                </th>
                {showRevenue && (
                  <th scope="col" className="pb-2 pl-3 text-right font-medium">
                    Umsatz
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {shownItems.map((item, index) => (
                <tr key={item.key} className="border-base-content/10 border-t">
                  <th scope="row" className="py-2.5 text-left font-normal">
                    <span className="flex gap-2">
                      <span className="w-6 shrink-0 text-right tabular-nums">{index + 1}.</span>
                      <span className="min-w-0">
                        <span className="font-medium wrap-anywhere text-white">{item.name}</span>
                        <span className="text-base-content/80 block text-xs">
                          Zuletzt {relativeDay.format(-item.lastSoldDaysAgo, "day")}, Ø{" "}
                          {item.averagePerWeek.toLocaleString("de-DE", {
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          })}{" "}
                          pro Woche
                        </span>
                      </span>
                    </span>
                  </th>
                  <td className="py-2.5 pl-3 text-right text-base font-semibold text-white tabular-nums">
                    {item.count.toLocaleString("de-DE")}
                  </td>
                  {showRevenue && (
                    <td className="py-2.5 pl-3 text-right whitespace-nowrap tabular-nums">
                      {formatEuro(item.revenue ?? 0)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {items.length > COLLAPSED_LENGTH && (
            <button
              type="button"
              className="btn btn-block btn-ghost mt-3"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Weniger anzeigen" : `Alle ${items.length} anzeigen`}
            </button>
          )}
        </>
      )}
    </section>
  )
}

export default ItemStatsTable
