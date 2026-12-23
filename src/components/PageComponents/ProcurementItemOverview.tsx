import { useState } from "react"
import { ShoppingBag, Layers } from "lucide-react"
import Modal from "~/components/Layout/Modal"
import AdminSectionCard from "~/components/Layout/AdminSectionCard"
import EditButton from "~/components/General/EditButton"
import { ConfirmationModal } from "~/components/General/ConfirmationModal"
import { deleteAll } from "~/helper/deleteAll"
import { toggleElementInArray } from "~/helper/generalFunctions"
import { type Tid } from "~/helper/zodTypes"
import { type StatCardProps } from "./StatsCard"
import { api } from "~/utils/api"
import ProcurementItemForm from "../Forms/ProcurementItemForm"

const ProcurementItemOverview = () => {
  const allItemsRequest = api.item.getAllProcurementItems.useQuery()
  const deleteRequest = api.item.deleteProcuremenntItem.useMutation()
  const [openAddItemModal, setOpenAddItemModal] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const trpcUtils = api.useUtils()
  const [detailView, setDetailView] = useState<Tid>()
  const [checked, setChecked] = useState<Tid[]>([])

  const deleteSelected = async () => {
    const failed = await deleteAll(checked, (id) => deleteRequest.mutateAsync({ id }))
    setChecked(failed)
    await trpcUtils.item.invalidate()
  }

  // Calculate statistics
  const itemCount = allItemsRequest.data?.length ?? 0
  const categorizedItems =
    allItemsRequest.data?.filter((item) => item.categories.length > 0).length ?? 0
  const uniqueCategories = new Set(
    allItemsRequest.data?.flatMap((item) => item.categories.map((cat) => cat.id)) ?? [],
  ).size

  const statistics: StatCardProps[] = [
    {
      icon: ShoppingBag,
      title: "Artikel gesamt",
      value: itemCount,
      description: "Zum Vorbestellen",
      colorClass: "primary",
    },
    {
      icon: Layers,
      title: "Kategorisiert",
      value: categorizedItems,
      description: "Mit Kategorien",
      colorClass: "secondary",
    },
    {
      icon: Layers,
      title: "Kategorien",
      value: uniqueCategories,
      description: "Verschiedene Kategorien",
      colorClass: "accent",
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
            checked={checked.length > 0 && checked.length === itemCount}
            onChange={() => {
              if (checked.length === itemCount) {
                setChecked([])
              } else {
                setChecked(allItemsRequest.data?.map((item) => item.id) ?? [])
              }
            }}
          />
        </label>
      </th>
      <th>Name</th>
      <th className="hidden md:table-cell">Kategorien</th>
      <th aria-label="Aktionen" />
    </tr>
  )

  return (
    <>
      <AdminSectionCard
        icon={ShoppingBag}
        title="Gruppen-Artikel"
        actionButton={{ label: "Neuer Artikel", onClick: () => setOpenAddItemModal(true) }}
        statistics={statistics}
        bulkActions={{ selectedCount: checked.length, onDelete: () => setShowDeleteConfirm(true) }}
        isLoading={allItemsRequest.isLoading}
        isEmpty={itemCount === 0}
        emptyStateText="Keine Gruppen-Artikel vorhanden"
        emptyStateSubtext="Erstelle deinen ersten Gruppen-Artikel mit dem Button oben"
      >
        {itemCount > 0 && (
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
                          <p className="text-base-content/80 mt-0.5 text-xs md:hidden">
                            {item.categories.map((cat) => cat.name).join(", ") ||
                              "Keine Kategorien"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden md:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {item.categories.length > 0 ? (
                          item.categories.map((cat) => (
                            <span key={cat.id} className="badge badge-soft badge-sm">
                              {cat.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-base-content/80 text-sm">Keine Kategorien</span>
                        )}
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
        )}
      </AdminSectionCard>

      <Modal
        open={openAddItemModal}
        setOpen={setOpenAddItemModal}
        closeFunctionCall={() => setDetailView(undefined)}
      >
        <ProcurementItemForm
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
        <p>Möchtest du wirklich {checked.length} Gruppen-Artikel löschen?</p>
        <p className="text-warning mt-2 text-sm">
          Diese Aktion kann nicht rückgängig gemacht werden.
        </p>
      </ConfirmationModal>
    </>
  )
}

export default ProcurementItemOverview
