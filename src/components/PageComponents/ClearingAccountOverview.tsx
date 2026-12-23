import { Wallet, TrendingUp, TrendingDown } from "lucide-react"
import { useState } from "react"
import Modal from "~/components/Layout/Modal"
import AdminSectionCard from "~/components/Layout/AdminSectionCard"
import EditButton from "~/components/General/EditButton"
import { ConfirmationModal } from "~/components/General/ConfirmationModal"
import { deleteAll } from "~/helper/deleteAll"
import { formatEuro, toggleElementInArray } from "~/helper/generalFunctions"
import { type Tid } from "~/helper/zodTypes"
import { type StatCardProps } from "./StatsCard"
import { api } from "~/utils/api"
import ClearingAccountForm from "../Forms/ClearingAccountForm"

const ClearingAccountOverview = () => {
  const allItemsRequest = api.clearingAccount.getAll.useQuery()
  const deleteRequest = api.clearingAccount.delete.useMutation()
  const [openAddItemModal, setOpenAddItemModal] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const trpcUtils = api.useUtils()
  const [detailView, setDetailView] = useState<Tid>()
  const [checked, setChecked] = useState<Tid[]>([])

  const deleteSelected = async () => {
    const failed = await deleteAll(checked, (id) => deleteRequest.mutateAsync({ id }))
    setChecked(failed)
    await trpcUtils.clearingAccount.invalidate()
  }

  // Calculate statistics
  const accountCount = allItemsRequest.data?.length ?? 0
  const totalBalance = allItemsRequest.data?.reduce((sum, account) => sum + account.balance, 0) ?? 0
  const positiveBalance =
    allItemsRequest.data?.reduce(
      (sum, account) => sum + (account.balance > 0 ? account.balance : 0),
      0,
    ) ?? 0
  const negativeBalance =
    allItemsRequest.data?.reduce(
      (sum, account) => sum + (account.balance < 0 ? account.balance : 0),
      0,
    ) ?? 0

  const statistics: StatCardProps[] = [
    {
      icon: Wallet,
      title: "Konten gesamt",
      value: accountCount,
      description: "Verrechnungskonten",
      colorClass: "primary",
    },
    {
      icon: TrendingUp,
      title: "Guthaben",
      value: formatEuro(positiveBalance),
      description: "Positive Kontostände",
      colorClass: "success",
    },
    {
      icon: TrendingDown,
      title: "Schulden",
      value: formatEuro(Math.abs(negativeBalance)),
      description: "Negative Kontostände",
      colorClass: "error",
    },
  ]

  const legendRow = (
    <tr>
      <th className="w-12">
        <label>
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            aria-label="Alle auswählen"
            checked={checked.length > 0 && checked.length === accountCount}
            onChange={() => {
              if (checked.length === accountCount) {
                setChecked([])
              } else {
                setChecked(allItemsRequest.data?.map((item) => item.id) ?? [])
              }
            }}
          />
        </label>
      </th>
      <th>Name</th>
      <th className="text-right">Kontostand</th>
      <th aria-label="Aktionen" />
    </tr>
  )

  return (
    <>
      <AdminSectionCard
        icon={Wallet}
        title="Kontostände"
        actionButton={{ label: "Neues Konto", onClick: () => setOpenAddItemModal(true) }}
        statistics={statistics}
        bulkActions={{ selectedCount: checked.length, onDelete: () => setShowDeleteConfirm(true) }}
        isLoading={allItemsRequest.isLoading}
        isEmpty={accountCount === 0}
        emptyStateText="Keine Verrechnungskonten vorhanden"
        emptyStateSubtext="Erstelle dein erstes Verrechnungskonto mit dem Button oben"
      >
        {accountCount > 0 && (
          <>
            <div className="rounded-field border-base-content/10 overflow-x-auto border">
              <table className="max-sm:table-sm table">
                <thead className="bg-base-200">{legendRow}</thead>
                <tbody>
                  {allItemsRequest.data?.map((item) => (
                    <tr key={item.id}>
                      <th>
                        <label>
                          <input
                            type="checkbox"
                            className="checkbox checkbox-sm"
                            aria-label={`${item.name} auswählen`}
                            checked={checked.includes(item.id)}
                            onChange={() => setChecked((old) => toggleElementInArray(old, item.id))}
                          />
                        </label>
                      </th>
                      <td>
                        <div className="flex items-center space-x-3">
                          <div>
                            <div className="font-semibold text-white">{item.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="text-right">
                        <div
                          className={`text-lg font-bold ${
                            item.balance > 0
                              ? "text-success"
                              : item.balance < 0
                                ? "text-error"
                                : "text-base-content"
                          }`}
                        >
                          {item.balance > 0 && "+"}
                          {formatEuro(item.balance)}
                        </div>
                      </td>
                      <td className="text-right">
                        <EditButton
                          name={item.name}
                          onClick={() => {
                            setDetailView(item.id)
                            setOpenAddItemModal(true)
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Total Balance Summary */}
            <div className="mt-4 flex justify-end">
              <p>
                Saldo über alle Konten:{" "}
                <span className="text-lg font-bold text-white tabular-nums">
                  {formatEuro(totalBalance)}
                </span>
              </p>
            </div>
          </>
        )}
      </AdminSectionCard>

      <Modal
        open={openAddItemModal}
        setOpen={setOpenAddItemModal}
        closeFunctionCall={() => setDetailView(undefined)}
      >
        <ClearingAccountForm
          finishAction={() => {
            setOpenAddItemModal(false)
            setDetailView(undefined)
          }}
          id={detailView}
        />
      </Modal>

      <ConfirmationModal
        open={showDeleteConfirm}
        close={() => setShowDeleteConfirm(false)}
        proceed={deleteSelected}
        title="Wirklich löschen?"
        proceedText="Löschen"
        proceedButtonClass="btn-error"
      >
        <p>
          Möchtest du wirklich {checked.length}{" "}
          {checked.length === 1 ? "Verrechnungskonto" : "Verrechnungskonten"} löschen?
        </p>
        <p className="text-warning mt-2 text-sm">
          Diese Aktion kann nicht rückgängig gemacht werden.
        </p>
      </ConfirmationModal>
    </>
  )
}

export default ClearingAccountOverview
