import { ChevronLeft, ChevronRight } from "lucide-react"

export function Pagination(props: {
  page: number
  maxPage: number | undefined
  setPage: React.Dispatch<React.SetStateAction<number>>
  fetchNextPage?: () => Promise<unknown>
}) {
  const { page, maxPage, setPage, fetchNextPage } = props
  const nextDisabled = maxPage === undefined || page >= maxPage
  // nothing to flip through
  if (page === 0 && nextDisabled) return null

  return (
    <nav aria-label="Seiten" className="flex items-center justify-center gap-3">
      <button
        type="button"
        className="btn btn-square btn-ghost"
        onClick={() => setPage((prev) => prev - 1)}
        disabled={page < 1}
        aria-label="Vorherige Seite"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <span className="text-sm font-medium tabular-nums">Seite {page + 1}</span>
      <button
        type="button"
        className="btn btn-square btn-ghost"
        onClick={() => {
          void fetchNextPage?.()
          setPage((prev) => prev + 1)
        }}
        disabled={nextDisabled}
        aria-label="Nächste Seite"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </nav>
  )
}
