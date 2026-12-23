import type { Prisma } from "~/generated/prisma/client"
import { groupBy, isDepositTransaction, type SoldItem } from "./statistics"

/**
 * All booked buys from old to new, the base of every statistic: no canceled ones and no reservations
 * (type 4), those only count once their group order is settled.
 */
export const getSales = async (db: Prisma.TransactionClient) => {
  const booked = { type: 0, canceled: false }
  // joined below instead of nested selects: those take several times as long
  const [buys, items, itemMappings, procurementBillings] = await Promise.all([
    db.transaction.findMany({
      where: booked,
      select: {
        id: true,
        userId: true,
        totalAmount: true,
        amountWithoutFees: true,
        createdAt: true,
        note: true,
        groupOrderId: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    db.item.findMany({ select: { id: true, name: true, price: true } }),
    db.itemCategoryMapping.findMany({
      where: { Transaction: booked },
      select: { transactionId: true, canonicalItemId: true, itemId: true },
    }),
    db.procurementItemBilling.findMany({
      where: { transaction: booked },
      select: { transactionId: true, cost: true, item: { select: { name: true } } },
    }),
  ])
  const itemById = new Map(items.map((item) => [item.id, item]))
  const mappingsByBuy = groupBy(itemMappings, (mapping) => mapping.transactionId)
  const billingsByBuy = groupBy(procurementBillings, (billing) => billing.transactionId)

  const soldItems = buys.flatMap(({ id, userId, createdAt, ...buy }): SoldItem[] => {
    const mappings = mappingsByBuy.get(id) ?? []
    return [
      ...mappings.map(({ canonicalItemId, itemId }) => {
        const item = itemById.get(itemId)!
        return {
          key: canonicalItemId,
          name: item.name,
          userId,
          createdAt,
          groupOrder: buy.groupOrderId !== null,
          // the price may have been adjusted when settling a group order
          revenue: mappings.length === 1 ? (buy.amountWithoutFees ?? item.price) : item.price,
        }
      }),
      ...(billingsByBuy.get(id) ?? []).map(({ item, cost }) => ({
        // procurement items are versioned on update, so they are grouped by name
        key: `procurement:${item.name}`,
        name: item.name,
        userId,
        createdAt,
        groupOrder: true,
        revenue: cost,
      })),
    ]
  })

  return {
    buys,
    sales: buys.filter((buy) => !isDepositTransaction(buy)),
    deposits: buys.filter(isDepositTransaction),
    soldItems,
  }
}
