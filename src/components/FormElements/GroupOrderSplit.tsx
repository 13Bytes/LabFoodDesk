import type { ProcurementItem } from "~/generated/prisma/client"
import { Coins } from "lucide-react"
import { useSession } from "next-auth/react"
import { useMemo, useState } from "react"
import { z } from "zod"
import { calculateAdditionalPricing, categoryFeesAsMarkups } from "~/helper/dataProcessing"
import { BILLING_TOLERANCE } from "~/helper/globalTypes"
import { formatEuro, unknownUserName } from "~/helper/generalFunctions"
import { type Tid, id } from "~/helper/zodTypes"
import { type RouterOutputs, api } from "~/utils/api"
import { ConfirmationModal } from "../General/ConfirmationModal"
import DecimalInput from "../General/DecimalInput"
import Field from "../General/Field"
import { toast } from "../General/Toast"
import { switchOptionClasses } from "../Layout/PageHeader"
import { GroupOrderEntries } from "../PageComponents/GroupOrderCard"

type UserItemList = {
  [user: Tid]: {
    items: ProcurementItem[]
    username: string
  }
}

export const splitSubmitSchema = z.array(
  z.object({
    user: id,
    procurementWishs: z.array(
      z.object({
        id: id,
        items: z.array(
          z.object({
            id: id,
            price: z.number().min(0),
          }),
        ),
      }),
    ),
  }),
)

type SplitSubmit = z.infer<typeof splitSubmitSchema>

type Item =
  RouterOutputs["groupOrders"]["getInProgress"][number]["procurementWishes"][number]["items"][number]

// only one entry per user id
type Split = {
  user: Tid
  procurementWishs: {
    id: Tid
    items: {
      item: Item
      defaultCost: number
      overwritenCost: number | undefined
      finalCost: number
    }[]
  }[]
}

type Props = {
  group: RouterOutputs["groupOrders"]["getInProgress"][number]
}

const buildDerivedGroupData = (group: RouterOutputs["groupOrders"]["getInProgress"][number]) => {
  const itemList: ProcurementItem[] = []
  const userItemList: UserItemList = {}
  const baseSplit: Split[] = []

  group.procurementWishes.forEach((element) => {
    element.items.forEach((item) => {
      itemList.push(item)
      if (Object.keys(userItemList).includes(element.userId)) {
        userItemList[element.userId]!.items.push(item)
      } else {
        userItemList[element.userId] = {
          items: [item],
          username: element.user.name ?? unknownUserName,
        }
      }
    })
  })

  for (const proc of group.procurementWishes) {
    const splitIndex = baseSplit.findIndex((split) => split.user === proc.userId)
    if (splitIndex !== -1) {
      baseSplit[splitIndex]!.procurementWishs.push({
        id: proc.id,
        items: proc.items.map((item) => ({
          item,
          defaultCost: 0,
          overwritenCost: undefined,
          finalCost: 0,
        })),
      })
    } else {
      baseSplit.push({
        user: proc.userId,
        procurementWishs: [
          {
            id: proc.id,
            items: proc.items.map((item) => ({
              item,
              defaultCost: 0,
              overwritenCost: undefined,
              finalCost: 0,
            })),
          },
        ],
      })
    }
  }

  return { itemList, userItemList, baseSplit }
}

const GroupOrderSplit = (props: Props) => {
  const { group } = props

  const trpcUtils = api.useUtils()
  const { data: sessionData } = useSession()

  const allUserRequest = api.user.getAllUsers.useQuery()

  const { itemList, userItemList, baseSplit } = useMemo(() => buildDerivedGroupData(group), [group])

  const [overwrittenCosts, setOverwrittenCosts] = useState<Record<Tid, number | undefined>>({})
  const [itemBuyPrices, setItemBuyPrices] = useState<Record<Tid, number | undefined>>({})
  const pendingItemBuys = group.orders.filter((order) => order.type === 4 && !order.canceled)
  const [closeGroupOrderModalOpen, setCloseGroupOrderModalOpen] = useState(false)

  const [selectedDestination, setSelectedDestination] = useState(
    group.shopperId ?? sessionData?.user.id.toString() ?? "",
  )
  // the session may not be loaded on the first render
  const destination = selectedDestination || sessionData?.user.id || ""
  const [destinationError, setDestinationError] = useState(false)

  const totalItems = itemList.length
  const [totalAmount, setTotalAmount] = useState<number>(0)
  const [costMode, setCostMode] = useState<"total" | "group">("total")
  const itemBuysSum = pendingItemBuys.reduce(
    (sum, order) => sum + (itemBuyPrices[order.id] ?? order.amountWithoutFees ?? 0),
    0,
  )
  const groupAmount = costMode === "total" ? Math.max(0, totalAmount - itemBuysSum) : totalAmount
  const overwriteUserExpence = (cost: number, key: string) => {
    setOverwrittenCosts((previous) => ({
      ...previous,
      [key]: Number.isNaN(cost) ? undefined : cost,
    }))
  }

  const split = useMemo(() => {
    const defaultCost = totalItems > 0 ? groupAmount / totalItems : 0

    const splitWithDefaults = baseSplit.map((userContent) => ({
      ...userContent,
      procurementWishs: userContent.procurementWishs.map((proc) => ({
        ...proc,
        items: proc.items.map((item) => ({
          ...item,
          defaultCost,
          overwritenCost: overwrittenCosts[`${proc.id}-${item.item.id}`],
          finalCost: defaultCost,
        })),
      })),
    }))

    let overwrittenItems = 0
    let overwrittenItemsSum = 0

    for (const userContent of splitWithDefaults) {
      for (const proc of userContent.procurementWishs) {
        for (const item of proc.items) {
          if (item.overwritenCost !== undefined) {
            overwrittenItemsSum += item.overwritenCost
            overwrittenItems += 1
          }
        }
      }
    }

    const remainingItems = totalItems - overwrittenItems
    const pricePerRemainingItem =
      groupAmount - overwrittenItemsSum > 0 && remainingItems > 0
        ? (groupAmount - overwrittenItemsSum) / remainingItems
        : 0

    return splitWithDefaults.map((userContent) => ({
      ...userContent,
      procurementWishs: userContent.procurementWishs.map((proc) => ({
        ...proc,
        items: proc.items.map((item) => ({
          ...item,
          finalCost: item.overwritenCost ?? pricePerRemainingItem,
        })),
      })),
    }))
  }, [baseSplit, overwrittenCosts, groupAmount, totalItems])

  const allUsersOverwritten = useMemo(() => {
    let overwrittenItemsSum = 0
    for (const userContent of split) {
      for (const proc of userContent.procurementWishs) {
        for (const item of proc.items) {
          if (item.overwritenCost !== undefined) {
            overwrittenItemsSum += item.overwritenCost
          }
        }
      }
    }
    return overwrittenItemsSum > groupAmount ? overwrittenItemsSum : undefined
  }, [split, groupAmount])

  // what the shopper paid (incl. single items) - the billed prices have to add up to it
  const expectedTotal =
    totalItems === 0
      ? itemBuysSum
      : allUsersOverwritten !== undefined
        ? allUsersOverwritten + itemBuysSum
        : costMode === "total"
          ? totalAmount
          : totalAmount + itemBuysSum
  const billedTotal =
    split
      .flatMap((userContent) => userContent.procurementWishs)
      .flatMap((proc) => proc.items)
      .reduce((sum, item) => sum + item.finalCost, 0) + itemBuysSum
  // the total has to cover at least the single items
  const totalAmountTooLow =
    totalItems > 0 &&
    allUsersOverwritten === undefined &&
    costMode === "total" &&
    totalAmount < itemBuysSum
  const totalMismatch =
    Number.isNaN(expectedTotal) || Math.abs(billedTotal - expectedTotal) > BILLING_TOLERANCE

  const closeGroupOrderRequest = api.groupOrders.close.useMutation()

  const closeGroupOrder = async () => {
    if (totalMismatch) {
      return
    }
    if (!destination) {
      setDestinationError(true)
      return
    } else {
      setDestinationError(false)
    }
    const splitSubmit: SplitSubmit = split.map((userContent) => ({
      user: userContent.user,
      procurementWishs: userContent.procurementWishs.map((proc) => ({
        id: proc.id,
        items: proc.items.map((item) => ({
          id: item.item.id,
          price: item.finalCost,
        })),
      })),
    }))

    try {
      await closeGroupOrderRequest.mutateAsync({
        groupId: group.id,
        destination,
        split: splitSubmit ?? {},
        expectedTotal,
        itemBuyPrices: pendingItemBuys.flatMap((order) => {
          const price = itemBuyPrices[order.id]
          return price === undefined ? [] : [{ id: order.id, price }]
        }),
      })
      toast.success("Gruppen-Kauf abgerechnet")
    } catch {
      // already reported (see utils/api.ts)
    }
    await trpcUtils.user.invalidate()
    await trpcUtils.groupOrders.invalidate()
  }

  return (
    <div className="flex flex-col gap-5">
      {totalItems > 0 && (
        <section className="rounded-box border-base-content/10 bg-base-200 border p-4">
          <h3 className="text-sm font-semibold">Was hat der Einkauf gekostet?</h3>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div
              className="rounded-field bg-base-300 flex p-1 sm:w-96"
              role="group"
              aria-label="Der Betrag enthält"
            >
              <button
                type="button"
                aria-pressed={costMode === "total"}
                className={switchOptionClasses(costMode === "total")}
                onClick={() => setCostMode("total")}
              >
                Gesamter Einkauf
              </button>
              <button
                type="button"
                aria-pressed={costMode === "group"}
                className={switchOptionClasses(costMode === "group")}
                onClick={() => setCostMode("group")}
              >
                Nur Gruppen-Artikel
              </button>
            </div>
            <label
              className={`input w-full sm:w-36 ${Number.isNaN(totalAmount) || totalAmountTooLow ? "input-error" : ""} ${allUsersOverwritten !== undefined ? "input-warning!" : ""}`}
            >
              <DecimalInput
                min={0}
                onChange={setTotalAmount}
                value={
                  allUsersOverwritten === undefined
                    ? totalAmount || undefined // show the 0 only as placeholder
                    : +(allUsersOverwritten + (costMode === "total" ? itemBuysSum : 0)).toFixed(2)
                }
                placeholder="0"
                className="grow text-right font-semibold"
                aria-label="Kosten"
                disabled={allUsersOverwritten !== undefined}
              />
              <span>€</span>
            </label>
          </div>
          {allUsersOverwritten !== undefined && (
            <p className="text-warning mt-2 text-sm">
              Summe der angepassten Kosten, da sie den eingegebenen Betrag übersteigen.
            </p>
          )}
          {costMode === "total" && itemBuysSum > 0 && allUsersOverwritten === undefined && (
            <p className="mt-2 text-sm">
              Davon {formatEuro(itemBuysSum)} für Einzel-Artikel, bleiben {formatEuro(groupAmount)}{" "}
              für Gruppen-Artikel.
            </p>
          )}
          {totalAmountTooLow ? (
            <p role="alert" className="text-error mt-2 text-sm">
              Der Betrag muss mindestens die Einzel-Artikel ({formatEuro(itemBuysSum)}) abdecken.
            </p>
          ) : (
            totalMismatch && (
              <p role="alert" className="text-error mt-2 text-sm">
                Die angepassten Kosten ergeben zusammen nicht die Gesamtkosten.
              </p>
            )
          )}
        </section>
      )}

      <GroupOrderEntries
        title="Gruppen-Artikel"
        entries={split.flatMap((userContent) =>
          userContent.procurementWishs.flatMap((proc) =>
            proc.items.map((item, index) => ({
              id: `${proc.id}-${item.item.id}-${index}`,
              userName: userItemList[userContent.user]?.username,
              items: item.item.name,
              aside: (
                <CostInput
                  label={`Kosten für ${item.item.name} von ${userItemList[userContent.user]?.username}`}
                  cost={item.finalCost}
                  fees={calculateAdditionalPricing(item.finalCost ?? 0, item.item.categories)}
                  value={item.overwritenCost || undefined}
                  onChange={(cost) => overwriteUserExpence(cost, `${proc.id}-${item.item.id}`)}
                />
              ),
            })),
          ),
        )}
      />

      <GroupOrderEntries
        title="Einzel-Artikel"
        entries={pendingItemBuys.map((order) => {
          const price = itemBuyPrices[order.id] ?? order.amountWithoutFees ?? 0
          const items = order.items.map((mapping) => mapping.item.name).join(", ")
          return {
            id: order.id,
            userName: order.user.name ?? unknownUserName,
            items,
            aside: (
              <CostInput
                label={`Kosten für ${items} von ${order.user.name ?? unknownUserName}`}
                cost={price}
                fees={calculateAdditionalPricing(price, categoryFeesAsMarkups(order.categoryFees))}
                value={itemBuyPrices[order.id]}
                onChange={(cost) =>
                  setItemBuyPrices((previous) => ({
                    ...previous,
                    [order.id]: Number.isNaN(cost) ? undefined : cost,
                  }))
                }
              />
            ),
          }
        })}
      />

      <div className="border-base-content/10 flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Field
            label="Wer hat bezahlt? (bekommt die Gutschrift)"
            error={destinationError ? "Wähle eine Person aus." : undefined}
          >
            <select
              className={`select w-full sm:max-w-xs ${destinationError ? "select-error" : ""}`}
              value={destination}
              onChange={(e) => setSelectedDestination(e.target.value)}
            >
              {allUserRequest.data?.map((user) => (
                <option value={user.id} key={user.id}>
                  {user.name ?? unknownUserName}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={totalMismatch || closeGroupOrderRequest.isPending}
          onClick={() => setCloseGroupOrderModalOpen(true)}
        >
          <Coins className="h-4 w-4" />
          {formatEuro(Number.isNaN(billedTotal) ? 0 : billedTotal)} abrechnen
        </button>
      </div>

      <ConfirmationModal
        open={closeGroupOrderModalOpen}
        proceed={closeGroupOrder}
        close={() => setCloseGroupOrderModalOpen(false)}
        title="Gruppen-Kauf abrechnen?"
        proceedText="Abrechnen"
      >
        <p>
          {formatEuro(billedTotal)} (zzgl. Aufpreise) werden von den Teilnehmenden abgebucht und{" "}
          {allUserRequest.data?.find((user) => user.id === destination)?.name ?? unknownUserName}{" "}
          gutgeschrieben. Die Kosten können danach nicht mehr geändert werden.
        </p>
      </ConfirmationModal>
    </div>
  )
}

const CostInput = (props: {
  label: string
  cost: number
  fees: number
  /** undefined: the cost is calculated */
  value: number | undefined
  onChange: (cost: number) => void
}) => (
  <div className="ml-auto flex items-center gap-3">
    {props.fees > 0 && (
      <span className="text-base-content/80 text-right text-xs">
        + {formatEuro(props.fees)}
        <br />
        Aufpreis
      </span>
    )}
    <label className="input input-sm w-28">
      <DecimalInput
        min={0}
        value={props.value}
        placeholder={props.cost.toFixed(2).replace(".", ",")}
        onChange={props.onChange}
        className="placeholder:text-base-content/80 min-w-0 grow text-right"
        aria-label={props.label}
      />
      <span>€</span>
    </label>
  </div>
)

export default GroupOrderSplit
