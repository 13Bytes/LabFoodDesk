import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useMemo } from "react"
import type { SubmitHandler } from "react-hook-form"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import DecimalInput from "~/components/General/DecimalInput"
import Field from "~/components/General/Field"
import { type Tid } from "~/helper/zodTypes"
import { api } from "~/utils/api"

export const addCategoryValidationSchem = z.object({
  name: z.string(),
  markupDescription: z.string().optional(),
  markupPercentage: z.number().min(0).max(100).optional(),
  markupFixed: z.number().nonnegative().optional(),
  markupDestination: z.string().optional(),
  defaultUnfoldedDisplay: z.boolean().optional(),
})

type Props = {
  finishAction: () => void
  id?: Tid
}
const CategoryForm = (props: Props) => {
  const trpcUtils = api.useUtils()
  const createRequest = api.category.create.useMutation()
  const updateRequest = api.category.update.useMutation()
  const category = api.category.get.useQuery({ id: props.id ?? "-" }, { enabled: !!props.id })

  const clearingAccounts = api.clearingAccount.getAll.useQuery().data ?? []

  type AddCategoryInput = z.infer<typeof addCategoryValidationSchem>

  const {
    register: addItemRegister,
    handleSubmit: addItemSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<AddCategoryInput>({
    resolver: zodResolver(addCategoryValidationSchem),
  })

  const formValues = useMemo(
    () => ({
      defaultUnfoldedDisplay: category.data?.defaultUnfoldedDisplay ?? true,
      markupDescription: category.data?.markupDescription ?? "",
      markupDestination: category.data?.markupDestinationId ?? "",
      markupFixed: category.data?.markupFixed ?? 0,
      markupPercentage: category.data?.markupPercentage ?? 0,
      name: category.data?.name ?? "",
    }),
    [category.data],
  )

  useEffect(() => {
    reset(formValues)
  }, [reset, formValues])

  const onSubmit: SubmitHandler<AddCategoryInput> = async (data) => {
    try {
      if (props.id) {
        await updateRequest.mutateAsync({ id: props.id, ...data })
      } else {
        await createRequest.mutateAsync(data)
      }
    } catch {
      return // already reported (see utils/api.ts)
    }
    await trpcUtils.category.invalidate()
    reset()
    props.finishAction()
  }

  return (
    <>
      <h2 className="mb-4 pr-10 text-lg font-bold text-white">
        {props.id ? "Kategorie bearbeiten" : "Neue Kategorie"}
      </h2>
      <div>
        <form onSubmit={addItemSubmit(onSubmit)} className="space-y-4">
          <Field label="Name" error={errors.name?.message}>
            <input
              type="text"
              {...addItemRegister("name")}
              className="input w-full"
              placeholder="Name"
            />
          </Field>

          <h3 className="border-base-content/10 border-t pt-4 font-semibold text-white">
            Aufpreis (optional)
          </h3>

          <Field label="Beschreibung" error={errors.markupDescription?.message}>
            <input type="text" {...addItemRegister("markupDescription")} className="input w-full" />
          </Field>
          <Field label="Prozentual (%)" error={errors.markupPercentage?.message}>
            <input
              type="number"
              step={1}
              min={0}
              max={300}
              {...addItemRegister("markupPercentage", { valueAsNumber: true })}
              className="input w-full"
            />
          </Field>
          <Field label="Fester Betrag (€)" error={errors.markupFixed?.message}>
            <Controller
              control={control}
              name="markupFixed"
              render={({ field }) => (
                <DecimalInput
                  name={field.name}
                  value={field.value}
                  min={0}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  className="input w-full"
                />
              )}
            />
          </Field>
          <Field label="Verrechnungskonto" error={errors.markupDestination?.message}>
            <select className="select w-full" {...addItemRegister("markupDestination")}>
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
            <input
              type="checkbox"
              className="checkbox"
              {...addItemRegister("defaultUnfoldedDisplay")}
            />
            Unter „Kaufen“ standardmäßig anzeigen
          </label>

          <button className="btn btn-primary btn-block" type="submit">
            {!!props.id ? "Speichern" : "Anlegen"}
          </button>
        </form>
      </div>
    </>
  )
}

export default CategoryForm
