import { type ReactNode } from "react"

type Props = {
  label: ReactNode
  hint?: ReactNode
  error?: string
  children: ReactNode
}

/** Label, input and its messages */
const Field = ({ label, hint, error, children }: Props) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-medium">{label}</span>
    {children}
    {hint && <span className="text-base-content/80 mt-1.5 block text-sm">{hint}</span>}
    {error && (
      <span role="alert" className="text-error mt-1.5 block text-sm">
        {error}
      </span>
    )}
  </label>
)

export default Field
