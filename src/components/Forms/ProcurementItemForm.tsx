import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useMemo } from "react"
import type { SubmitHandler } from "react-hook-form"
import { useForm } from "react-hook-form"
import { z } from "zod"
import Field from "~/components/General/Field"
import { type Tid, formCategories, id } from "~/helper/zodTypes"
import { api } from "~/utils/api"
import CategorySelector from "../FormElements/CategorySelector"

export const createProcItemSchema = z.object({
  name: z.string(),
  categories: z.array(id),
})
const itemValidationSchema = createProcItemSchema.omit({ categories: true }).merge(formCategories)

type Props = {
  finishAction: () => void
  id?: Tid
}
const ProcurementItemForm = (props: Props) => {
  const trpcUtils = api.useUtils()

  type AddProcurementItemForm = z.infer<typeof itemValidationSchema>
  const allCategoriesRequest = api.category.getAll.useQuery()
  const createProcurementItemRequest = api.item.createProcurementItem.useMutation()
  const updateProcurementItemRequest = api.item.updateProcurementItem.useMutation()
  const currentItem = api.item.getProcurementItem.useQuery(
    { id: props.id! },
    { enabled: !!props.id },
  )

  const {
    register: addItemRegister,
    handleSubmit: addItemSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<AddProcurementItemForm>({
    resolver: zodResolver(itemValidationSchema),
  })

  const formValues = useMemo(
    () =>
      props.id
        ? {
            ...currentItem.data,
            categories: currentItem.data?.categories.map((category) => ({
              label: category.name,
              value: category.id,
            })),
          }
        : { name: "", categories: [] },
    [currentItem.data, props.id],
  )

  useEffect(() => {
    reset(formValues)
  }, [reset, formValues])

  const onAddItemSubmit: SubmitHandler<AddProcurementItemForm> = async (data) => {
    const dataToSend = {
      ...data,
      categories: data.categories.map((category) => category.value),
    }
    try {
      if (props.id) {
        await updateProcurementItemRequest.mutateAsync({ id: props.id, ...dataToSend })
      } else {
        await createProcurementItemRequest.mutateAsync(dataToSend)
      }
    } catch {
      return // already reported (see utils/api.ts)
    }
    await trpcUtils.item.invalidate()
    props.finishAction()
  }

  return (
    <>
      <h2 className="mb-4 pr-10 text-lg font-bold text-white">
        {props.id ? "Gruppen-Artikel bearbeiten" : "Neuer Gruppen-Artikel"}
      </h2>
      <div>
        <form onSubmit={addItemSubmit(onAddItemSubmit)} className="space-y-4">
          <Field label="Name" error={errors.name?.message}>
            <input
              type="text"
              {...addItemRegister("name", { required: true })}
              className="input w-full"
              placeholder="Name"
            />
          </Field>
          <Field label="Kategorien" error={errors.categories?.message}>
            <CategorySelector control={control} categories={allCategoriesRequest.data} />
          </Field>

          <button className="btn btn-primary btn-block" type="submit">
            {!!props.id ? "Speichern" : "Anlegen"}
          </button>
        </form>
      </div>
    </>
  )
}

export default ProcurementItemForm
