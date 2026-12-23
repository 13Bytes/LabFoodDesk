import {
  Banknote,
  CalendarDays,
  CalendarRange,
  Package,
  PiggyBank,
  Recycle,
  ShoppingBasket,
  TrendingDown,
  Users,
} from "lucide-react"
import PageHeader from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import BarChart from "~/components/PageComponents/BarChart"
import ItemStatsTable from "~/components/PageComponents/ItemStatsTable"
import StatCard from "~/components/PageComponents/StatsCard"
import { formatEuro as euro } from "~/helper/generalFunctions"
import { api } from "~/utils/api"

const AdminStatsPage = () => {
  const { data: stats, isLoading } = api.transaction.getAdminStats.useQuery()

  return (
    <RegularPage>
      <PageHeader
        title="Statistik"
        subtitle="Zusammengefasst über alle Nutzer. Umsatz mit Aufpreis, ohne Pfand und stornierte Käufe, Durchschnitte über die letzten 12 Wochen."
      />

      {isLoading && <div className="skeleton h-96" role="status" aria-label="Wird geladen" />}

      {stats && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard
              icon={Banknote}
              title="Umsatz gesamt"
              value={euro(stats.salesOverall)}
              description="Seit dem ersten Verkauf"
              colorClass="primary"
            />
            <StatCard
              icon={Package}
              title="Artikel gesamt"
              value={stats.itemsSold.toLocaleString("de-DE")}
              description="Seit dem ersten Verkauf"
              colorClass="primary"
            />
            <StatCard
              icon={CalendarDays}
              title="Umsatz 7 Tage"
              value={euro(stats.salesLast7Days)}
              description={`Ø ${euro(stats.averageSalesPerWeek)} / Woche`}
              colorClass="primary"
            />
            <StatCard
              icon={CalendarRange}
              title="Umsatz 30 Tage"
              value={euro(stats.salesLast30Days)}
              description={`Ø ${euro(stats.averageSalesPerMonth)} / Monat`}
              colorClass="primary"
            />
            <StatCard
              icon={Users}
              title="Aktive Nutzer"
              value={stats.activeUsersLast30Days}
              description="Mit Kauf in den letzten 30 Tagen"
              colorClass="info"
            />
            <StatCard
              icon={Recycle}
              title="Pfand 30 Tage"
              value={euro(stats.depositLast30Days)}
              description="Bezahlter Pfand"
              colorClass="info"
            />
            <StatCard
              icon={PiggyBank}
              title="Offene Guthaben"
              value={euro(stats.totalCredit)}
              description="Summe aller positiven Kontostände"
              colorClass="success"
            />
            <StatCard
              icon={TrendingDown}
              title="Überzogen"
              value={euro(stats.totalOverdrawn)}
              description={`Summe aus ${stats.overdrawnAccounts} ${stats.overdrawnAccounts === 1 ? "Konto" : "Konten"} im Minus`}
              colorClass="error"
            />
          </div>

          <section className="panel p-4 sm:p-6">
            <BarChart
              title="Umsatz pro Monat"
              bars={stats.salesPerMonth.map(({ month, total }) => {
                const date = new Date(month)
                return {
                  tick: date.toLocaleDateString("de-DE", { month: "narrow", timeZone: "UTC" }),
                  label: date.toLocaleDateString("de-DE", {
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  }),
                  value: total,
                  valueText: euro(total),
                }
              })}
            />
          </section>

          <ItemStatsTable
            icon={ShoppingBasket}
            title="Verkaufte Artikel (Umsatz ohne Aufpreis)"
            items={stats.items}
            emptyText="Noch keine Verkäufe"
          />
        </>
      )}
    </RegularPage>
  )
}

export default AdminStatsPage
