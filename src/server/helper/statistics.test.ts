import { describe, expect, it } from "vitest"
import {
  averageOverWindow,
  averagePerPeriod,
  berlinTime,
  daysAgo,
  isDepositTransaction,
  itemCuriosities,
  personalTitles,
  type SoldItem,
  summarizeItems,
  sumPerMonth,
  sumSince,
  timeHabits,
} from "~/server/helper/statistics"

const now = new Date("2026-10-18T12:00:00Z")

describe("isDepositTransaction", () => {
  it("detects deposit buys by their note", () => {
    expect(isDepositTransaction({ note: "Pfand: Club Mate" })).toBe(true)
    expect(isDepositTransaction({ note: "Danke" })).toBe(false)
    expect(isDepositTransaction({ note: null })).toBe(false)
  })
})

describe("averagePerPeriod", () => {
  it("divides by the time since the first booking", () => {
    expect(averagePerPeriod(40, daysAgo(now, 28), now, 7)).toBeCloseTo(10)
  })

  it("counts at least one full period", () => {
    expect(averagePerPeriod(12, daysAgo(now, 2), now, 7)).toBeCloseTo(12)
  })

  it("is 0 without bookings", () => {
    expect(averagePerPeriod(0, undefined, now, 7)).toBe(0)
  })
})

describe("averageOverWindow", () => {
  it("only uses the last 12 weeks", () => {
    const bookings = [
      { totalAmount: 100, createdAt: daysAgo(now, 200) },
      { totalAmount: 24, createdAt: daysAgo(now, 30) },
    ]
    expect(averageOverWindow(bookings, now, 7)).toBeCloseTo(2)
  })

  it("starts at the first booking when it is within the window", () => {
    const bookings = [{ totalAmount: 6, createdAt: daysAgo(now, 21) }]
    expect(averageOverWindow(bookings, now, 7)).toBeCloseTo(2)
  })

  it("is 0 without bookings", () => {
    expect(averageOverWindow([], now, 7)).toBe(0)
  })
})

const sold = (key: string, createdAt: Date, more: Partial<SoldItem> = {}): SoldItem => ({
  key,
  name: key,
  userId: "me",
  createdAt,
  groupOrder: false,
  revenue: 1,
  ...more,
})
const times = <T>(count: number, create: (index: number) => T) =>
  Array.from({ length: count }, (_, index) => create(index))

describe("berlinTime", () => {
  it("uses the day and hour in Berlin, in summer and winter", () => {
    expect(berlinTime(new Date("2026-07-15T22:30:00Z"))).toMatchObject({
      isoDay: "2026-07-16",
      time: "00:30",
      hour: 0,
      weekday: 4,
    })
    expect(berlinTime(new Date("2026-01-15T22:30:00Z"))).toMatchObject({
      isoDay: "2026-01-15",
      time: "23:30",
      hour: 23,
    })
  })
  it("starts weeks on monday", () => {
    const [sunday, monday, nextSunday] = ["2026-10-18", "2026-10-19", "2026-10-25"].map(
      (day) => berlinTime(new Date(`${day}T12:00:00Z`)).week,
    )
    expect(monday).toBe(sunday! + 1)
    expect(nextSunday).toBe(monday)
  })
})

describe("summarizeItems", () => {
  it("groups renamed items, sorts by count and averages from the first sale within the window", () => {
    const items = summarizeItems(
      [
        sold("old", daysAgo(now, 300), { name: "Mate", revenue: 2 }),
        ...times(6, () => sold("new", daysAgo(now, 21))),
        ...times(12, () => sold("old", daysAgo(now, 10), { name: "Club Mate" })),
      ],
      now,
    )
    expect(items).toEqual([
      {
        key: "old",
        name: "Club Mate",
        groupOrder: false,
        count: 13,
        averagePerWeek: 1,
        lastSoldDaysAgo: 10,
        revenue: 14,
      },
      {
        key: "new",
        name: "new",
        groupOrder: false,
        count: 6,
        averagePerWeek: 2,
        lastSoldDaysAgo: 21,
        revenue: 6,
      },
    ])
  })
})

describe("timeHabits", () => {
  it("finds the busiest times and the latest night, without group orders", () => {
    const habits = timeHabits([
      sold("a", new Date("2026-01-12T22:30:00Z")), // monday 23:30
      sold("a", new Date("2026-01-14T02:15:00Z")), // wednesday 03:15
      sold("a", new Date("2026-01-14T11:00:00Z")), // wednesday 12:00
      ...times(9, () => sold("b", new Date("2026-01-16T03:59:00Z"), { groupOrder: true })),
    ])
    expect(habits.perHour.reduce((a, b) => a + b)).toBe(3)
    expect(habits.perHour[12]).toBe(1)
    expect(habits).toMatchObject({
      busiestWeekday: 3,
      busiestDay: { isoDay: "2026-01-14", count: 2 },
      latestNightTime: "03:15",
    })
  })
  it("copes without sales", () => {
    expect(timeHabits([])).toMatchObject({
      busiestWeekday: undefined,
      busiestDay: undefined,
      latestNightTime: undefined,
    })
  })
})

describe("itemCuriosities", () => {
  it("finds shelf warmer, evergreen and rising item", () => {
    const sales = [
      sold("gone", daysAgo(now, 200)),
      ...times(4, (week) => sold("warm", daysAgo(now, 60 - week * 7))),
      sold("gap", daysAgo(now, 28)),
      sold("gap", daysAgo(now, 14)),
      ...times(4, () => sold("steady", daysAgo(now, 10))),
      ...times(4, () => sold("steady", daysAgo(now, 1))),
      ...times(4, () => sold("rising", daysAgo(now, 1))),
    ]
    expect(itemCuriosities(sales, new Set(["warm", "gap", "steady", "rising"]), now)).toEqual({
      shelfWarmer: { name: "warm", daysAgo: 39 },
      evergreen: { name: "warm", weeks: 4 },
      rising: { name: "rising", count: 4, averageBefore: 0 },
    })
    expect(itemCuriosities([], new Set(), now)).toEqual({})
  })
})

describe("personalTitles", () => {
  const titles = (sales: SoldItem[], deposits: Date[] = []) =>
    Object.fromEntries(
      personalTitles("me", sales, deposits, now).map((title) => [title.key, title]),
    )
  const night = (day: number) => new Date(`2026-10-0${day}T23:00:00Z`)

  it("counts several pieces bought at once as one purchase", () => {
    expect(titles(times(5, () => sold("a", night(1)))).nightOwl).toMatchObject({
      current: 1,
      earned: false,
    })
    expect(titles(times(5, (i) => sold("a", night(i + 1)))).nightOwl).toMatchObject({
      current: 5,
      earned: true,
    })
    expect(
      titles(
        [],
        times(5, (i) => night(i + 1)),
      ).deposit,
    ).toMatchObject({ earned: true })
  })
  it("needs 8 of the last 12 weeks for a regular", () => {
    const weekly = (count: number) => times(count, (i) => sold("a", daysAgo(now, i * 7)))
    expect(titles(weekly(7)).regular).toMatchObject({ current: 7, earned: false })
    expect(titles(weekly(20)).regular).toMatchObject({ current: 12, earned: true })
  })
  it("makes the user who bought the most of an item its monarch, shared on a tie", () => {
    const mine = times(10, () => sold("Mate", now))
    const others = (count: number) => times(count, () => sold("Mate", now, { userId: "other" }))
    expect(titles([...mine, ...others(10)]).monarch).toMatchObject({
      earned: true,
      itemName: "Mate",
    })
    expect(titles([...mine, ...others(11)]).monarch).toMatchObject({
      earned: false,
      itemName: undefined,
    })
    expect(titles(mine.slice(1)).monarch).toMatchObject({ current: 9, earned: false })
  })
})

describe("sumPerMonth", () => {
  it("lists the last months, also across the year and by the date in Berlin", () => {
    const january = new Date("2026-01-10T12:00:00Z")
    const bookings = [
      { totalAmount: 1, createdAt: new Date("2025-10-31T22:00:00Z") },
      { totalAmount: 2, createdAt: new Date("2025-10-31T23:30:00Z") }, // already november
      { totalAmount: 4, createdAt: january },
    ]
    expect(sumPerMonth(bookings, 3, january)).toEqual([
      { month: "2025-11", total: 2 },
      { month: "2025-12", total: 0 },
      { month: "2026-01", total: 4 },
    ])
  })
})

describe("sumSince", () => {
  it("only sums bookings from the given date on", () => {
    const bookings = [
      { totalAmount: 5, createdAt: daysAgo(now, 10) },
      { totalAmount: 2, createdAt: daysAgo(now, 3) },
      { totalAmount: 1, createdAt: now },
    ]
    expect(sumSince(bookings, daysAgo(now, 7))).toBe(3)
  })
})
