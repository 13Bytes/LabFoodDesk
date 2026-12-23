import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect } from "react"
import type { SubmitHandler } from "react-hook-form"
import { useForm } from "react-hook-form"
import { z } from "zod"
import Field from "~/components/General/Field"
import { type Tid } from "~/helper/zodTypes"
import { api } from "~/utils/api"

export const validationSchema = z.object({
  name: z.string().min(1).max(500),
})

type Props = {
  finishAction: () => void
  id?: Tid
}
const ClearingAccountForm = (props: Props) => {
  const trpcUtils = api.useUtils()
  const createRequest = api.clearingAccount.create.useMutation()
  const updateRequest = api.clearingAccount.update.useMutation()
  const clearingAccount = api.clearingAccount.get.useQuery(
    { id: props.id ?? "-" },
    { enabled: !!props.id },
  )

  type FormType = z.infer<typeof validationSchema>

  const {
    register: addItemRegister,
    handleSubmit: addItemSubmit,
    reset,
  } = useForm<FormType>({
    resolver: zodResolver(validationSchema),
  })

  useEffect(() => {
    reset()
  }, [props.id, reset])

  const onSubmit: SubmitHandler<FormType> = async (data) => {
    try {
      if (props.id) {
        await updateRequest.mutateAsync({ id: props.id, ...data })
      } else {
        await createRequest.mutateAsync(data)
      }
    } catch {
      return // already reported (see utils/api.ts)
    }
    await trpcUtils.clearingAccount.invalidate()
    reset()
    props.finishAction()
  }

  return (
    <>
      <h2 className="mb-4 pr-10 text-lg font-bold text-white">
        {props.id ? "Verrechnungskonto bearbeiten" : "Neues Verrechnungskonto"}
      </h2>
      <div>
        <form onSubmit={addItemSubmit(onSubmit)} className="space-y-4">
          <Field label="Name">
            <input
              type="text"
              {...addItemRegister("name")}
              defaultValue={clearingAccount.data?.name ?? ""}
              className="input w-full"
              placeholder="Name"
            />
          </Field>

          <button className="btn btn-primary btn-block" type="submit">
            {!!props.id ? "Speichern" : "Anlegen"}
          </button>
        </form>
      </div>
    </>
  )
}

export default ClearingAccountForm
