import { api, type RouterInputs, type RouterOutputs } from "~/utils/api"
import { Download, Receipt } from "lucide-react"
import EmptyState from "../General/EmptyState"
import { toast } from "../General/Toast"
import { closeDropdown } from "../Layout/navigation"
import { localStringOptions } from "~/helper/globalTypes"
import CSVParser from "papaparse"
import { useState } from "react"
import {
  formatEuro,
  toFlatPropertyMap,
  toLocalInputValue,
  unknownUserName,
} from "~/helper/generalFunctions"

type TransactionData = RouterOutputs["transaction"]["getAllInfinite"]["items"]
type Timespans = RouterInputs["transaction"]["getAllFixedTimespan"]["timespan"]
type Props = {
  transactions: TransactionData | undefined
}

const getTransactionTypeLabel = (type: number): string => {
  switch (type) {
    case 0:
      return "Kauf"
    case 1:
      return "Verkauf"
    case 2:
      return "Überweisung"
    case 3:
      return "Gutschrift Einkauf"
    case 4:
      return "Vorgemerkter Kauf"
    case 90:
      return "Stornierter Kauf"
    case 91:
      return "Stornierter Verkauf"
    default:
      return `Unbekannt (${type})`
  }
}

const TransactionList = (props: Props) => {
  const trpcUtils = api.useUtils()
  const [exportStatus, setExportStatus] = useState<"idle" | "loading">("idle")

  const startExport = async (duration: Timespans) => {
    closeDropdown()
    setExportStatus("loading")
    try {
      const data = await trpcUtils.transaction.getAllFixedTimespan.fetch({
        timespan: duration,
      })
      const flatData = data.map((item) => toFlatPropertyMap(item))
      // by default only the columns of the first row are exported, but they differ between the types
      const columns = [...new Set(flatData.flatMap((row) => Object.keys(row)))]
      const csv = CSVParser.unparse(flatData, { delimiter: ";", skipEmptyLines: true, columns })
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
      const url = URL.createObjectURL(blob)
      // a download instead of a new tab: that one gets blocked as popup, as it opens after the request
      const link = document.createElement("a")
      link.href = url
      link.download = `labeats-transaktionen-${toLocalInputValue(new Date()).slice(0, 10)}.csv`
      link.click()
      setTimeout(() => {
        URL.revokeObjectURL(url)
      }, 1000)
    } catch (error) {
      toast.error(error)
    } finally {
      setExportStatus("idle")
    }
  }

  const { transactions } = props

  return (
    <section className="space-y-4">
      <div className="dropdown">
        <div
          tabIndex={0}
          role="button"
          className={`btn btn-outline btn-sm border-base-content/25 ${exportStatus === "loading" ? "btn-disabled" : ""}`}
        >
          {exportStatus === "loading" ? (
            <span className="loading loading-xs loading-spinner" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          Als CSV exportieren
        </div>
        <ul
          tabIndex={0}
          className="menu dropdown-content rounded-box border-base-content/10 bg-neutral z-10 mt-2 w-48 border p-2 shadow-xl"
        >
          {exportTimespans.map(({ timespan, label }) => (
            <li key={timespan}>
              <button type="button" onClick={() => void startExport(timespan)}>
                {label}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {!transactions && <div className="skeleton h-96" role="status" aria-label="Wird geladen" />}

      {transactions?.length === 0 && (
        <EmptyState icon={Receipt} title="Keine Transaktionen vorhanden" />
      )}

      {!!transactions?.length && (
        <div className="panel overflow-hidden">
          <div
            aria-hidden="true"
            className={`border-base-content/10 bg-base-200 hidden border-b py-3 text-xs font-semibold lg:grid ${rowClasses}`}
          >
            <span>Datum</span>
            <span>Typ</span>
            <span>Nutzer</span>
            <span>Ziel</span>
            <span>Verrechnungskonto</span>
            <span className="text-right">Betrag</span>
          </div>
          <ul className="divide-base-content/10 divide-y">
            {transactions.map((row) => (
              <li key={row.id} className={`grid py-3 text-sm ${rowClasses}`}>
                <div className="text-base-content/80 col-start-1 max-lg:row-start-3">
                  <p>{row.createdAt.toLocaleString("de", localStringOptions)}</p>
                  <p className="text-xs wrap-anywhere">ID: {row.id}</p>
                </div>
                <div className="max-lg:col-start-1 max-lg:row-start-2">
                  {getTransactionTypeLabel(row.type)}
                  {row.canceled && (
                    <p className="text-error text-xs">
                      Storniert{row.canceledBy && ` von ${row.canceledBy.name ?? unknownUserName}`}
                    </p>
                  )}
                </div>
                <p className="font-semibold text-white max-lg:col-start-1 max-lg:row-start-1 max-lg:text-base">
                  {row.user.name ?? unknownUserName}
                </p>
                <p className="max-lg:col-start-1 max-lg:row-start-4 max-lg:empty:hidden">
                  {row.moneyDestination && (
                    <>
                      <span className="lg:hidden">Ziel: </span>
                      {row.moneyDestination.name ?? unknownUserName}
                    </>
                  )}
                </p>
                <p className="max-lg:col-start-1 max-lg:row-start-5 max-lg:empty:hidden">
                  {row.clearingAccount && (
                    <>
                      <span className="lg:hidden">Verrechnungskonto: </span>
                      {row.clearingAccount.name}
                    </>
                  )}
                </p>
                <div className="text-right tabular-nums max-lg:col-start-2 max-lg:row-span-3 max-lg:row-start-1">
                  <p
                    className={`text-base font-bold whitespace-nowrap ${row.canceled ? "line-through" : "text-white"}`}
                  >
                    {formatEuro(row.totalAmount)}
                  </p>
                  {!!row.amountWithoutFees && row.amountWithoutFees !== row.totalAmount && (
                    <p className="text-base-content/80 text-xs">
                      Netto {formatEuro(row.amountWithoutFees)}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

// stacked on phones, columns on desktop
const rowClasses =
  "grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 px-4 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_7rem] lg:items-center"

const exportTimespans: { timespan: Timespans; label: string }[] = [
  { timespan: "week", label: "Letzte Woche" },
  { timespan: "month", label: "Letzter Monat" },
  { timespan: "quarter", label: "Letzte 3 Monate" },
  { timespan: "year", label: "Letztes Jahr" },
]

export default TransactionList
