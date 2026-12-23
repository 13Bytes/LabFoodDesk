import Head from "next/head"
import Link from "next/link"
import { useRouter } from "next/router"
import { type ReactNode } from "react"

type Props = {
  title: string
  subtitle?: ReactNode
  /** shown on the right, on phones below the title */
  action?: ReactNode
  tabs?: { href: string; label: string }[]
}

export default function PageHeader({ title, subtitle, action, tabs }: Props) {
  const { pathname } = useRouter()
  return (
    <header className="space-y-4">
      <Head>
        <title>{`${title} | LabEats`}</title>
      </Head>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h1>
          {subtitle && <p className="text-base-content/80 mt-1 max-w-prose">{subtitle}</p>}
        </div>
        {action}
      </div>
      {tabs && (
        <nav className={switchClasses} aria-label={title}>
          {tabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={pathname === tab.href ? "page" : undefined}
              className={switchOptionClasses(pathname === tab.href)}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  )
}

// also used for switches inside of a page
export const switchClasses =
  "flex w-full rounded-field border border-base-content/10 bg-base-200 p-1 sm:w-fit"
export const switchOptionClasses = (active: boolean) =>
  `flex min-h-9 flex-1 cursor-pointer items-center justify-center rounded-md px-2 text-center text-sm font-medium transition-colors sm:px-4 sm:whitespace-nowrap pointer-coarse:min-h-11 ${
    active ? "bg-primary text-primary-content" : "hover:bg-base-content/10"
  }`
