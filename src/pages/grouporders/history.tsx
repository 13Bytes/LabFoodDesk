import { History } from "lucide-react"
import { type NextPage } from "next"
import { useSession } from "next-auth/react"
import { useRouter } from "next/router"
import { useState } from "react"
import { ConfirmationModal } from "~/components/General/ConfirmationModal"
import EmptyState from "~/components/General/EmptyState"
import { toast } from "~/components/General/Toast"
import PageHeader from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import {
  GroupOrderCard,
  GroupOrderEntries,
  groupOrderTabs,
} from "~/components/PageComponents/GroupOrderCard"
import { canRevertGroupOrder, formatEuro, unknownUserName } from "~/helper/generalFunctions"
import { type Tid } from "~/helper/zodTypes"
import { api } from "~/utils/api"

const GroupOrdersHistory: NextPage = () => {
  const trpcUtils = api.useUtils()
  const revertRequest = api.groupOrders.revertClosed.useMutation()
  const { data: groupOrders, isLoading } = api.groupOrders.getLatelyClosed.useQuery()
  const router = useRouter()
  const sessionData = useSession().data
  const [revertId, setRevertId] = useState<Tid>()

  const revert = async () => {
    if (!revertId) return
    try {
      await revertRequest.mutateAsync({ groupId: revertId })
    } catch {
      return // already reported (see utils/api.ts)
    }
    toast.success("Abrechnung annulliert")
    await Promise.all([trpcUtils.groupOrders.invalidate(), trpcUtils.user.invalidate()])
    await router.push("/grouporders")
  }

  const price = (amount: number) => (
    <span className="ml-auto font-semibold text-white tabular-nums">{formatEuro(amount)}</span>
  )

  return (
    <RegularPage width="medium">
      <PageHeader title="Gruppen-Kauf" tabs={groupOrderTabs} />

      {isLoading && <div className="skeleton h-72" role="status" aria-label="Wird geladen" />}

      {groupOrders?.length === 0 && (
        <EmptyState icon={History} title="Noch nichts abgerechnet">
          Hier erscheinen die zuletzt abgerechneten Gruppen-Käufe.
        </EmptyState>
      )}

      {groupOrders?.map((group) => {
        const buys = group.orders.filter((transaction) => transaction.type < 3)
        return (
          <GroupOrderCard
            key={group.id}
            name={group.name}
            date={group.ordersCloseAt}
            dateLabel="Bestellt bis"
            status={{ label: "Abgerechnet", className: "badge-info" }}
            shopper={group.shopper ? (group.shopper.name ?? unknownUserName) : "Unbekannt"}
          >
            <GroupOrderEntries
              title="Gruppen-Artikel"
              entries={buys
                .filter((transaction) => transaction.procurementItems.length > 0)
                .map((transaction) => ({
                  id: transaction.id,
                  userName: transaction.user.name ?? unknownUserName,
                  items: transaction.procurementItems.map((item) => item.item.name).join(", "),
                  aside: price(transaction.totalAmount),
                }))}
            />
            <GroupOrderEntries
              title="Einzel-Artikel"
              entries={buys
                .filter((transaction) => transaction.items.length > 0)
                .map((transaction) => ({
                  id: transaction.id,
                  userName: transaction.user.name ?? unknownUserName,
                  items: transaction.items.map((item) => item.item.name).join(", "),
                  aside: price(transaction.totalAmount),
                }))}
            />
            <footer className="border-base-content/10 flex flex-col gap-4 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm">
                <p>
                  Abgerechnet von{" "}
                  <span className="font-semibold text-white">
                    {group.closedBy?.name ?? unknownUserName}
                  </span>
                  , Gutschrift an{" "}
                  <span className="font-semibold text-white">
                    {group.orders.find((order) => order.type === 3)?.moneyDestination?.name ??
                      "LabEats"}
                  </span>
                </p>
                {!!group.revertedBy && (
                  <p className="text-error mt-1">
                    Eine frühere Abrechnung wurde von {group.revertedBy.name ?? unknownUserName}{" "}
                    annulliert.
                  </p>
                )}
              </div>
              {canRevertGroupOrder(
                sessionData?.user,
                group.closedById,
                group.orders.find((order) => order.type === 3 && !order.canceled)?.createdAt,
              ) && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm border-base-content/25 shrink-0"
                  onClick={() => setRevertId(group.id)}
                >
                  Abrechnung annullieren
                </button>
              )}
            </footer>
          </GroupOrderCard>
        )
      })}

      <ConfirmationModal
        open={!!revertId}
        proceed={revert}
        close={() => setRevertId(undefined)}
        title="Abrechnung annullieren?"
        proceedText="Annullieren"
        proceedButtonClass="btn-error"
      >
        <p>
          Alle Teilnehmenden bekommen ihr Geld zurück. Danach muss der ganze Gruppen-Kauf neu
          abgerechnet werden.
        </p>
      </ConfirmationModal>
    </RegularPage>
  )
}

export default GroupOrdersHistory
