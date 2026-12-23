import { useState } from "react"
import { z } from "zod"
import { Send } from "lucide-react"
import Field from "~/components/General/Field"
import { toast } from "~/components/General/Toast"
import PageHeader from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import ClearingAccountOverview from "~/components/PageComponents/ClearingAccountOverview"
import { AmountInput, UserSelect } from "~/components/PageComponents/MoneyInputs"
import { formatEuro } from "~/helper/generalFunctions"
import { type Tid, id } from "~/helper/zodTypes"
import { api } from "~/utils/api"

export const sendMoneyFromClearingAccountSchema = z.object({
  sourceClearingAccountId: id,
  destinationUserId: id,
  amount: z.number(),
  note: z.string().optional(),
})

const ClearingAccountPage = () => {
  const allClearingAccountsRequest = api.clearingAccount.getAll.useQuery()

  const trpcUtils = api.useUtils()

  const [amountSend, setAmountSend] = useState<number>(1)
  const [selectedDestinationUser, setSelectedDestinationUser] = useState<Tid>()
  const [selectedOriginClearingAccount, setSelectedOriginClearingAccount] = useState<Tid>()
  const [noteSend, setNoteSend] = useState<string>()

  // negative amounts are allowed, they book money back to the clearing account
  const correctEntries =
    !!selectedDestinationUser && !!selectedOriginClearingAccount && !!amountSend

  const sendRequest = api.clearingAccount.sendMoneyFromClearingAccount.useMutation()

  const sendMoneyAction = async () => {
    if (!correctEntries) return
    try {
      await sendRequest.mutateAsync({
        amount: amountSend,
        destinationUserId: selectedDestinationUser,
        sourceClearingAccountId: selectedOriginClearingAccount,
        note: noteSend,
      })
    } catch {
      return // already reported (see utils/api.ts)
    }
    toast.success(`${formatEuro(amountSend)} ausgezahlt`)
    setAmountSend(1)
    setSelectedDestinationUser("")
    setSelectedOriginClearingAccount("")
    setNoteSend("")
    await Promise.all([
      trpcUtils.clearingAccount.invalidate(),
      trpcUtils.user.invalidate(),
      trpcUtils.transaction.invalidate(),
    ])
  }

  return (
    <RegularPage>
      <PageHeader title="Verrechnungskonten" />
      <ClearingAccountOverview />

      <section className="panel space-y-5 p-4 sm:p-6">
        <div>
          <h2 className="flex items-center gap-2.5 text-lg font-semibold text-white">
            <Send className="text-primary h-5 w-5" aria-hidden="true" />
            Auszahlen
          </h2>
          <p className="mt-1">
            Überweise Geld von einem Verrechnungskonto an einen Nutzer, z. B. für einen Einkauf. Ein
            negativer Betrag bucht Geld zurück auf das Verrechnungskonto.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Von Verrechnungskonto">
            <select
              className="select w-full"
              value={selectedOriginClearingAccount ?? ""}
              onChange={(e) => setSelectedOriginClearingAccount(e.target.value)}
            >
              <option value="" disabled>
                Verrechnungskonto auswählen
              </option>
              {allClearingAccountsRequest.data?.map((account) => (
                <option value={account.id} key={account.id}>
                  {account.name} ({formatEuro(account.balance)})
                </option>
              ))}
            </select>
          </Field>
          <UserSelect
            label="An"
            value={selectedDestinationUser ?? ""}
            onChange={setSelectedDestinationUser}
            includeSelf
          />
          <AmountInput label="Betrag" value={amountSend} onChange={setAmountSend} allowNegative />
          <Field label="Verwendungszweck">
            <input
              type="text"
              className="input input-lg w-full"
              value={noteSend ?? ""}
              placeholder="z. B. Getränke nachgekauft"
              onChange={(e) => setNoteSend(e.target.value)}
            />
          </Field>
        </div>
        <button
          type="button"
          className="btn btn-primary w-full sm:w-auto"
          disabled={!correctEntries || sendRequest.isPending}
          onClick={() => void sendMoneyAction()}
        >
          <Send className="h-4 w-4" />
          {correctEntries ? `${formatEuro(amountSend)} auszahlen` : "Auszahlen"}
        </button>
      </section>
    </RegularPage>
  )
}

export default ClearingAccountPage
