import type { SubmitHandler } from "react-hook-form"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { weekdays } from "~/helper/globalTypes"
import { api } from "~/utils/api"
import { zodResolver } from "@hookform/resolvers/zod"
import Field from "~/components/General/Field"
import { type Tid } from "~/helper/zodTypes"
import { useEffect, useMemo, useState } from "react"
import { ConfirmationModal } from "~/components/General/ConfirmationModal"
import { getTimeFromDateString } from "~/helper/dataProcessing"

export const validationSchema = z.object({
  name: z.string(),
  weekday: z.number().min(0).max(6),
  ordersCloseAt_h: z.number().nonnegative(),
  ordersCloseAt_min: z.number().nonnegative(),
  ordersStartsAt: z.number().min(1).max(160),
  defaultCategoryId: z.string().nullish(),
})
export const formSchema = z.object({
  name: z.string(),
  weekday: z.number().min(0).max(6),
  ordersCloseAt: z.string(),
  ordersStartsAt: z.number().min(1).max(160),
  defaultCategoryId: z.string(), // "" = no default category
})

type Props = {
  finishAction: () => void
  id?: Tid
}
const AddGrouporderTemplateForm = (props: Props) => {
  const trpcUtils = api.useUtils()
  const createGrouporderTemplate = api.groupOrders.createTemplate.useMutation()
  const updateGrouporderTemplate = api.groupOrders.updateTemplate.useMutation()
  const deleteGrouporderTemplate = api.groupOrders.deleteTemplate.useMutation()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const groupOrderItems = api.item.getGroupBuyItems.useQuery()
  const groupOrderProcurementItems = api.item.getGroupBuyProcurementItems.useQuery()
  // same choice as on the group order itself: categories of all items that can be ordered
  const categories = [...(groupOrderProcurementItems.data ?? []), ...(groupOrderItems.data ?? [])]
    .flatMap((item) => item.categories)
    .filter((cat, index, all) => all.findIndex((other) => other.id === cat.id) === index)
    .sort((a, b) => a.name.localeCompare(b.name))

  const currentGroupOrderTemplate = api.groupOrders.getTemplate.useQuery(
    { id: props.id! },
    { enabled: !!props.id },
  )

  type AddGrouporderFormInput = z.infer<typeof formSchema>

  const { register, handleSubmit, reset } = useForm<AddGrouporderFormInput>({
    resolver: zodResolver(formSchema),
  })

  const formValues = useMemo(
    () =>
      props.id
        ? currentGroupOrderTemplate.data
          ? {
              ...currentGroupOrderTemplate.data,
              ordersCloseAt: getTimeFromDateString(
                currentGroupOrderTemplate.data.ordersCloseAt_h,
                currentGroupOrderTemplate.data.ordersCloseAt_min,
              ),
              defaultCategoryId: currentGroupOrderTemplate.data.defaultCategoryId ?? "",
            }
          : {}
        : {
            name: "",
            weekday: undefined,
            ordersCloseAt: undefined,
            ordersStartsAt: 72,
            defaultCategoryId: "",
          },
    [currentGroupOrderTemplate.data, props.id],
  )

  useEffect(() => {
    reset(formValues)
  }, [reset, formValues])

  const onSubmit: SubmitHandler<AddGrouporderFormInput> = async (data) => {
    if (!data.ordersCloseAt) {
      return
    }
    const { ordersCloseAt } = data
    const [ordersCloseAt_h, ordersCloseAt_min] = ordersCloseAt.split(":").map(Number)
    const dataToSend = {
      ordersCloseAt_h: ordersCloseAt_h ?? 0,
      ordersCloseAt_min: ordersCloseAt_min ?? 0,
      ...data,
      defaultCategoryId: data.defaultCategoryId || null,
    }
    try {
      if (props.id) {
        await updateGrouporderTemplate.mutateAsync({ id: props.id, ...dataToSend })
      } else {
        await createGrouporderTemplate.mutateAsync(dataToSend)
      }
    } catch {
      return // already reported (see utils/api.ts)
    }
    props.finishAction()
    await trpcUtils.groupOrders.invalidate()
  }

  const onDelete = async () => {
    if (!!props.id) {
      await deleteGrouporderTemplate.mutateAsync({ id: props.id })
      props.finishAction()
      await trpcUtils.groupOrders.invalidate()
    }
  }

  return (
    <>
      <h2 className="mb-4 pr-10 text-lg font-bold text-white">
        {props.id ? "Wiederholung bearbeiten" : "Neue Wiederholung"}
      </h2>
      <div>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Field label="Name">
            <input
              type="text"
              {...register("name", { required: true })}
              className="input w-full"
              placeholder="Name"
            />
          </Field>
          <Field label="Wochentag">
            <select
              className="select w-full"
              {...register("weekday", { required: true, valueAsNumber: true })}
            >
              {/* show monday first - value stays the JS weekday (0: sunday) */}
              {[1, 2, 3, 4, 5, 6, 0].map((index) => (
                <option key={index} value={index}>
                  {weekdays[index]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Deadline für Bestellung">
            <input
              type="time"
              {...register("ordersCloseAt", { required: true })}
              className="input w-full"
            />
          </Field>
          <Field label="Anlegen ... Stunden vor Deadline">
            <input
              type="number"
              {...register("ordersStartsAt", { required: true, valueAsNumber: true })}
              className="input w-full"
            />
          </Field>
          <Field label="Standard-Kategorie">
            <select className="select w-full" {...register("defaultCategoryId")}>
              <option value="">Alle Kategorien</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <p className="text-base-content/60 mt-1 text-sm">
              Wird bei neuen Gruppen-Käufen vorausgewählt und kann dort geändert werden.
            </p>
          </Field>

          <div className="mt-1 flex flex-row gap-3">
            {!!props.id && (
              <button
                className="btn btn-ghost text-error"
                type="button"
                onClick={() => setConfirmDelete(true)}
              >
                Löschen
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
        proceed={onDelete}
        title="Wiederholung löschen?"
        proceedText="Löschen"
        proceedButtonClass="btn-error"
      >
        <p>Es werden keine neuen Gruppen-Käufe mehr aus dieser Wiederholung angelegt.</p>
      </ConfirmationModal>
    </>
  )
}

export default AddGrouporderTemplateForm
