import { unknownUserName } from "~/helper/generalFunctions"
import type { inferRouterOutputs } from "@trpc/server"
import { Coins, ListTodo, Undo2 } from "lucide-react"
import { useState } from "react"
import type { AppRouter } from "../../server/api/root"
import { GroupOrderCard, GroupOrderEntries } from "../PageComponents/GroupOrderCard"
import OrderSummaryModal from "../PageComponents/OrderSummaryModal"
import GroupOrderSplit from "./GroupOrderSplit"

type RouterOutput = inferRouterOutputs<AppRouter>

type Props = {
  group: RouterOutput["groupOrders"]["getInProgress"][number]
}
const GroupOrderDetailView = (props: Props) => {
  const { group } = props

  const [openOrderSummaryModal, setOpenOrderSummaryModal] = useState(false)
  const [showSplit, setShowSplit] = useState(false)
  const itemBuys = group.orders.filter((o) => !o.canceled && o.items.length > 0)

  return (
    <GroupOrderCard
      name={group.name}
      date={group.ordersCloseAt}
      dateLabel="Bestellt bis"
      status={{ label: "Abrechnung offen", className: "badge-warning" }}
      shopper={group.shopper ? (group.shopper.name ?? unknownUserName) : "Unbekannt"}
    >
      {!!group.closedBy && (
        <p className="rounded-field border-error/40 bg-error/10 border p-3 text-sm">
          Die Abrechnung von {group.closedBy.name ?? unknownUserName} wurde
          {group.revertedBy && ` von ${group.revertedBy.name ?? unknownUserName}`} annulliert.
        </p>
      )}

      {showSplit ? (
        <GroupOrderSplit group={group} />
      ) : (
        <>
          <GroupOrderEntries
            title="Gruppen-Artikel"
            entries={group.procurementWishes.map((wish) => ({
              id: wish.id,
              userName: wish.user?.name ?? unknownUserName,
              items: wish.items.map((item) => item.name).join(", "),
            }))}
          />
          <GroupOrderEntries
            title="Einzel-Artikel"
            entries={itemBuys.map((order) => ({
              id: order.id,
              userName: order.user?.name ?? unknownUserName,
              items: order.items.map((mapping) => mapping.item.name).join(", "),
            }))}
          />
        </>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        {showSplit ? (
          <button type="button" className="btn btn-ghost" onClick={() => setShowSplit(false)}>
            <Undo2 className="h-4 w-4" />
            Zurück zur Übersicht
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setShowSplit(true)}>
            <Coins className="h-4 w-4" />
            Kosten abrechnen
          </button>
        )}
        <button
          type="button"
          className="btn btn-outline border-base-content/25"
          onClick={() => setOpenOrderSummaryModal(true)}
        >
          <ListTodo className="h-4 w-4" />
          Einkaufsliste
        </button>
      </div>

      <OrderSummaryModal
        order={group}
        open={openOrderSummaryModal}
        setOpen={setOpenOrderSummaryModal}
      />
    </GroupOrderCard>
  )
}

export default GroupOrderDetailView
