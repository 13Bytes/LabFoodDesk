import { unknownUserName } from "~/helper/generalFunctions"
import { useState } from "react"
import { type Tid } from "~/helper/zodTypes"
import { api } from "~/utils/api"

type Props = {
  finishAction: () => void
  id?: Tid
}
const UserForm = (props: Props) => {
  const trpcUtils = api.useUtils()
  const updateRequest = api.user.updateUser.useMutation()
  const { data: user } = api.user.getUser.useQuery({ id: props.id! }, { enabled: !!props.id })
  const [allowOverdrawOverride, setAllowOverdrawOverride] = useState<boolean | null>(null)
  const allowOverdraw = allowOverdrawOverride ?? user?.allowOverdraw ?? false

  const save = async () => {
    if (!props.id) return
    try {
      await updateRequest.mutateAsync({ id: props.id, allowOverdraw })
    } catch {
      return // already reported (see utils/api.ts)
    }
    await trpcUtils.user.invalidate()
    props.finishAction()
  }

  return (
    <>
      <h2 className="pr-10 text-lg font-bold text-white">
        {user && (user.name ?? unknownUserName)}
      </h2>
      <p className="text-base-content/80 text-xs wrap-anywhere">ID: {user?.id}</p>

      <label className="my-6 flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          className="checkbox"
          checked={allowOverdraw}
          onChange={() => setAllowOverdrawOverride(!allowOverdraw)}
        />
        <span>
          <span className="font-medium text-white">Darf das Konto überziehen</span>
          <span className="mt-1 block text-sm">
            Wird außerdem unter „Aufladen“ als Person angezeigt, die Bargeld annimmt.
          </span>
        </span>
      </label>
      <button
        type="button"
        className="btn btn-primary btn-block"
        onClick={() => void save()}
        disabled={!user || updateRequest.isPending}
      >
        Speichern
      </button>
    </>
  )
}

export default UserForm
