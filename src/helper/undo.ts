/** Undoes one piece after the other and tells how far it got, if one of them fails */
export const undoAll = async <T>(ids: T[], undoOne: (id: T) => Promise<unknown>) => {
  let done = 0
  try {
    for (const id of ids) {
      await undoOne(id)
      done++
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : ""
    throw new Error(
      done > 0 ? `Nur ${done} von ${ids.length} rückgängig gemacht. ${reason}` : reason,
    )
  }
}
