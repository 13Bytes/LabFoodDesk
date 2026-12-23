import { api } from "~/utils/api"
import { Balance } from "../General/Balance"
import LowCreditWarning from "../PageComponents/LowCreditWarning"
import PageHeader from "./PageHeader"

/** Shared top of all pages of the account area */
export default function AccountHeader() {
  const { data: userData } = api.user.getMe.useQuery()
  return (
    <>
      <PageHeader
        title="Konto"
        subtitle={userData?.name ?? userData?.email}
        action={
          <p className="flex items-baseline gap-3 sm:flex-col sm:items-end sm:gap-0">
            <span className="text-base-content/80 text-sm">Dein Guthaben</span>
            <span className="text-2xl">
              <Balance balance={userData?.balance} allowOverdraw={userData?.allowOverdraw} />
            </span>
          </p>
        }
        tabs={[
          { href: "/account", label: "Verlauf" },
          { href: "/account/statistik", label: "Statistik" },
          { href: "/account/lab", label: "Lab" },
          { href: "/account/kontostaende", label: "Alle Guthaben" },
        ]}
      />
      <LowCreditWarning />
    </>
  )
}
