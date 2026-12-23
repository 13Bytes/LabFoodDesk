import { z } from "zod"
import { id } from "~/helper/zodTypes"

import {
  adminProcedure,
  createTRPCRouter,
  protectedProcedure,
} from "~/server/api/trpc"
import { getSales } from "~/server/helper/sales"
import {
  averageOverWindow,
  daysPerMonth,
  daysPerWeek,
  personalTitles,
  summarizeItems,
} from "~/server/helper/statistics"

// retractions are transfers with a negative amount, booked by the user who requested the money
const retractedFromUser = (userId: string) => ({
  type: 2,
  moneyDestinationUserId: userId,
  totalAmount: { lt: 0 },
  canceled: false,
})

export const userRouter = createTRPCRouter({
  getMe: protectedProcedure.query(({ ctx }) => {
    return ctx.prisma.user.findUnique({
      where: { id: ctx.session.user.id },
    })
  }),

  // money retracted from the user by someone else that they haven't seen yet
  getUnseenRetractionCount: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.prisma.user.findUniqueOrThrow({
      where: { id: ctx.session.user.id },
      select: { retractionsSeenAt: true },
    })
    return ctx.prisma.transaction.count({
      where: {
        ...retractedFromUser(ctx.session.user.id),
        ...(user.retractionsSeenAt && { createdAt: { gt: user.retractionsSeenAt } }),
      },
    })
  }),

  // seenUntil: creation date of the newest transaction shown to the user
  markRetractionsSeen: protectedProcedure
    .input(z.object({ seenUntil: z.date() }))
    .mutation(async ({ ctx, input }) => {
      const now = new Date()
      const seenUntil = input.seenUntil > now ? now : input.seenUntil
      // never move backwards, e.g. when an older tab reports in late
      await ctx.prisma.user.updateMany({
        where: {
          id: ctx.session.user.id,
          OR: [{ retractionsSeenAt: null }, { retractionsSeenAt: { lt: seenUntil } }],
        },
        data: { retractionsSeenAt: seenUntil },
      })
    }),

  getStats: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.prisma.user.findUniqueOrThrow({
      where: { id: ctx.session.user.id },
    })
    const { buys, deposits, soldItems } = await getSales(ctx.prisma)
    const isOwn = (entry: { userId: string }) => entry.userId === user.id
    const buyTransactions = buys.filter(isOwn)
    const ownDeposits = deposits.filter(isOwn)
    const procurementTransactions = await ctx.prisma.transaction.findMany({
      where: {
        moneyDestinationUserId: ctx.session.user.id,
        type: 3,
        canceled: false,
      },
    })
    const usersWithMoreMoney = await ctx.prisma.user.count({
      where: {
        balance: { gt: user.balance },
      },
    })
    const totalAmountBought = buyTransactions.reduce((acc, curr) => acc + curr.totalAmount, 0)
    const now = new Date()
    return {
      prepaidVolumePlacement: usersWithMoreMoney + 1,
      totalAmountBought,
      totalAmountProcured: procurementTransactions.reduce((acc, curr) => acc + curr.totalAmount, 0),
      averagePerWeek: averageOverWindow(buyTransactions, now, daysPerWeek),
      averagePerMonth: averageOverWindow(buyTransactions, now, daysPerMonth),
      depositPaid: ownDeposits.reduce((acc, curr) => acc + curr.totalAmount, 0),
      items: summarizeItems(soldItems.filter(isOwn), now).map(
        ({ revenue: _revenue, ...item }) => item,
      ),
      titles: personalTitles(
        user.id,
        soldItems,
        ownDeposits.map((deposit) => deposit.createdAt),
        now,
      ),
    }
  }),

  getUser: adminProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => {
      return ctx.prisma.user.findUnique({
        where: { id: input.id },
      })
    }),

  updateUser: adminProcedure
    .input(z.object({ id, allowOverdraw: z.boolean() }))
    .mutation(({ ctx, input }) => {
      return ctx.prisma.user.update({
        where: { id: input.id },
        data: { allowOverdraw: input.allowOverdraw },
      })
    }),

  getAllUsers: protectedProcedure.query(async ({ ctx }) => {
    return ctx.prisma.user.findMany({
      select: { name: true, id: true },
      orderBy: { name: "asc" },
    })
  }),

  getAllUsersWithAllowOverdraw: protectedProcedure.query(async ({ ctx }) => {
    return ctx.prisma.user.findMany({
      where: { allowOverdraw: true },
      select: { name: true, id: true },
      orderBy: { name: "asc" },
    })
  }),

  getAllBalances: protectedProcedure.query(async ({ ctx }) => {
    return ctx.prisma.user.findMany({
      select: { name: true, id: true, balance: true },
      orderBy: { name: "asc" },
    })
  }),

  getAllUsersDetailed: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.user.findMany({
      select: { name: true, id: true, is_admin: true, balance: true, allowOverdraw: true },
      orderBy: { name: "asc" },
    })
  }),
})
