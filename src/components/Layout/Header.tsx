import { ChevronDown, LogOut, Shield } from "lucide-react"
import { signOut, useSession } from "next-auth/react"
import Link from "next/link"
import { useRouter } from "next/router"
import { api } from "~/utils/api"
import { Balance } from "../General/Balance"
import { UserAvatar } from "../General/UserAvatar"
import { LowCreditWarningSymbol } from "../PageComponents/LowCreditWarning"
import { adminNavigation, closeDropdown, isActivePath, mainNavigation } from "./navigation"
import RetractionDot from "./RetractionDot"

const menuClasses =
  "menu dropdown-content z-50 mt-2 w-60 rounded-box border border-base-content/10 bg-neutral p-2 shadow-xl"

const AdminLinks = () => {
  const { pathname } = useRouter()
  return adminNavigation.map((item) => (
    <li key={item.href}>
      <Link
        href={item.href}
        onClick={closeDropdown}
        aria-current={isActivePath(pathname, item.href) ? "page" : undefined}
        className={`py-2 pointer-coarse:py-3 ${isActivePath(pathname, item.href) ? "bg-base-content/15 font-semibold text-white" : ""}`}
      >
        <item.icon className="h-4 w-4" />
        {item.label}
      </Link>
    </li>
  ))
}

export default function Header() {
  const { data: sessionData } = useSession()
  const { pathname } = useRouter()
  const loggedIn = !!sessionData?.user
  const { data: userData } = api.user.getMe.useQuery(undefined, { enabled: loggedIn })

  if (!loggedIn) return null

  return (
    <header className="border-base-content/10 bg-base-200 sticky top-0 z-40 border-b">
      <div className="mx-auto flex h-16 max-w-[100rem] items-center justify-between gap-2 px-4 sm:px-6">
        <Link
          className="rounded-field text-2xl font-extrabold tracking-tight whitespace-nowrap text-white"
          href="/buy"
        >
          <span className="text-primary">Lab</span> Eats
        </Link>

        <nav aria-label="Hauptnavigation" className="hidden items-center gap-1 lg:flex">
          {mainNavigation.map((item) => {
            const active = isActivePath(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-field flex h-10 items-center gap-2 px-3 text-sm font-medium transition-colors ${
                  active ? "bg-primary text-primary-content" : "hover:bg-base-content/10"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
                {item.href === "/account" && <RetractionDot />}
              </Link>
            )
          })}
          {sessionData.user.is_admin && (
            <div className="dropdown dropdown-end">
              <div
                tabIndex={0}
                role="button"
                className={`rounded-field flex h-10 cursor-pointer items-center gap-2 px-3 text-sm font-medium transition-colors ${
                  isActivePath(pathname, "/admin")
                    ? "bg-warning text-warning-content"
                    : "hover:bg-base-content/10"
                }`}
              >
                <Shield className="h-4 w-4" />
                Admin
                <ChevronDown className="h-4 w-4" />
              </div>
              <ul tabIndex={0} className={menuClasses}>
                <AdminLinks />
              </ul>
            </div>
          )}
        </nav>

        <div className="flex items-center gap-3">
          <LowCreditWarningSymbol />
          <Link href="/account" className="rounded-field" aria-label="Dein Guthaben">
            <Balance balance={userData?.balance} allowOverdraw={userData?.allowOverdraw} />
          </Link>
          <div className="dropdown dropdown-end">
            <UserAvatar
              tabIndex={0}
              role="button"
              aria-label="Menü öffnen"
              name={sessionData.user.name ?? sessionData.user.email}
              size="sm"
              className="cursor-pointer"
            />
            <ul tabIndex={0} className={menuClasses}>
              <li className="menu-title text-base-content/80 truncate">
                {sessionData.user.name ?? sessionData.user.email}
              </li>
              {sessionData.user.is_admin && (
                <li className="lg:hidden">
                  <span className="menu-title text-warning flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    Admin
                  </span>
                  <ul>
                    <AdminLinks />
                  </ul>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={() => void signOut({ callbackUrl: "/" })}
                  className="py-2 pointer-coarse:py-3"
                >
                  <LogOut className="h-4 w-4" />
                  Abmelden
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </header>
  )
}
