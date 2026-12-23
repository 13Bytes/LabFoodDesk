import { TRPCError } from "@trpc/server"
import { validationSchema as clearingAccountValidationSchema } from "~/components/Forms/ClearingAccountForm"
import { id, idObj } from "~/helper/zodTypes"
import { sendMoneyFromClearingAccountSchema } from "~/pages/admin/clearingAccounts"
import {
  adminProcedure,
  createTRPCRouter,
  protectedProcedure
} from "~/server/api/trpc"

export const clearingAccountRouter = createTRPCRouter({
  getAll: protectedProcedure.query(({ ctx }) => {
    return ctx.prisma.clearingAccount.findMany()
  }),
  get: adminProcedure.input(idObj).query(async ({ ctx, input }) => {
    const account =  ctx.prisma.clearingAccount.findFirstOrThrow({ where: { id: input.id }})
    return account
  }),

  create: adminProcedure.input(clearingAccountValidationSchema).mutation(async ({ ctx, input }) => {
    const account = await ctx.prisma.clearingAccount.create({ data: input })
    return account
  }),
  delete: adminProcedure.input(idObj).mutation(async ({ ctx, input }) => {
    const account = await ctx.prisma.clearingAccount.findUniqueOrThrow({ where: { id: input.id }})
    // sums of decimals leave tiny remainders like 1e-16
    if(Math.abs(account.balance) >= 0.005){
      throw new TRPCError({code:"CONFLICT" , message: "Das Konto hat noch einen Saldo und kann nicht gelöscht werden."})
    } 
    else{
      await ctx.prisma.clearingAccount.delete({ where: { id: input.id }})
      return true
    }
  }),

  update: adminProcedure.input(clearingAccountValidationSchema.extend({id: id})).mutation(async ({ ctx, input }) => {
    const {id, ...data} = input
    const account = await ctx.prisma.clearingAccount.update({where: {id}, data })
    return account
  }),

  sendMoneyFromClearingAccount: adminProcedure
  .input(sendMoneyFromClearingAccountSchema)
  .mutation(async ({ ctx, input }) => {
    await ctx.prisma.clearingAccount.findUniqueOrThrow({
      where: { id: input.sourceClearingAccountId },
    })

    await ctx.prisma.$transaction(
      async (tx) => {
        // 1. Decrement amount from the sender.
        await tx.clearingAccount.update({
          data: {
            balance: {
              decrement: input.amount,
            },
          },
          where: {
            id: input.sourceClearingAccountId,
          },
        })
        // 2. Increment the recipient's balance
        await tx.user.update({
          data: {
            balance: {
              increment: input.amount,
            },
          },
          where: {
            id: input.destinationUserId,
          },
        })
        // 3. Create transaction
        await tx.transaction.create({
          data: {
            type: 3,
            totalAmount: input.amount,
            user: {connect: {id: ctx.session.user.id}},
            moneyDestination: {connect: {id: input.destinationUserId}},
            clearingAccount: {connect: {id: input.sourceClearingAccountId}},
            note: input.note,
          }
        })
      })
  }),
})
