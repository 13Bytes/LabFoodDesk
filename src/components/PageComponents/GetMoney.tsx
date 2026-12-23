import { AlertCircle, AlertTriangle, ArrowDownLeft, Undo, X } from "lucide-react"
import { type ReactNode, useState } from "react"
import DecimalInput from "~/components/General/DecimalInput"
import { toast } from "~/components/General/Toast"
import {
  calculateSplit,
  formatEuro,
  type SplitMode,
  unknownUserName,
} from "~/helper/generalFunctions"
import { api } from "~/utils/api"
import { switchOptionClasses } from "../Layout/PageHeader"
import { AmountInput, NoteInput, UserSelect } from "./MoneyInputs"

type Props = {
  groupMode?: boolean
}

type MoneyRequest = { moneySourceUserId: string; amount: number }

// amount and note are shared by both forms, so they survive switching between them
type FormProps = {
  amount: number
  setAmount: (amount: number) => void
  note: string
  setNote: (note: string) => void
  submit: (requests: MoneyRequest[], onSuccess: () => void) => Promise<void>
  isPending: boolean
}

const GetMoney = (props: Props) => {
  const trpcUtils = api.useUtils()
  const [amount, setAmount] = useState<number>(1)
  const [note, setNote] = useState("")

  const apiRetractMoney = api.transaction.retractMoney.useMutation()

  const submit = async (requests: MoneyRequest[], onSuccess: () => void) => {
    try {
      await apiRetractMoney.mutateAsync({ requests, note })
    } catch {
      return // already reported (see utils/api.ts)
    }
    const total = requests.reduce((sum, request) => sum + request.amount, 0)
    toast.success(`${formatEuro(total)} eingefordert`)
    setAmount(1)
    setNote("")
    onSuccess()
    await Promise.all([trpcUtils.user.invalidate(), trpcUtils.transaction.invalidate()])
  }

  const formProps: FormProps = {
    amount,
    setAmount,
    note,
    setNote,
    submit,
    isPending: apiRetractMoney.isPending,
  }

  return props.groupMode ? (
    <GroupRequestForm {...formProps} />
  ) : (
    <SingleRequestForm {...formProps} />
  )
}

const SubmitButton = (props: { disabled: boolean; label: string; onClick: () => void }) => (
  <button
    type="button"
    className="btn btn-primary btn-block"
    onClick={props.onClick}
    disabled={props.disabled}
  >
    <ArrowDownLeft className="h-5 w-5" />
    {props.label}
  </button>
)

// request money from one user
const SingleRequestForm = (props: FormProps) => {
  const [selectedUser, setSelectedUser] = useState("")
  const isValid = !!selectedUser && props.amount > 0

  return (
    <div className="space-y-5">
      <AmountInput label="Betrag" value={props.amount} onChange={props.setAmount} />
      <UserSelect label="Von" value={selectedUser} onChange={setSelectedUser} />
      <NoteInput value={props.note} onChange={props.setNote} />
      <SubmitButton
        disabled={!isValid || props.isPending}
        label={isValid ? `${formatEuro(props.amount)} einfordern` : "Einfordern"}
        onClick={() =>
          void props.submit([{ moneySourceUserId: selectedUser, amount: props.amount }], () =>
            setSelectedUser(""),
          )
        }
      />
    </div>
  )
}

// share === undefined: calculated automatically
type Participant = { userId: string; share?: number }

const splitModes: { mode: SplitMode; label: string; unit: string }[] = [
  { mode: "factor", label: "Faktoren", unit: "×" },
  { mode: "percent", label: "Prozent", unit: "%" },
  { mode: "absolute", label: "Beträge", unit: "€" },
]

// split a total between several users (and optionally yourself)
const GroupRequestForm = (props: FormProps) => {
  const allUserRequest = api.user.getAllUsers.useQuery()
  const [splitMode, setSplitMode] = useState<SplitMode>("factor")
  const [includeSelf, setIncludeSelf] = useState(true)
  const [selfShare, setSelfShare] = useState<number>()
  const [participants, setParticipants] = useState<Participant[]>([])

  const totalAmount = props.amount
  // self (if included) is always the last share
  const enteredShares = [...participants.map((p) => p.share), ...(includeSelf ? [selfShare] : [])]
  const { shares, amounts } = calculateSplit(totalAmount, enteredShares, splitMode)
  // with only fixed amounts, the total is their sum - otherwise it stays as entered
  const allAmountsFixed =
    splitMode === "absolute" &&
    enteredShares.length > 0 &&
    enteredShares.every((share) => share !== undefined)
  const effectiveTotal = allAmountsFixed
    ? amounts.reduce((sum, amount) => sum + amount, 0)
    : totalAmount
  const participantAmounts = amounts.slice(0, participants.length)
  const requestedAmount = participantAmounts.reduce((sum, amount) => sum + amount, 0)
  const percentSum = shares.reduce((sum, share) => sum + share, 0)
  const unit = splitModes.find((m) => m.mode === splitMode)?.unit

  // called before every change of the shares: while all amounts are fixed, the total is their sum -
  // store it, so the total stays put once an amount becomes automatic again
  const keepTotal = () => {
    if (allAmountsFixed) props.setAmount(effectiveTotal)
  }

  const getUserName = (userId: string) =>
    allUserRequest.data?.find((u) => u.id === userId)?.name ?? unknownUserName

  const validationError = (() => {
    if (participants.length === 0) return "Wähle mindestens eine Person aus"
    if (!(effectiveTotal > 0)) return "Gib einen Gesamtbetrag an"
    if (splitMode === "percent" && shares.some((share) => share < 0))
      return "Die festen Prozente ergeben mehr als 100%"
    if (splitMode === "percent" && Math.abs(percentSum - 100) > 0.001)
      return `Die Prozente müssen 100% ergeben (aktuell ${+percentSum.toFixed(2)}%) - setze einen Wert auf automatisch zurück`
    if (splitMode === "absolute" && shares.some((share) => share < 0))
      return "Die festen Beträge übersteigen den Gesamtbetrag"
    if (participantAmounts.some((amount) => !(amount > 0)))
      return "Jede ausgewählte Person braucht einen Anteil größer 0"
    return undefined
  })()

  const changeSplitMode = (mode: SplitMode) => {
    if (mode === splitMode) return
    // keep the split: fixed shares stay fixed (converted to the new mode), automatic ones stay automatic.
    // All effective shares are proportional to the amounts, so their normalized weights are the same in every mode.
    const shareSum = shares.reduce((sum, share) => sum + share, 0)
    const weights = shares.map((share) => share / shareSum)
    const autoIndex = enteredShares.findIndex((share) => share === undefined)
    // factor 1 = the automatic share - or the smallest positive one, if there is none (or it's negative)
    const autoWeight = autoIndex >= 0 ? (weights[autoIndex] ?? 0) : 0
    const factorUnit = autoWeight > 0 ? autoWeight : Math.min(...weights.filter((w) => w > 0))
    // negative automatic shares (fixed shares exceed the whole) are fine: the fixed ones are converted anyway
    const canConvert =
      shareSum > 0 &&
      (mode !== "absolute" || effectiveTotal > 0) &&
      (mode !== "factor" || factorUnit > 0)
    const newShares = enteredShares.map((share, i) => {
      if (!canConvert || share === undefined) return undefined
      const weight = weights[i] ?? 0
      return mode === "factor"
        ? weight / factorUnit
        : mode === "percent"
          ? weight * 100
          : weight * effectiveTotal
    })
    setParticipants(participants.map((p, i) => ({ ...p, share: newShares[i] })))
    setSelfShare(newShares[participants.length])
    props.setAmount(effectiveTotal)
    setSplitMode(mode)
  }

  const addParticipant = (userId: string) => {
    if (!userId || participants.some((p) => p.userId === userId)) return
    keepTotal()
    setParticipants([...participants, { userId }])
  }

  const updateShare = (userId: string, share: number | undefined) => {
    keepTotal()
    setParticipants(participants.map((p) => (p.userId === userId ? { ...p, share } : p)))
  }

  const updateSelfShare = (share: number | undefined) => {
    keepTotal()
    setSelfShare(share)
  }

  const removeParticipant = (userId: string) => {
    keepTotal()
    setParticipants(participants.filter((p) => p.userId !== userId))
  }

  const toggleIncludeSelf = (include: boolean) => {
    keepTotal()
    setSelfShare(undefined)
    setIncludeSelf(include)
  }

  const getMoneyAction = async () => {
    if (validationError) return
    await props.submit(
      participants.map((p, i) => ({
        moneySourceUserId: p.userId,
        amount: participantAmounts[i] ?? 0,
      })),
      () => {
        setParticipants([])
        setSelfShare(undefined)
      },
    )
  }

  // automatic shares show their calculated value as placeholder - typing into a field fixes it, ⭮ or clearing it makes it automatic again
  const shareRow = (
    key: string,
    name: ReactNode,
    index: number,
    onChange: (value: number | undefined) => void,
    onRemove?: () => void,
  ) => {
    const value = enteredShares[index]
    return (
      // "contents": the cells are laid out by the surrounding grid, so each column fits its widest entry
      <div key={key} className="contents">
        <span className="truncate font-medium">{name}</span>
        <div className="relative w-20 sm:w-28">
          <DecimalInput
            className="input input-sm placeholder:text-base-content/80 w-full pr-6 text-right"
            value={value}
            placeholder={(+(shares[index] ?? 0).toFixed(4)).toString()}
            min={0}
            max={splitMode === "percent" ? 100 : undefined}
            // empty field: automatic again
            onChange={(share) => onChange(Number.isNaN(share) ? undefined : share)}
          />
          <span className="text-base-content/80 absolute top-1/2 right-2 -translate-y-1/2 text-sm">
            {unit}
          </span>
        </div>
        <span className="text-base-content/80 text-right text-sm tabular-nums">
          {splitMode !== "absolute" && formatEuro(amounts[index] ?? 0)}
        </span>
        {/* fixed slots, so the buttons stay aligned in every row */}
        <div className="flex">
          {value !== undefined ? (
            <button
              type="button"
              className="btn btn-ghost btn-xs btn-square"
              onClick={() => onChange(undefined)}
              title="Automatisch berechnen"
              aria-label="Automatisch berechnen"
            >
              <Undo className="h-3 w-3" />
            </button>
          ) : (shares[index] ?? 0) < 0 ? (
            // automatic share is negative: the fixed shares exceed the whole
            <span
              className="text-warning inline-flex h-6 w-6 items-center justify-center"
              title="Die festen Anteile übersteigen das Ganze"
            >
              <AlertTriangle className="h-3 w-3" />
            </span>
          ) : (
            <span className="w-6 pointer-coarse:w-11" />
          )}
          {onRemove ? (
            <button
              type="button"
              className="btn btn-ghost btn-xs btn-square"
              onClick={onRemove}
              aria-label="Entfernen"
            >
              <X className="h-3 w-3" />
            </button>
          ) : (
            <span className="w-6 pointer-coarse:w-11" />
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <AmountInput
        label="Gesamtbetrag"
        value={allAmountsFixed ? +effectiveTotal.toFixed(4) : props.amount}
        onChange={props.setAmount}
        disabled={allAmountsFixed}
        hint={allAmountsFixed ? "Summe der einzelnen Beträge" : undefined}
      />

      <div className="space-y-3">
        <UserSelect
          label="Aufteilen mit"
          placeholder="Person hinzufügen"
          value=""
          onChange={addParticipant}
          exclude={participants.map((p) => p.userId)}
        />
        <label className="flex w-fit cursor-pointer items-center gap-3 py-1">
          <input
            type="checkbox"
            className="checkbox"
            checked={includeSelf}
            onChange={(e) => toggleIncludeSelf(e.target.checked)}
          />
          Ich zahle auch einen Anteil
        </label>
      </div>

      {participants.length > 0 && (
        <div className="rounded-box border-base-content/10 bg-base-200 space-y-4 border p-3 sm:p-4">
          <div
            className="rounded-field bg-base-300 flex p-1"
            role="group"
            aria-label="Aufteilen nach"
          >
            {splitModes.map((m) => (
              <button
                type="button"
                key={m.mode}
                aria-pressed={splitMode === m.mode}
                className={switchOptionClasses(splitMode === m.mode)}
                onClick={() => changeSplitMode(m.mode)}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-2">
            {participants.map((p, i) =>
              shareRow(
                p.userId,
                getUserName(p.userId),
                i,
                (value) => updateShare(p.userId, value),
                () => removeParticipant(p.userId),
              ),
            )}
            {includeSelf && shareRow("self", "Ich", participants.length, updateSelfShare)}
          </div>
        </div>
      )}

      <NoteInput value={props.note} onChange={props.setNote} />

      <div className="space-y-3">
        <SubmitButton
          disabled={!!validationError || props.isPending}
          label={
            validationError
              ? "Einfordern"
              : `${formatEuro(requestedAmount)} von ${participants.length} ${participants.length === 1 ? "Person" : "Personen"} einfordern`
          }
          onClick={() => void getMoneyAction()}
        />
        {validationError && (
          <p className="text-base-content/80 flex items-center gap-2 text-sm">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {validationError}
          </p>
        )}
      </div>
    </div>
  )
}

export default GetMoney
