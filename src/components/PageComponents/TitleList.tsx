import {
  CalendarCheck,
  Compass,
  Crown,
  type LucideIcon,
  Moon,
  Recycle,
  Sunrise,
} from "lucide-react"
import { type RouterOutputs } from "~/utils/api"

type Title = RouterOutputs["user"]["getStats"]["titles"][number]

const details: Record<Title["key"], { icon: LucideIcon; name: string; text: string }> = {
  nightOwl: { icon: Moon, name: "Nachteule", text: "Kaufe 5-mal zwischen 22 und 5 Uhr." },
  earlyBird: { icon: Sunrise, name: "Frühstarter", text: "Kaufe 5-mal zwischen 5 und 8 Uhr." },
  regular: {
    icon: CalendarCheck,
    name: "Stammgast",
    text: "Kaufe in 8 der letzten 12 Wochen etwas.",
  },
  explorer: { icon: Compass, name: "Entdecker", text: "Probiere 10 verschiedene Artikel." },
  deposit: { icon: Recycle, name: "Pfand-Pate", text: "Bezahle 5-mal Pfand." },
  monarch: {
    icon: Crown,
    name: "Monarch",
    text: "Kaufe einen Artikel mindestens 10-mal und öfter als alle anderen.",
  },
}

/** Funny titles of the own user, nobody else sees them */
const TitleList = ({ titles }: { titles: Title[] }) => (
  <section className="panel p-4 sm:p-6">
    <h2 className="text-lg font-semibold text-white">Deine Titel</h2>
    <p className="mt-1 text-sm">Nur du siehst sie.</p>
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
      {[...titles]
        .sort((a, b) => Number(b.earned) - Number(a.earned))
        .map((title) => {
          const { icon: Icon, name, text } = details[title.key]
          const itemName = "itemName" in title ? title.itemName : undefined
          return (
            <li
              key={title.key}
              className={`rounded-box flex gap-3 border p-3 ${title.earned ? "border-primary/50 bg-primary/10" : "border-base-content/10 bg-base-200"}`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${title.earned ? "bg-primary text-primary-content" : "bg-base-content/10"}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold wrap-anywhere text-white">
                  {name}
                  {itemName && `: ${itemName}`}
                </p>
                {title.earned ? (
                  <p className="text-sm">
                    {itemName
                      ? `${title.current}-mal gekauft, das schafft niemand öfter.`
                      : "Verdient!"}
                  </p>
                ) : (
                  <>
                    <p className="text-sm">
                      {title.current >= title.target ? "Jemand anderes liegt noch vorn." : text}
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-xs tabular-nums">
                      <progress
                        className="progress progress-primary h-1.5 flex-1"
                        value={Math.min(title.current, title.target)}
                        max={title.target}
                        aria-label={`Fortschritt ${name}`}
                      />
                      {Math.min(title.current, title.target)} von {title.target}
                    </div>
                  </>
                )}
              </div>
            </li>
          )
        })}
    </ul>
  </section>
)

export default TitleList
