import { type NextPage } from "next"
import { useState } from "react"
import PageHeader, { switchClasses, switchOptionClasses } from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import GetMoney from "~/components/PageComponents/GetMoney"
import SendMoney from "~/components/PageComponents/SendMoney"

const modes = {
  send: {
    label: "Senden",
    description: "Überweise jemandem Geld von deinem Guthaben.",
  },
  request: {
    label: "Einfordern",
    description: "Hol dir Geld von einer Person zurück. Es wird sofort von ihrem Konto abgebucht.",
  },
  group: {
    label: "Gruppe aufteilen",
    description:
      "Du hast für mehrere bezahlt? Teile den Betrag auf. Die Anteile werden sofort abgebucht.",
  },
}
type Mode = keyof typeof modes

const SplitPage: NextPage = () => {
  const [mode, setMode] = useState<Mode>("send")

  return (
    <RegularPage width="narrow">
      <PageHeader title="Split" subtitle="Rechne mit anderen ab, ohne Bargeld." />
      <div className={`${switchClasses} sm:w-full`} role="group" aria-label="Aktion">
        {(Object.keys(modes) as Mode[]).map((key) => (
          <button
            type="button"
            key={key}
            aria-pressed={mode === key}
            className={switchOptionClasses(mode === key)}
            onClick={() => setMode(key)}
          >
            {modes[key].label}
          </button>
        ))}
      </div>
      <section className="panel flex flex-col gap-5 p-4 sm:p-6">
        <p>{modes[mode].description}</p>
        {/* hidden instead of removed, so entered values survive switching */}
        <div hidden={mode !== "send"}>
          <SendMoney />
        </div>
        <div hidden={mode === "send"}>
          <GetMoney groupMode={mode === "group"} />
        </div>
      </section>
    </RegularPage>
  )
}

export default SplitPage
