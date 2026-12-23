import { useState } from "react"
import { Archive, Percent, Euro } from "lucide-react"
import Modal from "~/components/Layout/Modal"
import AdminSectionCard from "~/components/Layout/AdminSectionCard"
import EditButton from "~/components/General/EditButton"
import { ConfirmationModal } from "~/components/General/ConfirmationModal"
import { deleteAll } from "~/helper/deleteAll"
import { formatEuro, toggleElementInArray } from "~/helper/generalFunctions"
import { type Tid } from "~/helper/zodTypes"
import { api } from "~/utils/api"
import CategoryForm from "../Forms/CategoryForm"

const CategoryOverview = () => {
  const allItemsRequest = api.category.getAll.useQuery()
  const deleteRequest = api.category.delete.useMutation()
  const [openAddItemModal, setOpenAddItemModal] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const trpcUtils = api.useUtils()
  const [detailView, setDetailView] = useState<Tid>()
  const [checked, setChecked] = useState<Tid[]>([])

  const deleteSelected = async () => {
    const failed = await deleteAll(checked, (id) => deleteRequest.mutateAsync({ id }))
    setChecked(failed)
    await trpcUtils.category.invalidate()
  }

  // Calculate statistics
  const categoryCount = allItemsRequest.data?.length ?? 0
  const categoriesWithMarkup =
    allItemsRequest.data?.filter(
      (cat) => (cat.markupPercentage ?? 0) > 0 || (cat.markupFixed ?? 0) > 0,
    ).length ?? 0

  const legendRow = (
    <tr>
      <th className="w-12">
        <label>
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            aria-label="Alle auswählen"
            checked={checked.length > 0 && checked.length === categoryCount}
            onChange={() => {
              if (checked.length === categoryCount) {
                setChecked([])
              } else {
                setChecked(allItemsRequest.data?.map((item) => item.id) ?? [])
              }
            }}
          />
        </label>
      </th>
      <th>Name</th>
      <th className="hidden text-center lg:table-cell">
        <div className="flex items-center justify-center gap-1">
          <Percent className="h-4 w-4" />
          Aufpreis
        </div>
      </th>
      <th className="hidden text-center lg:table-cell">
        <div className="flex items-center justify-center gap-1">
          <Euro className="h-4 w-4" />
          Aufpreis
        </div>
      </th>
      <th aria-label="Aktionen" />
    </tr>
  )

  return (
    <>
      <AdminSectionCard
        icon={Archive}
        title="Alle Kategorien"
        actionButton={{ label: "Neue Kategorie", onClick: () => setOpenAddItemModal(true) }}
        statistics={[
          {
            icon: Archive,
            title: "Kategorien gesamt",
            value: categoryCount,
            description: "Verfügbare Kategorien",
            colorClass: "primary",
          },
          {
            icon: Percent,
            title: "Mit Aufpreis",
            value: categoriesWithMarkup,
            description: "Kategorien haben Aufschläge",
            colorClass: "secondary",
          },
        ]}
        bulkActions={{ selectedCount: checked.length, onDelete: () => setShowDeleteConfirm(true) }}
        isLoading={allItemsRequest.isLoading}
        isEmpty={categoryCount === 0}
        emptyStateText="Keine Kategorien vorhanden"
        emptyStateSubtext="Erstelle deine erste Kategorie mit dem Button oben"
      >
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
                        {((item.markupPercentage ?? 0) > 0 || (item.markupFixed ?? 0) > 0) && (
                          <div className="text-sm lg:hidden">
                            Aufpreis{" "}
                            {[
                              (item.markupPercentage ?? 0) > 0 && `${item.markupPercentage} %`,
                              (item.markupFixed ?? 0) > 0 && formatEuro(item.markupFixed ?? 0),
                            ]
                              .filter(Boolean)
                              .join(" + ")}
                          </div>
                        )}
                        {item.markupDescription && (
                          <div className="text-base-content/80 text-xs">
                            {item.markupDescription}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="hidden text-center lg:table-cell">
                    {item.markupPercentage && item.markupPercentage > 0 ? (
                      <span className="font-semibold">{item.markupPercentage}%</span>
                    ) : (
                      <span className="text-base-content/80">-</span>
                    )}
                  </td>
                  <td className="hidden text-center lg:table-cell">
                    {item.markupFixed && item.markupFixed > 0 ? (
                      <span className="font-semibold">{formatEuro(item.markupFixed)}</span>
                    ) : (
                      <span className="text-base-content/80">-</span>
                    )}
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
      </AdminSectionCard>

      {/* Modals */}
      <Modal
        open={openAddItemModal}
        setOpen={setOpenAddItemModal}
        closeFunctionCall={() => setDetailView(undefined)}
      >
        <CategoryForm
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
          Möchtest du wirklich {checked.length} {checked.length === 1 ? "Kategorie" : "Kategorien"}{" "}
          löschen?
        </p>
        <p className="text-warning mt-2 text-sm">
          Diese Aktion kann nicht rückgängig gemacht werden.
        </p>
      </ConfirmationModal>
    </>
  )
}

export default CategoryOverview
