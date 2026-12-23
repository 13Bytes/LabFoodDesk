import { toast } from "~/components/General/Toast"

/**
 * Deletes everything that can be deleted and only reports success for that (failures: see utils/api.ts)
 * @returns the ids that couldn't be deleted
 */
export const deleteAll = async <T>(ids: T[], deleteOne: (id: T) => Promise<unknown>) => {
  const results = await Promise.allSettled(ids.map(deleteOne))
  const failed = ids.filter((_, index) => results[index]?.status === "rejected")
  const deleted = ids.length - failed.length
  if (deleted > 0) toast.success(`${deleted} ${deleted === 1 ? "Eintrag" : "Einträge"} gelöscht`)
  return failed
}
