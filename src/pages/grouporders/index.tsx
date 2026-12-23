import { unknownUserName } from "~/helper/generalFunctions"
import { type NextPage } from "next"
import { useSession } from "next-auth/react"
import { Lock, Plus, ShoppingCart, UtensilsCrossed } from "lucide-react"
import { useState } from "react"
import GroupOrderDetailView from "~/components/FormElements/GroupOrderDetailView"
import BuyItemCard from "~/components/General/BuyItemCard"
import { ConfirmationModal } from "~/components/General/ConfirmationModal"
import EmptyState from "~/components/General/EmptyState"
import { toast } from "~/components/General/Toast"
import Modal from "~/components/Layout/Modal"
import PageHeader from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import {
  GroupOrderCard,
  GroupOrderEntries,
  groupOrderTabs,
} from "~/components/PageComponents/GroupOrderCard"
import { undoAll } from "~/helper/undo"
import { type Tid } from "~/helper/zodTypes"
import { api } from "~/utils/api"

const GroupOrders: NextPage = () => {
  const trpcUtils = api.useUtils()

  const groupOrderRequest = api.groupOrders.getRelevant.useQuery()
  const groupOrdersInProgress = api.groupOrders.getInProgress.useQuery()
  const groupOrderItems = api.item.getGroupBuyItems.useQuery()
  const groupOrderProcurementItems = api.item.getGroupBuyProcurementItems.useQuery()
  const buyItemRequest = api.groupOrders.buyGroupOrderItem.useMutation()
  const procureItemRequest = api.groupOrders.procureGroupOrderItem.useMutation()
  const undoProcureGroupOrderItemRequest = api.groupOrders.undoProcureGroupOrderItem.useMutation()
  const undoBuyGroupOrderItemRequest = api.groupOrders.undoBuyGroupOrderItem.useMutation()
  const stopOrderRequest = api.groupOrders.stopOrders.useMutation()
  const setShopperRequest = api.groupOrders.setShopper.useMutation()
  const setFilterCategoryRequest = api.groupOrders.setFilterCategory.useMutation()
  const sessionUser = useSession().data?.user

  const [openBuyModal, setOpenBuyModal] = useState(false)
  const [selectedGroupOrder, setSetselectedGroupOrder] = useState<string>()

  const [closeOrderId, setCloseOrderId] = useState<Tid>()
  const [pendingFilterCategories, setPendingFilterCategories] = useState<
    Partial<Record<Tid, Tid | null>>
  >({})
  const groupOrders = groupOrderRequest.data?.map((groupOrder) => ({
    ...groupOrder,
    filterCategoryId:
      pendingFilterCategories[groupOrder.id] !== undefined
        ? pendingFilterCategories[groupOrder.id]
        : groupOrder.filterCategoryId,
  }))

  // categories of all items that can be ordered - to filter the items of a group order
  const categories = [...(groupOrderProcurementItems.data ?? []), ...(groupOrderItems.data ?? [])]
    .flatMap((item) => item.categories)
    .filter((cat, index, all) => all.findIndex((other) => other.id === cat.id) === index)
    .sort((a, b) => a.name.localeCompare(b.name))
  const filterCategoryId = groupOrders?.find(
    (groupOrder) => groupOrder.id === selectedGroupOrder,
  )?.filterCategoryId
  const matchesFilter = (item: { categories: { id: Tid }[] }) =>
    !filterCategoryId || item.categories.some((cat) => cat.id === filterCategoryId)

  const refresh = () =>
    Promise.all([trpcUtils.groupOrders.invalidate(), trpcUtils.user.invalidate()])

  /** failed requests are already reported (see utils/api.ts) */
  const runAndRefresh = async (request: Promise<unknown>, message?: string) => {
    try {
      await request
      if (message) toast.success(message)
    } catch {}
    await refresh()
  }

  const closeOrderAction = async () => {
    if (closeOrderId) {
      await runAndRefresh(
        stopOrderRequest.mutateAsync({ groupId: closeOrderId }),
        "Bestellungen gestoppt",
      )
    }
  }

  const joinGroupOrder = (groupOrderID: string) => {
    setSetselectedGroupOrder(groupOrderID)
    setOpenBuyModal(true)
  }
  const setFilterCategory = async (groupId: Tid, categoryId: Tid | null) => {
    // Controlled selects need the new value before the asynchronous save finishes.
    setPendingFilterCategories((pending) => ({ ...pending, [groupId]: categoryId }))
    try {
      const savedGroupOrder = await setFilterCategoryRequest.mutateAsync({ groupId, categoryId })
      trpcUtils.groupOrders.getRelevant.setData(undefined, (groups) =>
        groups?.map((group) =>
          group.id === groupId
            ? { ...group, filterCategoryId: savedGroupOrder.filterCategoryId }
            : group,
        ),
      )
      await trpcUtils.groupOrders.invalidate()
    } catch {
      // already reported (see utils/api.ts)
    } finally {
      setPendingFilterCategories((pending) => {
        const remaining = { ...pending }
        delete remaining[groupId]
        return remaining
      })
    }
  }
  const addToGroupOrder = async (
    item: { id: Tid; name: string },
    type: "procurement" | "order",
    quantity: number,
  ) => {
    const groupId = selectedGroupOrder!
    const { groupOrders: client } = trpcUtils.client
    let undo: () => Promise<unknown>
    if (type === "order") {
      const ids = await buyItemRequest.mutateAsync({ groupId, item: item.id, quantity })
      undo = () =>
        undoAll(ids, (transactionId) => client.undoBuyGroupOrderItem.mutate({ transactionId }))
    } else {
      const wishes = await procureItemRequest.mutateAsync({ groupId, items: [item.id], quantity })
      undo = () =>
        undoAll(wishes, ({ id }) =>
          client.undoProcureGroupOrderItem.mutate({ procurementWishId: id }),
        )
    }
    setOpenBuyModal(false)
    toast.success(`${quantity > 1 ? `${quantity}x ` : ""}${item.name} bestellt`, {
      undo: async () => {
        try {
          await undo()
        } finally {
          await refresh()
        }
      },
    })
    await refresh()
  }

  const isLoading = groupOrderRequest.isLoading || groupOrdersInProgress.isLoading
  const isEmpty = groupOrderRequest.data?.length === 0 && groupOrdersInProgress.data?.length === 0

  const cancelButton = (label: string, onClick: () => void) => (
    <button
      type="button"
      className="btn btn-outline btn-sm border-base-content/25 ml-auto"
      onClick={onClick}
      aria-label={`${label} stornieren`}
    >
      Stornieren
    </button>
  )

  const procurementItems = groupOrderProcurementItems.data?.filter(matchesFilter)
  const singleItems = groupOrderItems.data?.filter(matchesFilter)

  return (
    <RegularPage width="medium">
      <PageHeader title="Gruppen-Kauf" tabs={groupOrderTabs} />

      {isLoading && <div className="skeleton h-72" role="status" aria-label="Wird geladen" />}

      {isEmpty && (
        <EmptyState icon={UtensilsCrossed} title="Gerade ist kein Gruppen-Kauf offen">
          Sobald einer angelegt wird, kannst du hier mitbestellen.
        </EmptyState>
      )}

      {groupOrders?.map((groupOrder) => {
        const isShopper = groupOrder.shopperId === sessionUser?.id
        const hasOrdered = [...groupOrder.orders, ...groupOrder.procurementWishes].some(
          (order) => order.userId === sessionUser?.id,
        )
        const isEmptyOrder =
          groupOrder.orders.length === 0 && groupOrder.procurementWishes.length === 0

        return (
          <GroupOrderCard
            key={groupOrder.id}
            name={groupOrder.name}
            date={groupOrder.ordersCloseAt}
            dateLabel="Bestellen bis"
            status={{ label: "Offen", className: "badge-success" }}
            shopper={
              groupOrder.shopper ? (groupOrder.shopper.name ?? unknownUserName) : "Noch niemand"
            }
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              {sessionUser?.is_admin || isShopper ? (
                <label className="select select-sm w-full sm:w-64">
                  <span className="label">Auswahl</span>
                  <select
                    value={groupOrder.filterCategoryId ?? ""}
                    disabled={pendingFilterCategories[groupOrder.id] !== undefined}
                    onChange={(e) => void setFilterCategory(groupOrder.id, e.target.value || null)}
                  >
                    <option value="">Alle Kategorien</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                groupOrder.filterCategoryId && (
                  <p className="text-sm">
                    Auswahl:{" "}
                    <span className="font-semibold text-white">
                      {categories.find((cat) => cat.id === groupOrder.filterCategoryId)?.name}
                    </span>
                  </p>
                )
              )}
              <button
                type="button"
                className="btn btn-outline btn-sm border-base-content/25"
                disabled={setShopperRequest.isPending}
                onClick={() =>
                  void runAndRefresh(
                    setShopperRequest.mutateAsync({
                      groupId: groupOrder.id,
                      goShopping: !isShopper,
                    }),
                  )
                }
              >
                <ShoppingCart className="h-4 w-4" />
                {isShopper
                  ? "Doch nicht einkaufen"
                  : groupOrder.shopperId
                    ? "Ich gehe stattdessen"
                    : "Ich gehe einkaufen"}
              </button>
            </div>

            <GroupOrderEntries
              title="Gruppen-Artikel"
              entries={groupOrder.procurementWishes.map((wish) => {
                const items = wish.items.map((item) => item.name).join(", ")
                return {
                  id: wish.id,
                  userName: wish.user.name ?? unknownUserName,
                  items,
                  aside:
                    wish.userId === sessionUser?.id &&
                    cancelButton(
                      items,
                      () =>
                        void runAndRefresh(
                          undoProcureGroupOrderItemRequest.mutateAsync({
                            procurementWishId: wish.id,
                          }),
                          `${items} storniert`,
                        ),
                    ),
                }
              })}
            />
            <GroupOrderEntries
              title="Einzel-Artikel"
              entries={groupOrder.orders.map((order) => {
                const items = order.items.map((item) => item.item.name).join(", ")
                return {
                  id: order.id,
                  userName: order.user.name ?? unknownUserName,
                  items,
                  aside:
                    order.userId === sessionUser?.id &&
                    order.type === 4 &&
                    cancelButton(
                      items,
                      () =>
                        void runAndRefresh(
                          undoBuyGroupOrderItemRequest.mutateAsync({ transactionId: order.id }),
                          `${items} storniert`,
                        ),
                    ),
                }
              })}
            />
            {isEmptyOrder && <p>Noch hat niemand bestellt. Mach den Anfang!</p>}

            <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => joinGroupOrder(groupOrder.id)}
              >
                <Plus className="h-4 w-4" />
                {hasOrdered ? "Mehr bestellen" : "Mitbestellen"}
              </button>
              {new Date() > groupOrder.ordersCloseAt && (
                <button
                  type="button"
                  className="btn btn-outline btn-warning"
                  onClick={() => setCloseOrderId(groupOrder.id)}
                >
                  <Lock className="h-4 w-4" />
                  Bestellungen stoppen
                </button>
              )}
            </div>
          </GroupOrderCard>
        )
      })}

      {groupOrdersInProgress.data?.map((group) => (
        <GroupOrderDetailView key={group.id} group={group} />
      ))}

      <Modal
        setOpen={setOpenBuyModal}
        open={openBuyModal}
        title="Was möchtest du bestellen?"
        className="sm:max-w-4xl!"
      >
        <div className="space-y-6">
          {!!procurementItems?.length && (
            <section>
              <h3 className="font-semibold text-white">Gruppen-Artikel</h3>
              <p className="mb-3 text-sm">Den Preis erfährst du nach dem Einkauf.</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {procurementItems.map((item) => (
                  <BuyItemCard
                    key={item.id}
                    item={item}
                    mode="order"
                    buyAction={(_id, quantity) => addToGroupOrder(item, "procurement", quantity)}
                  />
                ))}
              </div>
            </section>
          )}
          {!!singleItems?.length && (
            <section>
              <h3 className="font-semibold text-white">Einzel-Artikel</h3>
              <p className="mb-3 text-sm">Fester Preis, abgebucht wird erst bei der Abrechnung.</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {singleItems.map((item) => (
                  <BuyItemCard
                    key={item.id}
                    item={item}
                    mode="order"
                    buyAction={(_id, quantity) => addToGroupOrder(item, "order", quantity)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </Modal>

      <ConfirmationModal
        open={!!closeOrderId}
        proceed={closeOrderAction}
        close={() => setCloseOrderId(undefined)}
        title="Bestellungen stoppen?"
        proceedText="Stoppen"
        proceedButtonClass="btn-warning"
      >
        <p>
          Danach kann <strong className="text-white">niemand</strong> mehr mitbestellen. Mach das
          erst, wenn du jetzt einkaufst.
        </p>
      </ConfirmationModal>
    </RegularPage>
  )
}

export default GroupOrders
