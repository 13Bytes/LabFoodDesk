import { useState } from "react"
import { Package, ShoppingCart, Users, Tag, ArrowUp, ArrowDown } from "lucide-react"
import Modal from "~/components/Layout/Modal"
import AdminSectionCard from "~/components/Layout/AdminSectionCard"
import EditButton from "~/components/General/EditButton"
import { ConfirmationModal } from "~/components/General/ConfirmationModal"
import { deleteAll } from "~/helper/deleteAll"
import { formatEuro, toggleElementInArray } from "~/helper/generalFunctions"
import { type Tid } from "~/helper/zodTypes"
import { type StatCardProps } from "./StatsCard"
import { api } from "~/utils/api"
import ItemForm from "../Forms/ItemForm"

type SortKey = "name" | "price" | "deposit" | "account"

const InventoryOverview = () => {
  const allItemsRequest = api.item.getAll.useQuery()
  const deleteRequest = api.item.deleteItem.useMutation()
  const [openAddItemModal, setOpenAddItemModal] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const trpcUtils = api.useUtils()
  const [detailView, setDetailView] = useState<Tid>()
  const [checked, setChecked] = useState<Tid[]>([])
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>()

  const sortValue = (item: NonNullable<typeof allItemsRequest.data>[number], key: SortKey) =>
    key === "account" ? item.account.name : item[key]
  const sortedItems = sort
    ? [...(allItemsRequest.data ?? [])].sort((a, b) => {
        const [x, y] = [sortValue(a, sort.key), sortValue(b, sort.key)]
        const result = typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y)
        return sort.asc ? result : -result
      })
    : allItemsRequest.data
  const sortHeader = (key: SortKey, label: string, className = "") => (
    <th
      className={className}
      aria-sort={sort?.key === key ? (sort.asc ? "ascending" : "descending") : undefined}
    >
      <button
        type="button"
        className="cursor-pointer whitespace-nowrap"
        onClick={() => setSort({ key, asc: sort?.key === key ? !sort.asc : true })}
      >
        {label}
        {sort?.key === key &&
          (sort.asc ? (
            <ArrowUp className="ml-1 inline h-3 w-3" />
          ) : (
            <ArrowDown className="ml-1 inline h-3 w-3" />
          ))}
      </button>
    </th>
  )

  const deleteSelected = async () => {
    const failed = await deleteAll(checked, (id) => deleteRequest.mutateAsync({ id }))
    setChecked(failed)
    await trpcUtils.item.invalidate()
  }

  // Calculate statistics
  const itemCount = allItemsRequest.data?.length ?? 0
  const groupOrderItems = allItemsRequest.data?.filter((item) => item.for_grouporders).length ?? 0
  const regularItems = itemCount - groupOrderItems
  const averagePrice =
    itemCount > 0
      ? (allItemsRequest.data?.reduce((sum, item) => sum + item.price, 0) ?? 0) / itemCount
      : 0

  const statistics: StatCardProps[] = [
    {
      icon: Package,
      title: "Produkte gesamt",
      value: itemCount,
      description: "Im Inventar",
      colorClass: "primary",
    },
    {
      icon: ShoppingCart,
      title: "Regulär",
      value: regularItems,
      description: "Einzelkauf",
      colorClass: "secondary",
    },
    {
      icon: Users,
      title: "Gruppen",
      value: groupOrderItems,
      description: "Für Gruppen-Käufe",
      colorClass: "accent",
    },
    {
      icon: Tag,
      title: "Ø Preis",
      value: formatEuro(averagePrice),
      description: "Durchschnittspreis",
      colorClass: "info",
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
      {sortHeader("name", "Name")}
      {sortHeader("price", "Preis", "text-right")}
      {sortHeader("deposit", "Pfand", "hidden text-right sm:table-cell")}
      {sortHeader("account", "Konto", "hidden md:table-cell")}
      <th className="hidden lg:table-cell">Kategorien</th>
      <th aria-label="Aktionen" />
    </tr>
  )

  return (
    <>
      <AdminSectionCard
        icon={Package}
        title="Produkte"
        actionButton={{ label: "Neues Produkt", onClick: () => setOpenAddItemModal(true) }}
        statistics={statistics}
        bulkActions={{ selectedCount: checked.length, onDelete: () => setShowDeleteConfirm(true) }}
        isLoading={allItemsRequest.isLoading}
        isEmpty={itemCount === 0}
        emptyStateText="Keine Produkte vorhanden"
        emptyStateSubtext="Erstelle dein erstes Produkt mit dem Button oben"
      >
        {itemCount > 0 && (
          <div className="rounded-field border-base-content/10 overflow-x-auto border">
            <table className="max-sm:table-sm table">
              <thead className="bg-base-200">{legendRow}</thead>
              <tbody>
                {sortedItems?.map((item) => (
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
                          <p className="text-base-content/80 mt-0.5 text-xs lg:hidden">
                            {item.categories.map((cat) => cat.name).join(", ")}
                            <span className="md:hidden"> ({item.account.name})</span>
                          </p>
                          {item.deposit > 0 && (
                            <p className="text-base-content/80 text-xs sm:hidden">
                              + {formatEuro(item.deposit)} Pfand
                            </p>
                          )}
                          {item.for_grouporders && (
                            <span className="badge badge-soft badge-accent badge-sm mt-1">
                              <Users className="mr-1 h-3 w-3" />
                              Gruppen-Kauf
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="text-right">
                      <span className="font-semibold whitespace-nowrap text-white tabular-nums">
                        {formatEuro(item.price)}
                      </span>
                    </td>
                    <td className="hidden text-right whitespace-nowrap sm:table-cell">
                      {item.deposit > 0 ? (
                        <span>{formatEuro(item.deposit)}</span>
                      ) : (
                        <span className="text-base-content/80">–</span>
                      )}
                    </td>
                    <td className="hidden md:table-cell">
                      <span className="badge badge-outline">{item.account.name}</span>
                    </td>
                    <td className="hidden lg:table-cell">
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
        <ItemForm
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
          Möchtest du wirklich {checked.length} {checked.length === 1 ? "Produkt" : "Produkte"}{" "}
          löschen?
        </p>
        <p className="text-warning mt-2 text-sm">
          Diese Aktion kann nicht rückgängig gemacht werden.
        </p>
      </ConfirmationModal>
    </>
  )
}

export default InventoryOverview
