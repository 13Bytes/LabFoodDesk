import { useSession } from "next-auth/react"
import { useState } from "react"
import { Users, Shield, Coins } from "lucide-react"
import EditButton from "~/components/General/EditButton"
import Modal from "~/components/Layout/Modal"
import AdminSectionCard from "~/components/Layout/AdminSectionCard"
import { formatEuro, unknownUserName } from "~/helper/generalFunctions"
import { type Tid } from "~/helper/zodTypes"
import { type StatCardProps } from "./StatsCard"
import { api } from "~/utils/api"
import UserForm from "../Forms/UserForm"
import { Balance } from "../General/Balance"

const UserOverview = () => {
  const allUsersRequest = api.user.getAllUsersDetailed.useQuery()
  const [selectedUser, setSelectedUser] = useState<Tid>()
  const { data: sessionData } = useSession()

  const userIsAdmin = sessionData?.user.is_admin ?? false

  // Calculate statistics
  const userCount = allUsersRequest.data?.length ?? 0
  const adminCount = allUsersRequest.data?.filter((user) => user.is_admin).length ?? 0
  const creditworthyCount = allUsersRequest.data?.filter((user) => user.allowOverdraw).length ?? 0
  const totalBalance = allUsersRequest.data?.reduce((sum, user) => sum + user.balance, 0) ?? 0
  const positiveBalance =
    allUsersRequest.data?.reduce((sum, user) => sum + (user.balance > 0 ? user.balance : 0), 0) ?? 0
  const stats: StatCardProps[] = [
    {
      icon: Users,
      title: "Nutzer gesamt",
      value: userCount,
      description: "Registriert",
      colorClass: "primary",
    },
    {
      icon: Shield,
      title: "Admins",
      value: adminCount,
      description: "Mit Admin-Rechten",
      colorClass: "warning",
    },
    {
      icon: Coins,
      title: "Guthaben",
      value: formatEuro(positiveBalance),
      description: "Positive Kontostände",
      colorClass: "success",
    },
    {
      icon: Coins,
      title: "Kreditwürdig",
      value: creditworthyCount,
      description: "Dürfen überziehen",
      colorClass: "info",
    },
  ]

  const legendRow = (
    <tr>
      <th>Name</th>
      <th className="text-right">Guthaben</th>
      <th className="hidden text-center lg:table-cell">Kreditwürdig</th>
      <th className="hidden text-center lg:table-cell">Admin</th>
      {userIsAdmin && <th aria-label="Aktionen" />}
    </tr>
  )

  return (
    <>
      <AdminSectionCard
        icon={Users}
        title="Alle Nutzer"
        statistics={stats}
        isLoading={allUsersRequest.isLoading}
        isEmpty={userCount === 0}
        emptyStateText="Keine Nutzer vorhanden"
        emptyStateSubtext="Nutzer erscheinen hier nach ihrer ersten Anmeldung."
        infoFooter="Die Admin-Rolle wird automatisch aus dem zentralen Nutzerverzeichnis übernommen."
      >
        {userCount > 0 && (
          <>
            <div className="rounded-field border-base-content/10 overflow-x-auto border">
              <table className="max-sm:table-sm table">
                <thead className="bg-base-200">{legendRow}</thead>
                <tbody>
                  {allUsersRequest.data?.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <div className="flex items-center space-x-3">
                          <div>
                            <div className="font-semibold text-white">
                              {user.name ?? unknownUserName}
                            </div>
                            <p className="text-base-content/80 mt-0.5 text-xs lg:hidden">
                              {[user.is_admin && "Admin", user.allowOverdraw && "Kreditwürdig"]
                                .filter(Boolean)
                                .join(", ")}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="text-right">
                        <Balance balance={user.balance} allowOverdraw={user.allowOverdraw} />
                      </td>
                      <td className="hidden text-center lg:table-cell">
                        {user.allowOverdraw ? (
                          <span className="badge badge-soft badge-success gap-2">
                            <Coins className="h-3 w-3" />
                            Ja
                          </span>
                        ) : (
                          <span className="badge badge-ghost gap-2">Nein</span>
                        )}
                      </td>
                      <td className="hidden text-center lg:table-cell">
                        {user.is_admin ? (
                          <span className="badge badge-soft badge-warning gap-2">
                            <Shield className="h-3 w-3" />
                            Admin
                          </span>
                        ) : (
                          <span className="badge badge-ghost">Nutzer</span>
                        )}
                      </td>
                      {userIsAdmin && (
                        <td className="text-right">
                          <EditButton
                            name={user.name ?? unknownUserName}
                            onClick={() => {
                              setSelectedUser(user.id)
                            }}
                          />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Total Balance Summary */}
            <div className="mt-4 flex justify-end">
              <p>
                Saldo über alle Nutzer:{" "}
                <span className="text-lg font-bold text-white tabular-nums">
                  {formatEuro(totalBalance)}
                </span>
              </p>
            </div>
          </>
        )}
      </AdminSectionCard>

      <Modal open={!!selectedUser} setOpen={() => setSelectedUser(undefined)}>
        <UserForm
          key={selectedUser}
          id={selectedUser}
          finishAction={() => setSelectedUser(undefined)}
        />
      </Modal>
    </>
  )
}

export default UserOverview
