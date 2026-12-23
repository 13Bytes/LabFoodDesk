import { type ReactNode } from "react"
import { localStringOptions } from "~/helper/globalTypes"
import { UserAvatar } from "../General/UserAvatar"

type CardProps = {
  name: string | null
  date: Date
  dateLabel: string
  status: { label: string; className: string }
  shopper: ReactNode
  children: ReactNode
}

/** Frame of a group order - the same while ordering, billing and in the history */
export const GroupOrderCard = (props: CardProps) => (
  <article className="panel flex flex-col gap-5 p-4 sm:p-6">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <span className={`badge badge-soft badge-sm font-medium ${props.status.className}`}>
          {props.status.label}
        </span>
        <h2 className="mt-2 text-xl font-bold wrap-anywhere text-white sm:text-2xl">
          {props.name}
        </h2>
      </div>
      <dl className="grid shrink-0 grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 text-sm">
        <dt>{props.dateLabel}</dt>
        <dd className="font-semibold text-white">
          {props.date.toLocaleString("de", localStringOptions)}
        </dd>
        <dt>Einkauf</dt>
        <dd className="font-semibold text-white">{props.shopper}</dd>
      </dl>
    </header>
    {props.children}
  </article>
)

type Entry = {
  id: string
  userName: string | null | undefined
  items: string
  /** shown on the right, e.g. a price or button */
  aside?: ReactNode
}

export const GroupOrderEntries = ({ title, entries }: { title: string; entries: Entry[] }) => {
  if (entries.length === 0) return null
  return (
    <section>
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="divide-base-content/10 mt-1 divide-y">
        {entries.map((entry) => (
          <li key={entry.id} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 py-2">
            <UserAvatar name={entry.userName} size="sm" tone="soft" aria-hidden="true" />
            <div className="min-w-32 flex-1">
              <p className="font-medium text-white">{entry.items}</p>
              <p className="text-sm">{entry.userName}</p>
            </div>
            {entry.aside}
          </li>
        ))}
      </ul>
    </section>
  )
}

export const groupOrderTabs = [
  { href: "/grouporders", label: "Aktuell" },
  { href: "/grouporders/history", label: "Verlauf" },
]
