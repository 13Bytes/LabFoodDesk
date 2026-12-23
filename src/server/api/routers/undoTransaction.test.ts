import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3"
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { PrismaClient } from "~/generated/prisma/client"

// the global prisma-client and the login aren't used here
vi.mock("~/server/db", () => ({ prisma: {} }))
vi.mock("~/env.mjs", () => ({ env: {} }))
vi.mock("~/server/auth", () => ({ getServerAuthSession: () => null }))

const dir = mkdtempSync(path.join(tmpdir(), "labeats-test-"))
const file = path.join(dir, "test.sqlite")
let prisma: PrismaClient

beforeAll(async () => {
  const database = new DatabaseSync(file)
  for (const entry of readdirSync("prisma/migrations", { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))) {
    database.exec(readFileSync(path.join("prisma/migrations", entry.name, "migration.sql"), "utf8"))
  }
  database.close()

  prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${file}` }) })
  await prisma.user.create({ data: { id: "user", name: "User", balance: 10 } })
  await prisma.clearingAccount.createMany({
    data: [
      { id: "main", name: "Main" },
      { id: "fees", name: "Fees" },
    ],
  })
  await prisma.category.create({
    data: {
      id: "drinks",
      name: "Drinks",
      markupFixed: 0.1,
      markupDestination: { connect: { id: "fees" } },
    },
  })
  await prisma.item.create({
    data: {
      id: "mate",
      canonicalItemId: "mate",
      name: "Mate",
      price: 1,
      account: { connect: { id: "main" } },
      categories: { connect: { id: "drinks" } },
    },
  })
})

afterAll(async () => {
  await prisma.$disconnect()
  rmSync(dir, { recursive: true })
})

const balances = async () => {
  const accounts = await prisma.clearingAccount.findMany({ orderBy: { id: "asc" } })
  const user = await prisma.user.findUniqueOrThrow({ where: { id: "user" } })
  return [user, ...accounts].map(({ balance }) => +balance.toFixed(6) || 0) // no -0
}

it("takes back price and fees of every piece, also after later buys and changed markups", async () => {
  const { buyItem } = await import("./items")
  const { transactionRouter } = await import("./transactions")
  const session = { user: { id: "user", is_admin: false }, expires: "" }
  const caller = transactionRouter.createCaller({ session, prisma } as never)

  const ids = await buyItem(prisma, "mate", "user", undefined, 3)
  expect(ids).toHaveLength(3)
  expect(await balances()).toEqual([6.7, 0.3, 3]) // user, fees, main

  await prisma.category.update({ where: { id: "drinks" }, data: { markupFixed: 5 } })
  for (const transactionId of ids) await caller.undoTransaction({ transactionId })
  expect(await balances()).toEqual([10, 0, 0])

  await expect(caller.undoTransaction({ transactionId: ids[0]! })).rejects.toThrow()
  expect(await balances()).toEqual([10, 0, 0])
})

it("takes back the booked fees when a settled group order is reverted after its categories changed", async () => {
  const { grouporderRouter } = await import("./groupOrders")
  const session = { user: { id: "user", is_admin: true }, expires: "" }
  const caller = grouporderRouter.createCaller({ session, prisma } as never)

  const markupDestination = { connect: { id: "fees" } }
  await prisma.category.create({
    data: { id: "oven", name: "Oven", markupFixed: 0.5, markupDestination },
  })
  await prisma.category.create({
    data: { id: "tip", name: "Tip", markupPercentage: 10, markupDestination },
  })
  // the items don't share their categories
  await prisma.procurementItem.create({
    data: { id: "pizza", name: "Pizza", categories: { connect: { id: "oven" } } },
  })
  await prisma.procurementItem.create({
    data: { id: "pasta", name: "Pasta", categories: { connect: [{ id: "oven" }, { id: "tip" }] } },
  })
  await prisma.user.create({ data: { id: "shopper", name: "Shopper" } })
  await prisma.groupOrder.create({
    data: {
      id: "group",
      name: "Group",
      status: 5,
      ordersCloseAt: new Date(),
      procurementWishes: {
        create: {
          id: "wish",
          user: { connect: { id: "user" } },
          items: { connect: [{ id: "pizza" }, { id: "pasta" }] },
        },
      },
    },
  })
  const before = await balances()

  const items = [
    { id: "pizza", price: 4 },
    { id: "pasta", price: 2 },
  ]
  await caller.close({
    groupId: "group",
    destination: "shopper",
    expectedTotal: 6,
    split: [{ user: "user", procurementWishs: [{ id: "wish", items }] }],
  })
  // 6 + 2 * 0.5 + 10% of 2
  expect(await balances()).toEqual([before[0]! - 7.2, before[1]! + 1.2, before[2]])

  await prisma.category.update({
    where: { id: "oven" },
    data: { markupFixed: 5, procurementItems: { set: [] } },
  })
  await caller.revertClosed({ groupId: "group" })
  expect(await balances()).toEqual(before)
})

it("keeps the public statistics anonymous and leaves out undone buys", async () => {
  const { buyItem } = await import("./items")
  const { transactionRouter } = await import("./transactions")
  const session = { user: { id: "shopper", is_admin: false }, expires: "" }
  const caller = transactionRouter.createCaller({ session, prisma } as never)
  const before = await caller.getLabStats()

  await prisma.user.update({ where: { id: "shopper" }, data: { allowOverdraw: true } })
  const [undone] = await buyItem(prisma, "mate", "shopper", undefined, 2)
  await caller.undoTransaction({ transactionId: undone! })

  const stats = await caller.getLabStats()
  expect(stats.itemsSold).toBe(before.itemsSold + 1)
  expect(stats.items.find((item) => item.key === "mate")).toMatchObject({
    count: 1,
    lastSoldDaysAgo: 0,
  })
  expect(JSON.stringify(stats)).not.toMatch(/shopper|user|revenue|amount|createdAt/i)
  await expect(caller.getAdminStats()).rejects.toThrow()
})
