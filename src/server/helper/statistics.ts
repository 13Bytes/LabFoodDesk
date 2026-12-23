const dayInMs = 24 * 60 * 60 * 1000
export const daysPerWeek = 7
export const daysPerMonth = 365.25 / 12

/**
 * deposits are booked as normal buys (type 0) without items, see buyDeposit
 */
export const isDepositTransaction = (transaction: { note: string | null }) =>
  transaction.note?.startsWith("Pfand: ") ?? false

/**
 * @returns the average amount per period since the first booking (at least one full period)
 */
export const averagePerPeriod = (
  total: number,
  since: Date | undefined,
  now: Date,
  periodDays: number,
) => {
  if (!since) {
    return 0
  }
  const spanDays = Math.max(periodDays, (now.getTime() - since.getTime()) / dayInMs)
  return (total / spanDays) * periodDays
}

export const averageWindowWeeks = 12

/**
 * @returns the start for averages: the later of the first booking and the begin of the window
 */
export const averageWindowStart = (firstAt: Date | undefined, now: Date) => {
  if (!firstAt) {
    return undefined
  }
  const windowStart = daysAgo(now, averageWindowWeeks * daysPerWeek)
  return firstAt > windowStart ? firstAt : windowStart
}

/**
 * @returns the average amount per period within the window, see averageWindowStart
 */
export const averageOverWindow = (
  bookings: { totalAmount: number; createdAt: Date }[],
  now: Date,
  periodDays: number,
) => {
  const firstAt = bookings.reduce<Date | undefined>(
    (first, booking) => (!first || booking.createdAt < first ? booking.createdAt : first),
    undefined,
  )
  const since = averageWindowStart(firstAt, now)
  if (!since) {
    return 0
  }
  return averagePerPeriod(sumSince(bookings, since), since, now, periodDays)
}

export const sumSince = (bookings: { totalAmount: number; createdAt: Date }[], since: Date) =>
  bookings
    .filter((booking) => booking.createdAt >= since)
    .reduce((acc, booking) => acc + booking.totalAmount, 0)

export const daysAgo = (now: Date, days: number) => new Date(now.getTime() - days * dayInMs)

export type SoldItem = {
  key: string
  name: string
  userId: string
  createdAt: Date
  /** ordered in a group order */
  groupOrder: boolean
  /** without category-markup */
  revenue: number
}

// the server may run in UTC, but hours and days are meant as seen in the lab. sv-SE: "2026-10-18 14:05"
const berlinFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

/** Calendar values in Berlin. `day` and `week` (starting on Monday) are consecutive numbers */
export const berlinTime = (date: Date) => {
  const text = berlinFormat.format(date)
  const isoDay = text.slice(0, 10)
  const day = Date.parse(isoDay) / dayInMs
  return {
    isoDay,
    time: text.slice(11),
    hour: Number(text.slice(11, 13)),
    day,
    week: Math.floor((day + 3) / 7),
    weekday: (day + 4) % 7, // 0 = sunday, like Date.getDay()
  }
}

export const groupBy = <T, K>(entries: T[], getKey: (entry: T) => K) => {
  const groups = new Map<K, T[]>()
  for (const entry of entries) {
    const key = getKey(entry)
    const group = groups.get(key)
    if (group) group.push(entry)
    else groups.set(key, [entry])
  }
  return groups
}

/** The group with the most entries, the first one on a tie */
const largestGroup = <T, K>(groups: Map<K, T[]>) =>
  [...groups].reduce<[K, T[]] | undefined>(
    (largest, group) => (!largest || group[1].length > largest[1].length ? group : largest),
    undefined,
  )

/**
 * One entry per item, most sold first. Name and kind are taken from the last sale, as items are versioned.
 * @param sold ordered from old to new
 */
export const summarizeItems = (sold: SoldItem[], now: Date) => {
  const today = berlinTime(now).day
  return [...groupBy(sold, (item) => item.key)]
    .map(([key, sales]) => {
      const last = sales[sales.length - 1]!
      return {
        key,
        name: last.name,
        groupOrder: last.groupOrder,
        count: sales.length,
        averagePerWeek: averageOverWindow(
          sales.map(({ createdAt }) => ({ createdAt, totalAmount: 1 })),
          now,
          daysPerWeek,
        ),
        // only the day: the exact time would tell who bought it
        lastSoldDaysAgo: Math.max(0, today - berlinTime(last.createdAt).day),
        revenue: sales.reduce((sum, sale) => sum + sale.revenue, 0),
      }
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "de"))
}

/** When something is bought. Without group orders: these are all booked at once when they are settled */
export const timeHabits = (sold: SoldItem[]) => {
  const times = sold.filter((item) => !item.groupOrder).map((item) => berlinTime(item.createdAt))
  const perHour = Array.from({ length: 24 }, () => 0)
  times.forEach(({ hour }) => perHour[hour]!++)
  const busiestDay = largestGroup(groupBy(times, ({ isoDay }) => isoDay))
  // the night goes on after midnight, so 03:00 is later than 23:00
  const latest = times
    .filter(({ hour }) => isNight(hour))
    .map(({ hour, time }) => ({ time, order: (hour < 12 ? "1" : "0") + time }))
    .reduce<{ time: string; order: string } | undefined>(
      (max, night) => (!max || night.order > max.order ? night : max),
      undefined,
    )
  return {
    perHour,
    busiestWeekday: largestGroup(groupBy(times, ({ weekday }) => weekday))?.[0],
    busiestDay: busiestDay && { isoDay: busiestDay[0], count: busiestDay[1].length },
    latestNightTime: latest?.time,
  }
}

const isNight = (hour: number) => hour >= 22 || hour < 5

const longestStreak = (weeks: number[]) => {
  let longest = 0
  let current = 0
  let previous: number | undefined
  for (const week of [...new Set(weeks)].sort((a, b) => a - b)) {
    current = previous !== undefined && week === previous + 1 ? current + 1 : 1
    longest = Math.max(longest, current)
    previous = week
  }
  return longest
}

const SHELF_WARMER_DAYS = 7
const MIN_RISING_SALES = 3

/** @param onSale keys of the items that can currently be bought */
export const itemCuriosities = (sold: SoldItem[], onSale: Set<string>, now: Date) => {
  const items = summarizeItems(sold, now)
  const salesByKey = groupBy(sold, (item) => item.key)

  // items that never sold are left out: it's unknown since when they are offered
  const shelfWarmer = items
    .filter((item) => onSale.has(item.key) && item.lastSoldDaysAgo >= SHELF_WARMER_DAYS)
    .sort((a, b) => b.lastSoldDaysAgo - a.lastSoldDaysAgo)[0]

  const evergreen = items
    .map(({ key, name }) => ({
      name,
      weeks: longestStreak(salesByKey.get(key)!.map((sale) => berlinTime(sale.createdAt).week)),
    }))
    .sort((a, b) => b.weeks - a.weeks)[0]

  const weekAgo = daysAgo(now, 7)
  const fiveWeeksAgo = daysAgo(now, 35)
  const rising = items
    .map(({ key, name }) => {
      const sales = salesByKey.get(key)!
      const count = sales.filter((sale) => sale.createdAt >= weekAgo).length
      const before = sales.filter(
        (sale) => sale.createdAt >= fiveWeeksAgo && sale.createdAt < weekAgo,
      ).length
      return { name, count, averageBefore: before / 4 }
    })
    .filter((item) => item.count >= MIN_RISING_SALES && item.count > item.averageBefore)
    .sort((a, b) => b.count - b.averageBefore - (a.count - a.averageBefore))[0]

  return {
    shelfWarmer: shelfWarmer && {
      name: shelfWarmer.name,
      daysAgo: shelfWarmer.lastSoldDaysAgo,
    },
    evergreen: evergreen && evergreen.weeks >= 2 ? evergreen : undefined,
    rising,
  }
}

/** Several pieces bought at once are separate bookings, but only one purchase */
const countPurchases = (dates: Date[]) =>
  new Set(dates.map((date) => Math.floor(date.getTime() / 60_000))).size

const MONARCH_MIN = 10

/**
 * Funny titles of one user, with the progress towards them
 * @param sold sales of all users
 */
export const personalTitles = (
  userId: string,
  sold: SoldItem[],
  depositDates: Date[],
  now: Date,
) => {
  const own = sold.filter((item) => item.userId === userId)
  // group orders are booked when they are settled, so they say nothing about the time of the user
  const ownTimes = own
    .filter((item) => !item.groupOrder)
    .map(({ createdAt }) => ({ createdAt, ...berlinTime(createdAt) }))
  const purchasesAt = (matches: (hour: number) => boolean) =>
    countPurchases(ownTimes.filter(({ hour }) => matches(hour)).map(({ createdAt }) => createdAt))
  const currentWeek = berlinTime(now).week

  const mostBought = [...groupBy(sold, (item) => item.key).values()]
    .map((sales) => {
      const counts = [...groupBy(sales, (sale) => sale.userId)]
      const count = counts.find(([id]) => id === userId)?.[1].length ?? 0
      return {
        name: sales[sales.length - 1]!.name,
        count,
        leading: counts.every(([, others]) => others.length <= count),
      }
    })
    .sort((a, b) => b.count - a.count)
  const monarchOf = mostBought.find((item) => item.leading && item.count >= MONARCH_MIN)

  const byProgress = [
    { key: "nightOwl", current: purchasesAt(isNight), target: 5 },
    { key: "earlyBird", current: purchasesAt((hour) => hour >= 5 && hour < 8), target: 5 },
    {
      key: "regular",
      current: new Set(
        own
          .map((item) => berlinTime(item.createdAt).week)
          .filter((week) => week > currentWeek - 12),
      ).size,
      target: 8,
    },
    { key: "explorer", current: new Set(own.map((item) => item.key)).size, target: 10 },
    { key: "deposit", current: countPurchases(depositDates), target: 5 },
  ] as const
  return [
    ...byProgress.map((title) => ({ ...title, earned: title.current >= title.target })),
    {
      key: "monarch" as const,
      current: monarchOf?.count ?? mostBought[0]?.count ?? 0,
      target: MONARCH_MIN,
      earned: !!monarchOf,
      itemName: monarchOf?.name,
    },
  ]
}

/** Sums of the last `months` calendar months, the oldest first */
export const sumPerMonth = (
  bookings: { totalAmount: number; createdAt: Date }[],
  months: number,
  now: Date,
) => {
  const [year, month] = berlinTime(now).isoDay.split("-").map(Number) as [number, number]
  const sums = new Map(
    Array.from({ length: months }, (_, index) => [
      new Date(Date.UTC(year, month - months + index)).toISOString().slice(0, 7),
      0,
    ]),
  )
  for (const { createdAt, totalAmount } of bookings) {
    const key = berlinTime(createdAt).isoDay.slice(0, 7)
    const sum = sums.get(key)
    if (sum !== undefined) sums.set(key, sum + totalAmount)
  }
  return [...sums].map(([month, total]) => ({ month, total }))
}
