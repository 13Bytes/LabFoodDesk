import {
  CalendarDays,
  CalendarRange,
  Heart,
  Package,
  Recycle,
  ShoppingCart,
  Trophy,
} from "lucide-react"
import { type NextPage } from "next"
import AccountHeader from "~/components/Layout/AccountHeader"
import RegularPage from "~/components/Layout/RegularPage"
import ItemStatsTable from "~/components/PageComponents/ItemStatsTable"
import StatCard from "~/components/PageComponents/StatsCard"
import TitleList from "~/components/PageComponents/TitleList"
import { formatEuro } from "~/helper/generalFunctions"
import { api } from "~/utils/api"

const AccountStatsPage: NextPage = () => {
  const { data: userData } = api.user.getMe.useQuery()
  const { data: stats, isLoading } = api.user.getStats.useQuery()

  return (
    <RegularPage width="medium">
      <AccountHeader />

      {isLoading && <div className="skeleton h-96" role="status" aria-label="Wird geladen" />}

      {stats && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
            <StatCard
              icon={Trophy}
              title="Ranking"
              value={`#${stats.prepaidVolumePlacement}`}
              description="Platz bei Guthaben"
              colorClass="primary"
            />
            <StatCard
              icon={ShoppingCart}
              title="Einkäufe"
              value={formatEuro(stats.totalAmountBought)}
              description="Gesamtausgaben (inkl. Pfand)"
              colorClass="success"
            />
            <StatCard
              icon={Package}
              title="Beschaffung"
              value={formatEuro(stats.totalAmountProcured)}
              description="Für LabEats eingekauft"
              colorClass="info"
            />
            <StatCard
              icon={CalendarDays}
              title="Wochenschnitt"
              value={formatEuro(stats.averagePerWeek)}
              description="Ø der letzten 12 Wochen"
              colorClass="success"
            />
            <StatCard
              icon={CalendarRange}
              title="Monatsschnitt"
              value={formatEuro(stats.averagePerMonth)}
              description="Ø der letzten 12 Wochen"
              colorClass="success"
            />
            <StatCard
              icon={Recycle}
              title="Pfand"
              value={formatEuro(stats.depositPaid)}
              description="Insgesamt Pfand bezahlt"
              colorClass="info"
            />
          </div>
          <TitleList titles={stats.titles} />
          <ItemStatsTable
            icon={Heart}
            title="Deine Artikel"
            items={stats.items}
            emptyText="Noch nichts gekauft"
          />
        </>
      )}

      {userData && (
        <p className="text-base-content/80 text-sm">
          Dein Name wird aus dem zentralen Nutzerverzeichnis übernommen.
          {userData.allowOverdraw && " Du darfst dein Konto überziehen."}
        </p>
      )}
    </RegularPage>
  )
}

export default AccountStatsPage
