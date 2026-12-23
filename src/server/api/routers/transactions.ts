import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { calculateFeesPerCategory, categoryFeesAsMarkups } from "~/helper/dataProcessing"
import { id } from "~/helper/zodTypes"

import {
  adminProcedure,
  createTRPCRouter,
  protectedProcedure,
} from "~/server/api/trpc"
import { prisma } from "~/server/db"
import { checkAccountBacking, getReservedAmount } from "~/server/helper/dbCallHelper"
import {
  averageOverWindow,
  daysAgo,
  daysPerMonth,
  daysPerWeek,
  isDepositTransaction,
  rankByCountPerWeek,
  sumSince,
} from "~/server/helper/statistics"

export const sendMoneyProcurementSchema = z.object({
  destinationUserId: id,
  amount: z.number(),
  note: z.string().optional(),
})

const pageSize = 20
export const transactionRouter = createTRPCRouter({
  getMineInfinite: protectedProcedure
    .input(
      z.object({
        cursor: z.number().min(1).optional().default(1),
      })
    )
    .query(async ({ ctx, input }) => {
      const page = input.cursor ?? 1
      const items = await ctx.prisma.transaction.findMany({
        take: pageSize + 1, // get an extra item at the end which we'll use as next cursor
        where: {
          // userId with type 3 not shown, as user only created transaction, but has no monetarian stake
          OR: [{ userId: ctx.session.user.id, type: { lte: 2 } }, { moneyDestinationUserId: ctx.session.user.id }],
        },
        include: {
          items: { include: { item: { include: { categories: true } } } },
          procurementItems: { include: { item: { include: { categories: true } } } },
          moneyDestination: { select: { name: true } },
          user: { select: { name: true } },
        },
        skip: (page - 1) * pageSize,
        orderBy: {
          createdAt: "desc",
        },
      })

      // Last element is to check if list extends past current page
      const nextPageExists = items.length > pageSize
      if (nextPageExists) {
        items.pop()
      }

      return {
        items,
        pageNumber: page,
        nextPageExists,
      }
    }),

  getAllInfinite: adminProcedure
    .input(
      z.object({
        cursor: z.number().min(1).optional().default(1),
      })
    )
    .query(async ({ ctx, input }) => {
      const page = input.cursor ?? 1
      const items = await ctx.prisma.transaction.findMany({
        take: pageSize + 1, // get an extra item at the end which we'll use as next cursor
        where: {
        },
        include: {
          items: { include: { item: { include: { categories: true } } } },
          procurementItems: { include: { item: { include: { categories: true } } } },
          moneyDestination: { select: { name: true } },
          user: { select: { name: true } },
          canceledBy: { select: { name: true } },
          clearingAccount: { select: { name: true } },
        },
        skip: (page - 1) * pageSize,
        orderBy: {
          createdAt: "desc",
        },
      })

      // Last element is to check if list extends past current page
      const nextPageExists = items.length > pageSize
      if (nextPageExists) {
        items.pop()
      }

      return {
        items,
        pageNumber: page,
        nextPageExists,
      }
    }),

  getAllFixedTimespan: adminProcedure
    .input(
      z.object({
        timespan: z.enum(["day", "week", "month", "quarter", "year"]),
      })
    )
    .query(async ({ ctx, input }) => {
      let startDate: Date
      const now = new Date()
      switch (input.timespan) {
        case "day": {
          startDate = new Date(now.getTime() - 1000 * 60 * 60 * 24)
          break
        }
        case "week": {
          startDate = new Date(now.getTime() - 1000 * 60 * 60 * 24 * 7)
          break
        }
        case "month": {
          startDate = new Date(now);
          startDate.setMonth(startDate.getMonth() - 1)
          break
        }
        case "quarter": {
          startDate = new Date(now)
          startDate.setMonth(startDate.getMonth() - 3)
          break;
        }
        case "year": {
          startDate = new Date(now)
          startDate.setFullYear(startDate.getFullYear() - 1)
          break
        }
        default: {
          startDate = now
        }
      }

      return ctx.prisma.transaction.findMany({
        where: {
          createdAt: {
            gte: startDate
          },
        },
        include: {
          items: { include: { item: { include: { categories: true } } } },
          procurementItems: { include: { item: { include: { categories: true } } } },
          moneyDestination: { select: { name: true } },
          user: { select: { name: true } },
          canceledBy: { select: { name: true } },
          clearingAccount: { select: { name: true } },
        },
        orderBy: {
          createdAt: "desc",
        },
      })
    }),

  // anonymous summaries only - no data per person
  getAdminStats: adminProcedure.query(async ({ ctx }) => {
    const now = new Date()
    // reserved group-order buys (type 4) only count once they are booked as type 0
    const buyTransactions = await ctx.prisma.transaction.findMany({
      where: { type: 0, canceled: false },
      select: {
        userId: true,
        totalAmount: true,
        createdAt: true,
        note: true,
        groupOrderId: true,
        items: { select: { canonicalItemId: true, item: { select: { name: true } } } },
        procurementItems: { select: { item: { select: { name: true } } } },
      },
      orderBy: { createdAt: "asc" },
    })
    const sales = buyTransactions.filter((transaction) => !isDepositTransaction(transaction))
    const thirtyDaysAgo = daysAgo(now, 30)

    const soldItems = sales.flatMap((transaction) => [
      ...transaction.items.map((mapping) => ({
        key: mapping.canonicalItemId,
        name: mapping.item.name,
        createdAt: transaction.createdAt,
        groupOrder: transaction.groupOrderId !== null,
      })),
      ...transaction.procurementItems.map((billing) => ({
        // procurement items are versioned on update, so they are grouped by name
        key: `procurement:${billing.item.name}`,
        name: billing.item.name,
        createdAt: transaction.createdAt,
        groupOrder: true,
      })),
    ])

    const [credit, overdrawn] = await Promise.all([
      ctx.prisma.user.aggregate({ where: { balance: { gt: 0 } }, _sum: { balance: true } }),
      ctx.prisma.user.aggregate({
        where: { balance: { lt: 0 } },
        _sum: { balance: true },
        _count: { _all: true },
      }),
    ])

    return {
      salesLast7Days: sumSince(sales, daysAgo(now, 7)),
      salesLast30Days: sumSince(sales, thirtyDaysAgo),
      averageSalesPerWeek: averageOverWindow(sales, now, daysPerWeek),
      averageSalesPerMonth: averageOverWindow(sales, now, daysPerMonth),
      depositLast30Days: sumSince(buyTransactions.filter(isDepositTransaction), thirtyDaysAgo),
      activeUsersLast30Days: new Set(
        buyTransactions
          .filter((transaction) => transaction.createdAt >= thirtyDaysAgo)
          .map((transaction) => transaction.userId),
      ).size,
      totalCredit: credit._sum.balance ?? 0,
      totalOverdrawn: -(overdrawn._sum.balance ?? 0),
      overdrawnAccounts: overdrawn._count._all,
      topShopItems: rankByCountPerWeek(
        soldItems.filter((item) => !item.groupOrder),
        5,
        now,
      ),
      topGroupOrderItems: rankByCountPerWeek(
        soldItems.filter((item) => item.groupOrder),
        5,
        now,
      ),
    }
  }),

  sendMoney: protectedProcedure
    .input(z.object({ destinationUserId: id, amount: z.number(), note: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const destinationUser = await prisma.user.findUniqueOrThrow({
        where: { id: input.destinationUserId },
      })

      if (input.amount <= 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Der Betrag muss größer als 0 sein.",
        })
      }

      // atomic action - the backing is checked inside so parallel transfers can't overdraw
      await ctx.prisma.$transaction(async (tx) => {
        const user = await tx.user.findUniqueOrThrow({ where: { id: ctx.session.user.id } })
        checkAccountBacking(user, input.amount + (await getReservedAmount(tx, user.id)))

        await tx.transaction.create({
          data: {
            user: { connect: { id: ctx.session.user.id } },
            type: 2,
            moneyDestination: { connect: { id: destinationUser.id } },
            totalAmount: input.amount,
            note: input.note,
          },
        })
        await tx.user.update({
          where: { id: ctx.session.user.id },
          data: { balance: { decrement: input.amount } },
        })
        await tx.user.update({
          where: { id: destinationUser.id },
          data: { balance: { increment: input.amount } },
        })
      })
    }),

  retractMoney: protectedProcedure
    .input(
      z.object({
        requests: z.array(z.object({ moneySourceUserId: id, amount: z.number() })).min(1),
        note: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const sourceUserIds = input.requests.map((request) => request.moneySourceUserId)
      if (new Set(sourceUserIds).size !== sourceUserIds.length) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Du kannst von einem Nutzer nur einmal gleichzeitig Geld einfordern.",
        })
      }
      if (sourceUserIds.includes(ctx.session.user.id)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Du kannst kein Geld von dir selbst einfordern.",
        })
      }
      if (input.requests.some((request) => !(request.amount > 0))) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Der Betrag muss größer als 0 sein. Zum Überweisen nutze „Senden“.",
        })
      }
      const moneySourceUsers = await ctx.prisma.user.findMany({
        where: { id: { in: sourceUserIds } },
        select: { id: true },
      })
      if (moneySourceUsers.length !== sourceUserIds.length) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Der Nutzer wurde nicht gefunden." })
      }
      const totalAmount = input.requests.reduce((sum, request) => sum + request.amount, 0)

      // atomic action:
      await ctx.prisma.$transaction([
        ...input.requests.flatMap((request) => [
          ctx.prisma.transaction.create({
            data: {
              user: { connect: { id: ctx.session.user.id } },
              type: 2,
              moneyDestination: { connect: { id: request.moneySourceUserId } },
              totalAmount: -request.amount,  // send negative amount to retract money but still indicate the executing user
              note: input.note,
            },
          }),
          ctx.prisma.user.update({
            where: { id: request.moneySourceUserId },
            data: { balance: { decrement: request.amount } },
          }),
        ]),
        ctx.prisma.user.update({
          where: { id: ctx.session.user.id },
          data: { balance: { increment: totalAmount } },
        }),
      ])
    }),

  // ATTENTION: creates money without a counter-booking - not used in the frontend on purpose.
  // Only for correcting wrong balances by hand (e.g. via the tRPC API), never for regular bookings.
  sendMoneyProcurement: adminProcedure
    .input(sendMoneyProcurementSchema)
    .mutation(async ({ ctx, input }) => {
      await ctx.prisma.$transaction(async (tx) => {
        const recipient = await tx.user.update({
          data: {
            balance: {
              increment: input.amount,
            },
          },
          where: {
            id: input.destinationUserId,
          },
        })
        await tx.transaction.create({
          data: {
            totalAmount: input.amount,
            type: 3,
            moneyDestination: { connect: { id: recipient.id } },
            note: input.note,
            user: { connect: { id: ctx.session.user.id } },
          },
        })
      })
    }),

  undoTransaction: protectedProcedure
    .input(z.object({ transactionId: id }))
    .mutation(async ({ ctx, input }) => {
      const transaction = await ctx.prisma.transaction.findUniqueOrThrow({
        where: { id: input.transactionId },
        include: { categoryFees: true, items: { include: { item: true, categories: true } }, procurementItems: { include: { item: { include: { categories: true } } } } }
      })
      if (transaction.createdAt < new Date(Date.now() - 1000 * 60 * 15)) { // 15min - in ms
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Das geht nur innerhalb von 15 Minuten nach dem Kauf.",
        })
      }

      // 0: buy, 1: sell, 2: transfer, 3: procurement
      if (transaction.type === 0) {
        if (transaction.userId !== ctx.session.user.id) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Du kannst nur deine eigenen Käufe stornieren.",
          })
        }
        if (!!transaction.groupOrderId) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Käufe aus abgerechneten Gruppen-Käufen können nicht einzeln storniert werden.",
          })
        }
        await ctx.prisma.$transaction(async (tx) => {
          // only succeeds once - a second (parallel) undo finds no buy anymore
          const undone = await tx.transaction.updateMany({
            where: { id: input.transactionId, type: 0 },
            data: { type: 90 },
          })
          if (undone.count === 0) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Der Kauf wurde bereits storniert.",
            })
          }
          await tx.user.update({
            where: { id: transaction.userId },
            data: { balance: { increment: transaction.totalAmount } },
          })
          // the item price (or the deposit) went to the item's clearing-account (see buyItem / buyDeposit)
          if (transaction.clearingAccountId) {
            await tx.clearingAccount.update({
              where: { id: transaction.clearingAccountId },
              data: { balance: { decrement: transaction.amountWithoutFees ?? 0 } },
            })
          }
          for (const item of transaction.items) {
            // buys from before the markups were stored only have the link to their categories
            const markups =
              transaction.categoryFees.length > 0
                ? categoryFeesAsMarkups(transaction.categoryFees)
                : item.categories
            const fees = calculateFeesPerCategory(item.item.price, markups)
            for (const cat of fees.categories) {
              if (cat.clearingAccountId && cat.charges !== 0) {
                await tx.clearingAccount.update({
                  where: { id: cat.clearingAccountId },
                  data: { balance: { decrement: cat.charges } },
                })
              }
            }
          }
        })
      }
      else {
        // TODO!
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Diese Art von Transaktion kann nicht storniert werden.",
        })
      }
    })
})
