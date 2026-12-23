import { TriangleAlert } from "lucide-react"
import Link from "next/link"
import { ITEM_SECURITY_DEPOSIT } from "~/helper/globalTypes"
import { api } from "~/utils/api"

const useLowCredit = () => {
  const { data: userData } = api.user.getMe.useQuery()
  return !!userData && userData.balance < ITEM_SECURITY_DEPOSIT && !userData.allowOverdraw
}

export default function LowCreditWarning() {
  if (!useLowCredit()) return null
  return (
    <div
      role="alert"
      className="rounded-box border-error/40 bg-error/10 flex flex-col gap-3 border p-4 sm:flex-row sm:items-center"
    >
      <TriangleAlert className="text-error hidden h-6 w-6 shrink-0 sm:block" />
      <p className="flex-1">
        <span className="font-semibold text-white">Dein Guthaben ist fast aufgebraucht.</span> Lade
        dein Konto auf, um beim nächsten Gruppen-Kauf dabei zu sein.
      </p>
      <Link href="/top-up" className="btn btn-outline btn-sm">
        Aufladen
      </Link>
    </div>
  )
}

export function LowCreditWarningSymbol() {
  if (!useLowCredit()) return null
  return (
    <Link
      href="/top-up"
      aria-label="Dein Guthaben ist fast aufgebraucht. Jetzt aufladen"
      title="Dein Guthaben ist fast aufgebraucht"
    >
      <TriangleAlert className="text-error h-5 w-5" />
    </Link>
  )
}
