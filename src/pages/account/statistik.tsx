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
import { useSession } from "next-auth/react"
import AccountHeader from "~/components/Layout/AccountHeader"
import RegularPage from "~/components/Layout/RegularPage"
import RankingCard from "~/components/PageComponents/RankingCard"
import StatCard from "~/components/PageComponents/StatsCard"
import { formatEuro } from "~/helper/generalFunctions"
import { api } from "~/utils/api"

const AccountStatsPage: NextPage = () => {
  const { data: sessionData } = useSession()
  const { data: userData } = api.user.getMe.useQuery()
  const { data: stats, isLoading } = api.user.getStats.useQuery()

  return (
    <RegularPage width="medium">
      <AccountHeader />

      {isLoading && <div className="skeleton h-96" role="status" aria-label="Wird geladen" />}

      {stats && (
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
          <RankingCard
            icon={Heart}
            title="Lieblingsartikel"
            entries={stats.favoriteItems}
            emptyText="Noch nichts gekauft"
            className="col-span-full"
          />
        </div>
      )}

      {userData && (
        <p className="text-base-content/80 text-sm">
          Dein Name wird aus dem zentralen Nutzerverzeichnis übernommen.
          {userData.allowOverdraw && " Du darfst dein Konto überziehen."}
        </p>
      )}

      {sessionData?.user.is_admin && (
        <details className="panel p-4 text-sm">
          <summary className="cursor-pointer font-medium">
            Debug-Informationen (nur für Admins)
          </summary>
          <pre className="rounded-field bg-base-200 mt-3 overflow-auto p-3 text-xs">
            {JSON.stringify({ session: sessionData, user: userData }, null, 2)}
          </pre>
        </details>
      )}
    </RegularPage>
  )
}

export default AccountStatsPage
