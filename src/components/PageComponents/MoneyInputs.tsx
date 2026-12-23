import { unknownUserName } from "~/helper/generalFunctions"
import { useSession } from "next-auth/react"
import { api } from "~/utils/api"
import DecimalInput from "../General/DecimalInput"
import Field from "../General/Field"

export const AmountInput = (props: {
  label: string
  value: number
  onChange: (value: number) => void
  disabled?: boolean
  hint?: string
  allowNegative?: boolean
}) => (
  <Field label={props.label} hint={props.hint}>
    <span className="input input-lg w-full">
      <DecimalInput
        className="grow text-2xl font-semibold"
        value={props.value}
        min={props.allowNegative ? undefined : 0}
        placeholder="0,00"
        disabled={props.disabled}
        onChange={props.onChange}
      />
      <span className="text-xl font-semibold" aria-hidden="true">
        €
      </span>
    </span>
  </Field>
)

export const NoteInput = (props: { value: string; onChange: (value: string) => void }) => (
  <Field label="Wofür? (optional)">
    <input
      type="text"
      className="input w-full"
      value={props.value}
      placeholder="z. B. Pizza am Freitag"
      onChange={(e) => props.onChange(e.target.value)}
    />
  </Field>
)

/** Choice of all users, without oneself unless `includeSelf` is set */
export const UserSelect = (props: {
  label: string
  value: string
  onChange: (userId: string) => void
  placeholder?: string
  exclude?: string[]
  includeSelf?: boolean
}) => {
  const allUserRequest = api.user.getAllUsers.useQuery()
  const ownId = useSession().data?.user.id
  return (
    <Field label={props.label}>
      <select
        className="select w-full"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      >
        <option value="" disabled>
          {props.placeholder ?? "Person auswählen"}
        </option>
        {allUserRequest.data
          ?.filter(
            (user) => (props.includeSelf || user.id !== ownId) && !props.exclude?.includes(user.id),
          )
          .map((user) => (
            <option value={user.id} key={user.id}>
              {user.name ?? unknownUserName}
            </option>
          ))}
      </select>
    </Field>
  )
}
