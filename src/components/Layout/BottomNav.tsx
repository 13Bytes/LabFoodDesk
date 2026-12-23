import { useSession } from "next-auth/react"
import Link from "next/link"
import { useRouter } from "next/router"
import { isActivePath, mainNavigation } from "./navigation"
import RetractionDot from "./RetractionDot"

/**
 * Main navigation on phones.
 * Stays visible while mobile browsers collapse their address bar: that only works as long as the
 * page itself scrolls and no parent has a transform, filter or its own scrolling.
 */
export default function BottomNav() {
  const { pathname } = useRouter()
  const { data: session } = useSession()
  if (!session?.user) return null

  return (
    <nav
      aria-label="Hauptnavigation"
      className="border-base-content/10 bg-base-200 fixed inset-x-0 bottom-0 z-40 border-t pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] lg:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-xl grid-cols-5">
        {mainNavigation.map((item) => {
          const active = isActivePath(pathname, item.href)
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-1 text-[0.6875rem] leading-none font-medium whitespace-nowrap ${
                  active ? "text-white" : "text-base-content/80"
                }`}
              >
                <span
                  className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-primary text-primary-content" : ""
                  }`}
                >
                  <item.icon className="h-5 w-5" aria-hidden="true" />
                  {item.href === "/account" && (
                    <span className="absolute -top-1 right-1">
                      <RetractionDot />
                    </span>
                  )}
                </span>
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
