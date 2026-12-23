import {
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
import RankingCard from "~/components/PageComponents/RankingCard"
import StatCard from "~/components/PageComponents/StatsCard"
import { formatEuro as euro } from "~/helper/generalFunctions"
import { api } from "~/utils/api"

const AdminStatsPage = () => {
  const { data: stats, isLoading } = api.transaction.getAdminStats.useQuery()

  return (
    <RegularPage>
      <PageHeader
        title="Statistik"
        subtitle="Zusammengefasst über alle Nutzer. Umsatz ohne Pfand und stornierte Käufe, Durchschnitte über die letzten 12 Wochen."
      />

      {isLoading && <div className="skeleton h-96" role="status" aria-label="Wird geladen" />}

      {stats && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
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
              description={`Summe aus ${stats.overdrawnAccounts} Konten im Minus`}
              colorClass="error"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <RankingCard
              icon={ShoppingBasket}
              title="Meistverkauft unter Kaufen"
              entries={stats.topShopItems}
              emptyText="Noch keine Verkäufe"
            />
            <RankingCard
              icon={Package}
              title="Meistbestellt in Gruppen-Käufen"
              entries={stats.topGroupOrderItems}
              emptyText="Noch keine Bestellungen"
            />
          </div>
        </>
      )}
    </RegularPage>
  )
}

export default AdminStatsPage
