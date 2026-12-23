import { unknownUserName } from "~/helper/generalFunctions"
import { Calendar, CheckCircle, Coins, Repeat, Users, XCircle } from "lucide-react"
import { useState } from "react"
import GrouporderForm from "~/components/Forms/GrouporderForm"
import GrouporderTemplateForm from "~/components/Forms/GrouporderTemplateForm"
import { Pagination } from "~/components/General/Pagination"
import EditButton from "~/components/General/EditButton"
import AdminSectionCard from "~/components/Layout/AdminSectionCard"
import Modal from "~/components/Layout/Modal"
import PageHeader from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import { weekdays } from "~/helper/globalTypes"
import { type Tid } from "~/helper/zodTypes"
import { api } from "~/utils/api"

const GroupOrdersPage = () => {
  const allOrderTemplateRequest = api.groupOrders.getAllTemplates.useQuery()
  const {
    data: groupOrders,
    fetchNextPage,
    hasNextPage,
    isLoading,
  } = api.groupOrders.getAll.useInfiniteQuery(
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
  const [page, setPage] = useState(0)
  const maxPage = hasNextPage ? Infinity : page

  const [addGrouporderModalOpen, setAddGrouporderModalOpen] = useState<Tid | boolean>(false)
  const [grouporderTemplateModalOpen, setGrouporderTemplateModalOpen] = useState<Tid | boolean>(
    false,
  )

  // Calculate statistics
  const templateCount = allOrderTemplateRequest.data?.length ?? 0
  const formatTime = (date: Date) =>
    date.toLocaleTimeString("de", { hour: "2-digit", minute: "2-digit" })
  // next deadline over all templates (same logic as the cron job)
  const nextTemplateDeadline = (() => {
    const now = new Date()
    let next: { date: Date; name: string } | undefined
    for (const template of allOrderTemplateRequest.data ?? []) {
      const date = new Date(now)
      date.setDate(now.getDate() + ((template.weekday - now.getDay() + 7) % 7))
      date.setHours(template.ordersCloseAt.getHours(), template.ordersCloseAt.getMinutes(), 0, 0)
      if (date <= now) date.setDate(date.getDate() + 7)
      if (!next || date < next.date) next = { date, name: template.name }
    }
    return next
  })()

  const currentPageOrders = groupOrders?.pages[page]?.items ?? []
  const totalOrders = currentPageOrders.length
  const openOrders = currentPageOrders.filter((o) => o.status === 0).length
  const paidOrders = currentPageOrders.filter((o) => o.status === 5).length
  const completedOrders = currentPageOrders.filter((o) => o.status === 6).length

  const legendTemplatesRow = (
    <tr>
      <th>Termin</th>
      <th>Name</th>
      <th className="hidden md:table-cell">Kategorie</th>
      <th className="hidden md:table-cell">Anlegen</th>
      <th aria-label="Aktionen" />
    </tr>
  )

  const legendRow = (
    <tr>
      <th>Datum</th>
      <th>Name</th>
      <th className="hidden sm:table-cell">Status</th>
      <th className="hidden md:table-cell">Bestellungen</th>
      <th aria-label="Aktionen" />
    </tr>
  )

  const getStatusBadge = (status: number) => {
    switch (status) {
      case 0:
        return (
          <span className="badge badge-soft badge-sm badge-info gap-1 whitespace-nowrap">
            <Calendar className="h-3 w-3" />
            Offen
          </span>
        )
      case 5:
        return (
          <span className="badge badge-soft badge-sm badge-warning gap-1 whitespace-nowrap">
            <Coins className="h-3 w-3" />
            Abrechnung offen
          </span>
        )
      case 6:
        return (
          <span className="badge badge-soft badge-sm badge-success gap-1 whitespace-nowrap">
            <CheckCircle className="h-3 w-3" />
            Abgerechnet
          </span>
        )
      case 99:
        return (
          <span className="badge badge-soft badge-sm badge-error gap-1 whitespace-nowrap">
            <XCircle className="h-3 w-3" />
            Storniert
          </span>
        )
      default:
        return <span className="badge">{status}</span>
    }
  }

  return (
    <RegularPage>
      <PageHeader title="Gruppen-Käufe" />
      <AdminSectionCard
        icon={Users}
        title="Termine"
        actionButton={{
          label: "Neuer Gruppen-Kauf",
          onClick: () => setAddGrouporderModalOpen(true),
        }}
        statistics={[
          {
            icon: Calendar,
            title: "Offen",
            value: openOrders,
            description: "Bestellungen möglich",
            colorClass: "info",
          },
          {
            icon: Coins,
            title: "Abrechnung offen",
            value: paidOrders,
            description: "Wird gerade eingekauft",
            colorClass: "warning",
          },
          {
            icon: CheckCircle,
            title: "Abgerechnet",
            value: completedOrders,
            description: "Auf dieser Seite",
            colorClass: "success",
          },
        ]}
        isLoading={isLoading}
        isEmpty={totalOrders === 0}
        emptyStateText="Keine Gruppen-Käufe vorhanden"
        emptyStateSubtext="Lege oben den ersten an."
      >
        <div className="rounded-field border-base-content/10 overflow-x-auto border">
          <table className="max-sm:table-sm table">
            <thead className="bg-base-200">{legendRow}</thead>
            <tbody>
              {currentPageOrders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <div className="flex flex-col">
                      <span className="font-semibold text-white">
                        {order.ordersCloseAt.toLocaleDateString("de", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                      <span className="text-base-content/80 text-xs">
                        {formatTime(order.ordersCloseAt)}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="font-semibold text-white">{order.name}</div>
                    <div className="mt-1 sm:hidden">{getStatusBadge(order.status)}</div>
                    <p className="text-base-content/80 mt-0.5 text-xs md:hidden">
                      {order.orders.length}{" "}
                      {order.orders.length === 1 ? "Bestellung" : "Bestellungen"}
                    </p>
                  </td>
                  <td className="hidden sm:table-cell">{getStatusBadge(order.status)}</td>
                  <td className="hidden md:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {order.orders.length > 0 ? (
                        order.orders.map((ord) => (
                          <span key={ord.id} className="badge badge-outline badge-sm">
                            {ord.user.name ?? unknownUserName}
                          </span>
                        ))
                      ) : (
                        <span className="text-base-content/80 text-sm">Keine Bestellungen</span>
                      )}
                    </div>
                  </td>
                  <td className="text-right">
                    <EditButton
                      name={order.name}
                      onClick={() => setAddGrouporderModalOpen(order.id)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} maxPage={maxPage} setPage={setPage} fetchNextPage={fetchNextPage} />
      </AdminSectionCard>

      <AdminSectionCard
        icon={Repeat}
        title="Wiederholungen"
        actionButton={{
          label: "Neue Wiederholung",
          onClick: () => setGrouporderTemplateModalOpen(true),
        }}
        statistics={[
          {
            icon: Repeat,
            title: "Wiederholungen",
            value: templateCount,
            description: "Legen Termine automatisch an",
            colorClass: "primary",
          },
          {
            icon: Calendar,
            title: "Nächste Deadline",
            value: nextTemplateDeadline
              ? `${weekdays[nextTemplateDeadline.date.getDay()]?.slice(0, 2)}, ${formatTime(nextTemplateDeadline.date)}`
              : "–",
            description: nextTemplateDeadline?.name ?? "Keine Wiederholung",
            colorClass: "info",
          },
        ]}
        isLoading={allOrderTemplateRequest.isLoading}
        isEmpty={templateCount === 0}
        emptyStateText="Keine Wiederholungen vorhanden"
        emptyStateSubtext="Mit einer Wiederholung werden Gruppen-Käufe jede Woche automatisch angelegt."
      >
        <div className="rounded-field border-base-content/10 overflow-x-auto border">
          <table className="max-sm:table-sm table">
            <thead className="bg-base-200">{legendTemplatesRow}</thead>
            <tbody>
              {allOrderTemplateRequest.data?.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="flex flex-col">
                      <span className="font-semibold text-white">{weekdays[item.weekday]}</span>
                      <span className="text-base-content/80 text-xs">
                        {formatTime(item.ordersCloseAt)}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="font-semibold text-white">{item.name}</div>
                    <p className="text-base-content/80 mt-0.5 text-xs md:hidden">
                      {item.defaultCategory?.name ?? "Alle Kategorien"}, {item.ordersStartsAt} h
                      vorher
                    </p>
                  </td>
                  <td className="hidden md:table-cell">
                    {item.defaultCategory ? (
                      <span className="badge badge-outline badge-sm">
                        {item.defaultCategory.name}
                      </span>
                    ) : (
                      <span className="text-base-content/80 text-sm">Alle</span>
                    )}
                  </td>
                  <td className="hidden md:table-cell">
                    <span className="text-sm">{item.ordersStartsAt} h vorher</span>
                  </td>
                  <td className="text-right">
                    <EditButton
                      name={item.name}
                      onClick={() => setGrouporderTemplateModalOpen(item.id)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminSectionCard>

      <Modal setOpen={setAddGrouporderModalOpen} open={!!addGrouporderModalOpen}>
        <GrouporderForm
          finishAction={() => {
            setAddGrouporderModalOpen(false)
          }}
          id={typeof addGrouporderModalOpen === "string" ? addGrouporderModalOpen : undefined}
        />
      </Modal>
      <Modal setOpen={setGrouporderTemplateModalOpen} open={!!grouporderTemplateModalOpen}>
        <GrouporderTemplateForm
          finishAction={() => {
            setGrouporderTemplateModalOpen(false)
          }}
          id={
            typeof grouporderTemplateModalOpen === "string"
              ? grouporderTemplateModalOpen
              : undefined
          }
        />
      </Modal>
    </RegularPage>
  )
}

export default GroupOrdersPage
