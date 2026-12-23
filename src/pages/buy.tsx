import { type NextPage } from "next"
import { useMemo, useState, useSyncExternalStore } from "react"
import { ArrowUpDown, Check, Package, Search, X } from "lucide-react"
import BuyItemCard from "~/components/General/BuyItemCard"
import EmptyState from "~/components/General/EmptyState"
import PageHeader from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import { useBuyItem } from "~/helper/useBuyItem"
import { api } from "~/utils/api"

type SortMode = "recent" | "alphabetic" | "mostBought"

const SORT_MODE_STORAGE_KEY = "buyPageSortMode"
const SORT_MODE_STORAGE_EVENT = "buyPageSortModeChange"
const sortModes: SortMode[] = ["recent", "alphabetic", "mostBought"]

const isSortMode = (value: string | null): value is SortMode => {
  return sortModes.includes(value as SortMode)
}

const getStoredSortMode = (): SortMode => {
  if (typeof window === "undefined") {
    return "recent"
  }

  const storedSortMode = window.localStorage.getItem(SORT_MODE_STORAGE_KEY)
  return isSortMode(storedSortMode) ? storedSortMode : "recent"
}

const subscribeToSortMode = (onStoreChange: () => void) => {
  window.addEventListener("storage", onStoreChange)
  window.addEventListener(SORT_MODE_STORAGE_EVENT, onStoreChange)

  return () => {
    window.removeEventListener("storage", onStoreChange)
    window.removeEventListener(SORT_MODE_STORAGE_EVENT, onStoreChange)
  }
}

const CATEGORY_FILTER_STORAGE_KEY_PREFIX = "buyPageCategoryFilter:"

type CategoryOverrides = { [index: string]: boolean }

const parseCategoryOverrides = (value: string | null): CategoryOverrides => {
  if (!value) {
    return {}
  }

  try {
    const parsed: unknown = JSON.parse(value)
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return {}
    }
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, boolean] => typeof entry[1] === "boolean",
      ),
    )
  } catch {
    return {}
  }
}

const BuyPage: NextPage = () => {
  const allItemsRequest = api.item.getBuyable.useQuery()
  const allCategoriesRequest = api.category.getAll.useQuery()
  const userDataRequest = api.user.getMe.useQuery()
  const { buyItem, buyDeposit } = useBuyItem()
  const [searchString, setSearchString] = useState("")
  const sortMode = useSyncExternalStore(subscribeToSortMode, getStoredSortMode, () => "recent")
  // category filter is remembered per user (in this browser)
  const categoryFilterStorageKey = userDataRequest.data?.id
    ? CATEGORY_FILTER_STORAGE_KEY_PREFIX + userDataRequest.data.id
    : null
  const storedCategoryOverrides = useSyncExternalStore(
    subscribeToSortMode,
    () => (categoryFilterStorageKey ? window.localStorage.getItem(categoryFilterStorageKey) : null),
    () => null,
  )
  const categoryOverrides = useMemo(
    () => parseCategoryOverrides(storedCategoryOverrides),
    [storedCategoryOverrides],
  )
  const setCategoryOverrides = (
    update: CategoryOverrides | ((current: CategoryOverrides) => CategoryOverrides),
  ) => {
    if (!categoryFilterStorageKey) {
      return
    }
    const newOverrides = typeof update === "function" ? update(categoryOverrides) : update
    window.localStorage.setItem(categoryFilterStorageKey, JSON.stringify(newOverrides))
    window.dispatchEvent(new Event(SORT_MODE_STORAGE_EVENT))
  }

  const handleSortModeChange = (newSortMode: SortMode) => {
    window.localStorage.setItem(SORT_MODE_STORAGE_KEY, newSortMode)
    window.dispatchEvent(new Event(SORT_MODE_STORAGE_EVENT))
  }

  const allRelevantCategories = allCategoriesRequest.data?.filter((category) => {
    // filter out categories that are not relevant for the buy page (e.g. group orders)
    return category.items.filter((item) => !item.for_grouporders).length > 0
  })

  const defaultDisplayCategories: { [index: string]: boolean } = {}
  allRelevantCategories?.forEach((category) => {
    defaultDisplayCategories[category.id] = category.defaultUnfoldedDisplay
  })

  const displayCategories = {
    ...defaultDisplayCategories,
    ...categoryOverrides,
  }

  const displayedItems = allItemsRequest.data
    ?.filter((item) => {
      const categoryShown = item.categories.some(
        (category) => displayCategories[category.id] == true,
      )
      const searchShown = item.name.toLowerCase().includes(searchString.toLowerCase())
      return categoryShown && searchShown
    })
    .sort((a, b) => {
      const nameComparison = a.name.toLowerCase().localeCompare(b.name.toLowerCase())

      if (sortMode === "alphabetic") {
        return nameComparison
      } else if (sortMode === "mostBought") {
        if (a.userOrderCount !== b.userOrderCount) {
          return b.userOrderCount - a.userOrderCount
        }
        return nameComparison
      } else {
        const aLastBoughtAt = a.userLastBoughtAt?.getTime() ?? 0
        const bLastBoughtAt = b.userLastBoughtAt?.getTime() ?? 0
        if (aLastBoughtAt !== bLastBoughtAt) {
          return bLastBoughtAt - aLastBoughtAt
        }
        return nameComparison
      }
    })

  const shownCategories = allRelevantCategories?.filter((category) => category.is_active) ?? []
  const allCategoriesSelected = shownCategories.every((category) => displayCategories[category.id])

  const toggleAllCategories = () =>
    setCategoryOverrides(
      Object.fromEntries(
        (allRelevantCategories ?? []).map((category) => [category.id, !allCategoriesSelected]),
      ),
    )

  const gridClasses =
    "grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"

  return (
    <RegularPage>
      <PageHeader title="Kaufen" />

      <section aria-label="Suche und Filter" className="space-y-3">
        <div className="flex gap-2">
          <label className="input min-w-0 flex-1">
            <Search className="text-base-content/70 h-4 w-4 shrink-0" />
            <input
              type="text"
              className="min-w-0 grow"
              placeholder="Produkt suchen"
              aria-label="Produkt suchen"
              value={searchString}
              onChange={(e) => setSearchString(e.target.value)}
            />
            {searchString && (
              <button
                type="button"
                onClick={() => setSearchString("")}
                className="cursor-pointer p-1"
                aria-label="Suche leeren"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>
          <label className="select w-40 shrink-0 sm:w-60">
            <ArrowUpDown className="text-base-content/70 hidden h-4 w-4 shrink-0 sm:block" />
            <select
              aria-label="Sortierung"
              value={sortMode}
              onChange={(e) => handleSortModeChange(e.target.value as SortMode)}
            >
              <option value="recent">Zuletzt gekauft</option>
              <option value="alphabetic">Alphabetisch</option>
              <option value="mostBought">AI (activity indicator)</option>
            </select>
          </label>
        </div>

        {/* one scrollable line on phones, so the products stay in view */}
        <div className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {shownCategories.length > 1 && (
            <button
              type="button"
              onClick={toggleAllCategories}
              className="btn btn-ghost btn-sm shrink-0 rounded-full"
            >
              {allCategoriesSelected ? "Keine" : "Alle"}
            </button>
          )}
          {shownCategories.map((category) => {
            const isSelected = displayCategories[category.id] === true
            const itemCount = category.items.filter(
              (item) => !item.for_grouporders && item.is_active,
            ).length

            return (
              <button
                type="button"
                key={category.id}
                aria-pressed={isSelected}
                className={`btn btn-sm shrink-0 rounded-full font-medium ${
                  isSelected
                    ? "border-primary/60 bg-primary/20 text-white"
                    : "btn-outline border-base-content/25"
                }`}
                onClick={() =>
                  setCategoryOverrides((current) => ({ ...current, [category.id]: !isSelected }))
                }
              >
                {isSelected && <Check className="h-3.5 w-3.5" />}
                {category.name}
                <span className="text-xs tabular-nums opacity-80">{itemCount}</span>
              </button>
            )
          })}
        </div>
      </section>

      {allItemsRequest.isLoading && (
        <div className={gridClasses} role="status" aria-label="Produkte werden geladen">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="skeleton h-28 sm:h-40" />
          ))}
        </div>
      )}

      {displayedItems?.length === 0 && (
        <EmptyState icon={Package} title="Keine Produkte gefunden">
          {searchString
            ? `Es gibt nichts Passendes zu „${searchString}“ in den gewählten Kategorien.`
            : "Wähle oben mindestens eine Kategorie aus."}
        </EmptyState>
      )}

      {displayedItems && displayedItems.length > 0 && (
        <div className={gridClasses}>
          {displayedItems.map((item) => (
            <BuyItemCard
              key={item.id}
              item={item}
              buyAction={(_id, quantity) => buyItem(item, quantity)}
              buyDepositAction={(_id, quantity) => buyDeposit(item, quantity)}
              userBalance={userDataRequest.data?.balance}
            />
          ))}
        </div>
      )}
    </RegularPage>
  )
}

export default BuyPage
