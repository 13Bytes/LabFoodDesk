import {
  Archive,
  ArrowLeftRight,
  BarChart3,
  CreditCard,
  FileText,
  Package,
  Plus,
  ShoppingCart,
  UserCog,
  Users,
  Wallet,
} from "lucide-react"

export const mainNavigation = [
  { href: "/buy", label: "Kaufen", icon: ShoppingCart },
  { href: "/grouporders", label: "Gruppen-Kauf", icon: Users },
  { href: "/split", label: "Split", icon: ArrowLeftRight },
  { href: "/top-up", label: "Aufladen", icon: Plus },
  { href: "/account", label: "Konto", icon: Wallet },
]

export const adminNavigation = [
  { href: "/admin/inventory", label: "Inventar", icon: Package },
  { href: "/admin/grouporders", label: "Gruppen-Käufe", icon: Users },
  { href: "/admin/categories", label: "Kategorien", icon: Archive },
  { href: "/admin/clearingAccounts", label: "Verrechnungskonten", icon: CreditCard },
  { href: "/admin/users", label: "Nutzer", icon: UserCog },
  { href: "/admin/allTransactions", label: "Transaktionen", icon: FileText },
  { href: "/admin/stats", label: "Statistik", icon: BarChart3 },
]

export const isActivePath = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`)

/** Closes the focus-driven dropdown menus once an entry was chosen */
export const closeDropdown = () => (document.activeElement as HTMLElement | null)?.blur()
