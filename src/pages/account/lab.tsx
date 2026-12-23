import {
  CalendarDays,
  Flame,
  Hourglass,
  type LucideIcon,
  Package,
  ShoppingBasket,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react"
import { type NextPage } from "next"
import AccountHeader from "~/components/Layout/AccountHeader"
import RegularPage from "~/components/Layout/RegularPage"
import BarChart from "~/components/PageComponents/BarChart"
import ItemStatsTable from "~/components/PageComponents/ItemStatsTable"
import StatCard from "~/components/PageComponents/StatsCard"
import { weekdays } from "~/helper/globalTypes"
import { api, type RouterOutputs } from "~/utils/api"

type LabStats = RouterOutputs["transaction"]["getLabStats"]

const number = (value: number) => value.toLocaleString("de-DE")

const Fact = (props: { label: string; value?: string }) => (
  <div>
    <dt className="text-sm">{props.label}</dt>
    <dd className="font-semibold text-white">{props.value ?? "Noch keine"}</dd>
  </div>
)

const Habits = ({ habits }: { habits: LabStats["habits"] }) => (
  <section className="panel space-y-5 p-4 sm:p-6">
    <h2 className="text-lg font-semibold text-white">Wann das Lab Hunger hat</h2>
    <BarChart
      title="Gekaufte Artikel pro Uhrzeit"
      bars={habits.perHour.map((value, hour) => ({
        tick: hour % 6 === 0 ? `${hour} Uhr` : undefined,
        label: `${hour} bis ${hour + 1} Uhr`,
        value,
        valueText: number(value),
      }))}
    />
    <dl className="grid gap-4 sm:grid-cols-3">
      <Fact
        label="Hungrigster Wochentag"
        value={habits.busiestWeekday === undefined ? undefined : weekdays[habits.busiestWeekday]}
      />
      <Fact
        label="Hungrigster Tag aller Zeiten"
        value={
          habits.busiestDay &&
          `${new Date(habits.busiestDay.isoDay).toLocaleDateString("de-DE", { dateStyle: "medium", timeZone: "UTC" })} (${number(habits.busiestDay.count)} Artikel)`
        }
      />
      <Fact
        label="Spätester Nachtsnack"
        value={habits.latestNightTime && `${habits.latestNightTime} Uhr`}
      />
    </dl>
    <p className="text-base-content/80 text-sm">
      Ohne Gruppen-Käufe, denn die werden alle auf einmal abgerechnet.
    </p>
  </section>
)

const Curiosity = (props: { icon: LucideIcon; title: string; name: string; text: string }) => (
  <li className="panel flex gap-3 p-4">
    <props.icon className="text-primary h-6 w-6 shrink-0" aria-hidden="true" />
    <div className="min-w-0">
      <p className="text-sm">{props.title}</p>
      <p className="font-semibold wrap-anywhere text-white">{props.name}</p>
      <p className="mt-1 text-sm">{props.text}</p>
    </div>
  </li>
)

const Curiosities = ({ curiosities }: { curiosities: LabStats["curiosities"] }) => {
  const { shelfWarmer, evergreen, rising } = curiosities
  if (!shelfWarmer && !evergreen && !rising) return null
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold text-white">Kurioses aus dem Regal</h2>
      <ul className="grid gap-3 md:grid-cols-3">
        {evergreen && (
          <Curiosity
            icon={Flame}
            title="Dauerbrenner"
            name={evergreen.name}
            text={`${evergreen.weeks} Wochen in Folge gekauft`}
          />
        )}
        {rising && (
          <Curiosity
            icon={TrendingUp}
            title="Aufsteiger der Woche"
            name={rising.name}
            text={`${number(rising.count)}-mal in 7 Tagen, vorher im Schnitt ${rising.averageBefore.toLocaleString("de-DE", { maximumFractionDigits: 1 })}-mal`}
          />
        )}
        {shelfWarmer && (
          <Curiosity
            icon={Hourglass}
            title="Ladenhüter"
            name={shelfWarmer.name}
            text={`Wartet seit ${number(shelfWarmer.daysAgo)} Tagen auf jemanden mit Hunger`}
          />
        )}
      </ul>
    </section>
  )
}

const LabStatsPage: NextPage = () => {
  const { data: stats, isLoading } = api.transaction.getLabStats.useQuery(undefined, {
    staleTime: 5 * 60 * 1000, // goes through all sales, so not on every visit
  })

  return (
    <RegularPage width="medium">
      <AccountHeader />
      <p>So isst und trinkt das ganze Lab. Alles anonym, ohne Namen.</p>

      {isLoading && <div className="skeleton h-96" role="status" aria-label="Wird geladen" />}

      {stats && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            <StatCard
              icon={ShoppingBasket}
              title="Insgesamt"
              value={number(stats.itemsSold)}
              description="Artikel verkauft"
              colorClass="primary"
            />
            <StatCard
              icon={CalendarDays}
              title="Letzte 7 Tage"
              value={number(stats.itemsSoldLast7Days)}
              description={`${number(stats.itemsSoldLast30Days)} in den letzten 30 Tagen`}
              colorClass="success"
            />
            <StatCard
              icon={Package}
              title="Auswahl"
              value={number(stats.items.length)}
              description="Verschiedene Artikel verkauft"
              colorClass="info"
            />
            <StatCard
              icon={Users}
              title="Gruppen-Käufe"
              value={number(stats.settledGroupOrders)}
              description="Zusammen bestellt und abgerechnet"
              colorClass="info"
            />
          </div>
          <ItemStatsTable
            icon={Trophy}
            title="Was gekauft wird"
            items={stats.items}
            emptyText="Noch keine Verkäufe"
          />
          {stats.itemsSold > 0 && (
            <>
              <Habits habits={stats.habits} />
              <Curiosities curiosities={stats.curiosities} />
            </>
          )}
        </>
      )}
    </RegularPage>
  )
}

export default LabStatsPage
