import { Banknote, Send } from "lucide-react"
import { useState } from "react"
import { toast } from "~/components/General/Toast"
import { formatEuro } from "~/helper/generalFunctions"
import { api } from "~/utils/api"
import { AmountInput, NoteInput, UserSelect } from "./MoneyInputs"

type Props = {
  /** credit cash that was handed over, instead of a transfer between friends */
  cashDeposit?: boolean
}

const SendMoney = ({ cashDeposit = false }: Props) => {
  const trpcUtils = api.useUtils()
  const defaultNote = cashDeposit ? "Einzahlung" : ""
  const [amount, setAmount] = useState(1)
  const [note, setNote] = useState(defaultNote)
  const [destination, setDestination] = useState("")
  const sendRequest = api.transaction.sendMoney.useMutation()

  const isValid = !!destination && amount > 0
  const action = cashDeposit ? "gutschreiben" : "senden"

  const send = async () => {
    try {
      await sendRequest.mutateAsync({ amount, destinationUserId: destination, note })
    } catch {
      return // already reported (see utils/api.ts)
    }
    toast.success(`${formatEuro(amount)} ${cashDeposit ? "gutgeschrieben" : "gesendet"}`)
    setDestination("")
    setAmount(1)
    setNote(defaultNote)
    await Promise.all([trpcUtils.user.invalidate(), trpcUtils.transaction.invalidate()])
  }

  return (
    <div className="space-y-5">
      <AmountInput
        label={cashDeposit ? "Erhaltener Betrag" : "Betrag"}
        value={amount}
        onChange={setAmount}
      />
      <UserSelect
        label={cashDeposit ? "Von wem hast du das Geld bekommen?" : "An"}
        value={destination}
        onChange={setDestination}
      />
      <NoteInput value={note} onChange={setNote} />
      <button
        type="button"
        className="btn btn-primary btn-block"
        onClick={() => void send()}
        disabled={!isValid || sendRequest.isPending}
      >
        {cashDeposit ? <Banknote className="h-5 w-5" /> : <Send className="h-5 w-5" />}
        {isValid ? `${formatEuro(amount)} ${action}` : cashDeposit ? "Gutschreiben" : "Senden"}
      </button>
    </div>
  )
}

export default SendMoney
