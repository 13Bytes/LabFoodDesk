import { toast } from "~/components/General/Toast"
import { api } from "~/utils/api"
import { undoAll } from "./undo"

/** Buying from the shop, incl. feedback with undo. The returned functions reject if the buy failed. */
export const useBuyItem = () => {
  const trpcUtils = api.useUtils()
  const buyRequest = api.item.buyItem.useMutation()
  const depositRequest = api.item.buyDeposit.useMutation()

  const refresh = () =>
    Promise.all([
      trpcUtils.user.invalidate(),
      trpcUtils.transaction.invalidate(),
      trpcUtils.item.getBuyable.invalidate(),
    ])

  const buy =
    (request: typeof buyRequest | typeof depositRequest, prefix: string) =>
    async (item: { id: string; name: string }, quantity: number) => {
      const transactionIds = await request.mutateAsync({ productID: item.id, quantity })
      toast.success(`${quantity > 1 ? `${quantity}x ` : ""}${prefix}${item.name} gekauft`, {
        undo: async () => {
          try {
            await undoAll(transactionIds, (transactionId) =>
              trpcUtils.client.transaction.undoTransaction.mutate({ transactionId }),
            )
          } finally {
            await refresh()
          }
        },
      })
      await refresh()
    }

  return { buyItem: buy(buyRequest, ""), buyDeposit: buy(depositRequest, "Pfand für ") }
}
