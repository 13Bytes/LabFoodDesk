import { unknownUserName } from "~/helper/generalFunctions"
import { type NextPage } from "next"
import { useSession } from "next-auth/react"
import { UserAvatar } from "~/components/General/UserAvatar"
import PageHeader from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import SendMoney from "~/components/PageComponents/SendMoney"
import { api } from "~/utils/api"

const steps = [
  "Gib einer der Personen unten Bargeld. Nur sie können dein Konto aufladen.",
  "Bitte sie, dir den Betrag in LabEats gutzuschreiben.",
  "Das Guthaben ist sofort da und du kannst einkaufen.",
]

const TopUp: NextPage = () => {
  const { data: cashiers, isLoading } = api.user.getAllUsersWithAllowOverdraw.useQuery()
  const sessionUser = useSession().data?.user
  const isCashier = cashiers?.some((user) => user.id === sessionUser?.id)

  if (isLoading) {
    return (
      <RegularPage width="narrow">
        <PageHeader title="Aufladen" />
        <div className="skeleton h-80" role="status" aria-label="Wird geladen" />
      </RegularPage>
    )
  }

  if (isCashier) {
    return (
      <RegularPage width="narrow">
        <PageHeader
          title="Aufladen"
          subtitle="Du darfst Bargeld annehmen und es anderen gutschreiben."
        />
        <section className="panel space-y-5 p-4 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold text-white">Bareinzahlung gutschreiben</h2>
            <p className="mt-1">
              Du behältst das Bargeld. Der gleiche Betrag geht von deinem LabEats-Konto auf das der
              anderen Person.
            </p>
          </div>
          <SendMoney cashDeposit />
        </section>
      </RegularPage>
    )
  }

  return (
    <RegularPage width="narrow">
      <PageHeader title="Aufladen" subtitle="Dein Konto lädst du mit Bargeld auf." />
      <section className="panel p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-white">So funktioniert&apos;s</h2>
        <ol className="mt-4 space-y-4">
          {steps.map((step, index) => (
            <li key={step} className="flex gap-3">
              <span className="bg-primary/20 text-primary flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold">
                {index + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
      </section>
      <section className="panel p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-white">Hier kannst du einzahlen</h2>
        {cashiers?.length ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {cashiers.map((user) => (
              <li key={user.id} className="flex items-center gap-3 font-medium">
                <UserAvatar name={user.name} size="sm" tone="soft" aria-hidden="true" />
                {user.name ?? unknownUserName}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2">Zurzeit nimmt niemand Bargeld an. Bitte frag einen Admin.</p>
        )}
      </section>
    </RegularPage>
  )
}

export default TopUp
