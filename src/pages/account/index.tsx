import { Receipt, Undo } from "lucide-react"
import { type NextPage } from "next"
import React from "react"
import { type Transaction } from "~/generated/prisma/client"
import EmptyState from "~/components/General/EmptyState"
import { Pagination } from "~/components/General/Pagination"
import { toast } from "~/components/General/Toast"
import AccountHeader from "~/components/Layout/AccountHeader"
import RegularPage from "~/components/Layout/RegularPage"
import { formatEuro, unknownUserName } from "~/helper/generalFunctions"
import { type Tid } from "~/helper/zodTypes"
import { api } from "~/utils/api"

const AccountPage: NextPage = () => {
  const [page, setPage] = React.useState(0)
  const [currentTime, setCurrentTime] = React.useState(() => Date.now())
  const trpcUtils = api.useUtils()

  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now())
    }, 60_000)

    return () => {
      clearInterval(timer)
    }
  }, [])

  const { data: userData } = api.user.getMe.useQuery()
  const {
    data: transactionData,
    fetchNextPage,
    hasNextPage,
  } = api.transaction.getMineInfinite.useInfiniteQuery(
    {},
    {
      placeholderData: (previousData) => previousData,
      getNextPageParam: (lastPage) => {
        if (lastPage.nextPageExists) {
          return lastPage.pageNumber + 1
        } else {
          return undefined
        }
      },
    },
  )
  const undoTransactionRequest = api.transaction.undoTransaction.useMutation()
  const { mutate: markRetractionsSeen } = api.user.markRetractionsSeen.useMutation({
    onSuccess: () => trpcUtils.user.getUnseenRetractionCount.invalidate(),
    // happens in the background, so there's nothing to report
    onError: (error) => console.error(error),
  })

  // everything up to the newest shown transaction counts as seen - clears the dot in the header
  const newestTransactionTime = transactionData?.pages[0]?.items[0]?.createdAt.getTime()
  React.useEffect(() => {
    if (newestTransactionTime !== undefined) {
      markRetractionsSeen({ seenUntil: new Date(newestTransactionTime) })
    }
  }, [newestTransactionTime, markRetractionsSeen])
  const maxPage = hasNextPage ? Infinity : page

  function userIsTransactionDestination(transaction: Transaction): boolean {
    return transaction.moneyDestinationUserId === userData?.id
  }

  /** what happened, seen from the own account */
  function transactionDisplayDetails(transaction: Transaction) {
    if (transaction.canceled) return { gain: undefined, text: "Storniert" }
    const isPositive = transaction.totalAmount >= 0
    switch (transaction.type) {
      case 0:
        return { gain: false, text: "Gekauft" }
      case 1:
        return { gain: true, text: "Verkauft" }
      case 2: {
        const isDestination = userIsTransactionDestination(transaction)
        // negative transfers are requested by the user, so the money comes from the destination
        if (isPositive) {
          return isDestination
            ? { gain: true, text: "Erhalten von" }
            : { gain: false, text: "Gesendet an" }
        }
        return isDestination
          ? { gain: false, text: "Eingezogen von" }
          : { gain: true, text: "Eingefordert von" }
      }
      case 3:
        return isPositive
          ? { gain: true, text: "Gutgeschrieben" }
          : { gain: false, text: "Abgezogen" }
      default:
        return { gain: undefined, text: "Vorgemerkt" }
    }
  }

  async function rescind(transactionId: Tid) {
    try {
      await undoTransactionRequest.mutateAsync({ transactionId })
      toast.success("Kauf storniert")
    } catch {
      // already reported (see utils/api.ts)
    }
    await trpcUtils.transaction.invalidate()
    await trpcUtils.user.invalidate()
  }

  const isTransactionRevertable = (transaction: Transaction) => {
    // bookings of group orders can only be reverted as a whole
    if (transaction.type !== 0 || transaction.canceled || transaction.groupOrderId) {
      return false
    }
    return transaction.createdAt.getTime() >= currentTime - 1000 * 60 * 15
  }
  const transactions = transactionData?.pages[page]?.items

  return (
    <RegularPage width="medium">
      <AccountHeader />

      {!transactions && <div className="skeleton h-96" role="status" aria-label="Wird geladen" />}

      {transactions?.length === 0 && (
        <EmptyState icon={Receipt} title="Noch keine Transaktionen">
          Hier erscheinen deine Käufe und Überweisungen.
        </EmptyState>
      )}

      {!!transactions?.length && (
        <ul className="panel divide-base-content/10 divide-y">
          {transactions.map((transaction) => {
            const { gain, text } = transactionDisplayDetails(transaction)
            const person =
              transaction.type === 2 &&
              (userIsTransactionDestination(transaction)
                ? (transaction.user.name ?? unknownUserName)
                : (transaction.moneyDestination?.name ?? unknownUserName))
            const fees =
              transaction.totalAmount - (transaction.amountWithoutFees ?? transaction.totalAmount)

            return (
              <li key={transaction.id} className="flex items-center gap-3 p-4 sm:gap-6">
                <div className="min-w-0 flex-1">
                  <p className="font-medium wrap-anywhere text-white">
                    {[...transaction.items, ...transaction.procurementItems]
                      .map((item) => item.item.name)
                      .join(", ") ||
                      transaction.note ||
                      "Überweisung"}
                  </p>
                  <p className="mt-0.5 text-sm">
                    {text} {person && <span className="font-medium">{person}</span>}
                  </p>
                  <p className="text-base-content/80 mt-0.5 text-xs">
                    {transaction.createdAt.toLocaleString("de-DE", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row-reverse sm:items-center sm:gap-4">
                  <div className="text-right tabular-nums sm:min-w-28">
                    <p
                      className={`text-lg font-bold whitespace-nowrap ${transaction.canceled ? "line-through" : gain === undefined ? "" : gain ? "text-success" : "text-error"}`}
                    >
                      {gain === undefined ? "" : gain ? "+" : "−"}
                      {formatEuro(Math.abs(transaction.totalAmount))}
                    </p>
                    {fees >= 0.005 && (
                      <p className="text-base-content/80 text-xs">
                        inkl. {formatEuro(fees)} Aufpreis
                      </p>
                    )}
                  </div>
                  {isTransactionRevertable(transaction) && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm border-base-content/25"
                      onClick={() => void rescind(transaction.id)}
                      disabled={undoTransactionRequest.isPending}
                      title="Nur innerhalb von 15 Minuten möglich"
                    >
                      <Undo className="h-4 w-4" />
                      Stornieren
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Pagination page={page} maxPage={maxPage} setPage={setPage} fetchNextPage={fetchNextPage} />
    </RegularPage>
  )
}

export default AccountPage
