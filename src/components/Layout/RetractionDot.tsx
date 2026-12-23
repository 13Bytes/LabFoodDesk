import { api } from "~/utils/api"

/** Points out that somebody requested money since the last visit of the account page */
export default function RetractionDot() {
  const { data: count } = api.user.getUnseenRetractionCount.useQuery(undefined, {
    refetchInterval: 60_000,
  })
  if (!count) return null
  return (
    <span
      role="img"
      className="bg-error inline-block h-2 w-2 shrink-0 rounded-full"
      title="Dir wurde Geld eingezogen"
      aria-label="Dir wurde Geld eingezogen"
    />
  )
}
