import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useMemo } from "react"
import type { SubmitHandler } from "react-hook-form"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import DecimalInput from "~/components/General/DecimalInput"
import Field from "~/components/General/Field"
import { type Tid, formCategories, id } from "~/helper/zodTypes"
import { api } from "~/utils/api"
import CategorySelector from "../FormElements/CategorySelector"

export const createItemSchema = z.object({
  name: z.string(),
  categories: z.array(id),
  account: id,
  price: z.number(),
  deposit: z.number().nonnegative().optional().default(0),
  for_grouporders: z.boolean().optional().default(false),
})
export type AddItem = z.infer<typeof createItemSchema>

const itemValidationSchema = createItemSchema.omit({ categories: true }).merge(formCategories)

type Props = {
  finishAction: () => void
  id?: Tid
}
const ItemForm = (props: Props) => {
  const trpcUtils = api.useUtils()

  const allCategoriesRequest = api.category.getAll.useQuery()
  const createItemRequest = api.item.createItem.useMutation()
  const updateItemRequest = api.item.updateItem.useMutation()
  const clearingAccounts = api.clearingAccount.getAll.useQuery().data ?? []

  const currentItem = api.item.getItem.useQuery({ id: props.id! }, { enabled: !!props.id })

  type AddItemFormInput = z.input<typeof itemValidationSchema>
  type AddItemForm = z.output<typeof itemValidationSchema>

  const {
    register: addItemRegister,
    handleSubmit: addItemSubmit,
    control,
    reset,
    setError,
    formState: { errors },
  } = useForm<AddItemFormInput, unknown, AddItemForm>({
    resolver: zodResolver(itemValidationSchema),
  })

  const formValues = useMemo(
    () =>
      props.id
        ? {
            ...currentItem.data,
            account: currentItem.data?.accountId,
            categories: currentItem.data?.categories.map((category) => ({
              label: category.name,
              value: category.id,
            })),
          }
        : { name: "", price: 0, deposit: 0, for_grouporders: false, categories: [] },
    [currentItem.data, props.id],
  )

  useEffect(() => {
    reset(formValues)
  }, [reset, formValues])

  const onSubmit: SubmitHandler<AddItemForm> = async (data) => {
    const dataToSend = {
      ...data,
      categories: data.categories.map((category) => category.value),
    }
    if (data.account === "") {
      setError("account", { type: "required" }, { shouldFocus: true })
    } else {
      try {
        if (props.id) {
          await updateItemRequest.mutateAsync({ id: props.id, ...dataToSend })
        } else {
          await createItemRequest.mutateAsync(dataToSend)
        }
      } catch {
        return // already reported (see utils/api.ts)
      }

      await trpcUtils.item.getAll.invalidate()
      reset()
      props.finishAction()
    }
  }

  return (
    <>
      <h2 className="mb-4 pr-10 text-lg font-bold text-white">
        {props.id ? "Produkt bearbeiten" : "Neues Produkt"}
      </h2>
      <div>
        <form onSubmit={addItemSubmit(onSubmit)} className="space-y-4">
          <Field label="Name" error={errors.name?.message}>
            <input
              type="text"
              {...addItemRegister("name", { required: true })}
              className="input w-full"
              placeholder="Name"
            />
          </Field>
          <Field label="Preis [€]" error={errors.price?.message}>
            <Controller
              control={control}
              name="price"
              rules={{ required: true }}
              render={({ field }) => (
                <DecimalInput
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  className="input w-full"
                  placeholder="Preis"
                />
              )}
            />
          </Field>
          <Field label="Pfand [€] (optional, wird separat gekauft)" error={errors.deposit?.message}>
            <Controller
              control={control}
              name="deposit"
              render={({ field }) => (
                <DecimalInput
                  name={field.name}
                  value={field.value}
                  min={0}
                  onChange={(value) => field.onChange(Number.isNaN(value) ? 0 : value)}
                  onBlur={field.onBlur}
                  className="input w-full"
                  placeholder="Pfand"
                />
              )}
            />
          </Field>
          <Field label="Kategorien" error={errors.categories?.message}>
            <CategorySelector control={control} categories={allCategoriesRequest.data} />
          </Field>
          <Field label="Verrechnungskonto für Basis-Preis" error={errors.account?.message}>
            <select className="select w-full" {...addItemRegister("account", { required: true })}>
              <option key="disbld" value="">
                Auswählen
              </option>
              {clearingAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex w-fit cursor-pointer items-center gap-3 py-1">
            <input type="checkbox" className="checkbox" {...addItemRegister("for_grouporders")} />
            Nur für Gruppen-Käufe
          </label>

          <button className="btn btn-primary btn-block" type="submit">
            {props.id ? "Speichern" : "Anlegen"}
          </button>
        </form>
      </div>
    </>
  )
}

export default ItemForm
