import { useEffect, useMemo, useState } from "react"
import { ConfirmationModal } from "~/components/General/ConfirmationModal"
import type { SubmitHandler } from "react-hook-form"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { id, type Tid } from "~/helper/zodTypes"
import Field from "~/components/General/Field"
import { toLocalInputValue } from "~/helper/generalFunctions"
import { api } from "~/utils/api"

export const validationSchema = z.object({
  name: z.string().optional(),
  ordersCloseAt: z.coerce.date<string>(),
  groupOrderTemplate: id.optional(),
})

type Props = {
  finishAction: () => void
  id?: Tid
}
const AddGrouporderForm = (props: Props) => {
  const trpcUtils = api.useUtils()
  const createGrouporder = api.groupOrders.create.useMutation()
  const updateGrouporder = api.groupOrders.update.useMutation()
  const deleteGrouporder = api.groupOrders.delete.useMutation()

  const [confirmDelete, setConfirmDelete] = useState(false)

  const currentGroupOrder = api.groupOrders.get.useQuery({ id: props.id! }, { enabled: !!props.id })

  type AddGrouporderFormInput = z.input<typeof validationSchema>
  type AddGrouporderInput = z.output<typeof validationSchema>

  const { register, handleSubmit, reset } = useForm<
    AddGrouporderFormInput,
    unknown,
    AddGrouporderInput
  >({
    resolver: zodResolver(validationSchema),
  })

  const formValues = useMemo(
    () =>
      props.id
        ? {
            name: currentGroupOrder.data?.name ?? "",
            ordersCloseAt:
              currentGroupOrder.data && toLocalInputValue(currentGroupOrder.data.ordersCloseAt),
          }
        : { name: "", ordersCloseAt: "" },
    [currentGroupOrder.data, props.id],
  )

  useEffect(() => {
    reset(formValues)
  }, [reset, formValues])

  const onSubmit: SubmitHandler<AddGrouporderInput> = async (data) => {
    const input = {
      ...data,
      ordersCloseAt: data.ordersCloseAt.toISOString(),
    }
    try {
      if (props.id) {
        await updateGrouporder.mutateAsync({ id: props.id, ...input })
      } else {
        await createGrouporder.mutateAsync(input)
      }
    } catch {
      return // already reported (see utils/api.ts)
    }
    await trpcUtils.groupOrders.invalidate()
    props.finishAction()
  }

  const deleteGroupOrder = async () => {
    if (!!props.id) {
      try {
        await deleteGrouporder.mutateAsync({ id: props.id })
        props.finishAction()
        await trpcUtils.groupOrders.invalidate()
      } catch {
        // already reported (see utils/api.ts)
      }
    }
  }

  return (
    <>
      <h2 className="mb-4 pr-10 text-lg font-bold text-white">
        {props.id ? "Gruppen-Kauf bearbeiten" : "Neuer Gruppen-Kauf"}
      </h2>
      <div>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Field label="Beschreibung">
            <input
              type="text"
              {...register("name", { required: true })}
              className="input w-full"
              placeholder="Name"
            />
          </Field>
          <Field label="Deadline für Bestellung">
            <input
              type="datetime-local"
              {...register("ordersCloseAt", { required: true })}
              className="input w-full"
            />
          </Field>

          <div className="mt-1 flex flex-row gap-3">
            {!!props.id && currentGroupOrder.data?.status === 0 && (
              <button
                className="btn btn-ghost text-error"
                type="button"
                onClick={() => setConfirmDelete(true)}
              >
                Stornieren / Löschen
              </button>
            )}
            <button className="btn btn-primary flex-1" type="submit">
              {!!props.id ? "Speichern" : "Anlegen"}
            </button>
          </div>
        </form>
      </div>
      <ConfirmationModal
        open={confirmDelete}
        close={() => setConfirmDelete(false)}
        proceed={deleteGroupOrder}
        title="Gruppen-Kauf stornieren?"
        proceedText="Stornieren / Löschen"
        proceedButtonClass="btn-error"
      >
        <p>Das geht nur, solange noch niemand bestellt hat.</p>
      </ConfirmationModal>
    </>
  )
}

export default AddGrouporderForm
