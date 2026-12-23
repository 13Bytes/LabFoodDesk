import { Undo2, X } from "lucide-react"
import { useEffect, useRef, useState, useSyncExternalStore } from "react"

type ToastEntry = {
  id: number
  kind: "success" | "error"
  message: string
  undo?: () => Promise<unknown>
}

const MAX_TOASTS = 3
const SUCCESS_TIME = 3000
const UNDO_TIME = 6000
const NO_TOASTS: ToastEntry[] = []

let toasts: ToastEntry[] = NO_TOASTS
let nextId = 0
const listeners = new Set<() => void>()

const update = (newToasts: ToastEntry[]) => {
  toasts = newToasts
  listeners.forEach((listener) => listener())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const add = (entry: Omit<ToastEntry, "id">) =>
  update([...toasts, { ...entry, id: nextId++ }].slice(-MAX_TOASTS))
const dismiss = (id: number) => update(toasts.filter((entry) => entry.id !== id))

const errorText = (error: unknown) => {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : ""
  // failed input validation arrives as a JSON list of issues
  if (message.startsWith("[")) return "Bitte überprüfe deine Eingaben."
  return message || "Das hat nicht geklappt. Bitte versuche es erneut."
}

export const toast = {
  /** @param undo shows an undo-button; has to throw if undoing failed */
  success: (message: string, options?: { undo?: () => Promise<unknown> }) =>
    add({ kind: "success", message, undo: options?.undo }),
  /** stays until it is dismissed */
  error: (error: unknown) => {
    console.error(error)
    const message = errorText(error)
    if (toasts.some((entry) => entry.kind === "error" && entry.message === message)) return
    add({ kind: "error", message })
  },
}

/** Has to be rendered once, shows everything reported through `toast` */
export function Toaster() {
  const entries = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => NO_TOASTS,
  )
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const isOpen = container.matches(":popover-open")
    if (entries.length === 0) {
      if (isOpen) container.hidePopover()
      return
    }
    // the last opened element of the top layer is in front - so reopen to get in front of dialogs
    if (isOpen && document.querySelector("dialog[open]")) container.hidePopover()
    if (!container.matches(":popover-open")) container.showPopover()
  }, [entries])

  return (
    <div
      ref={containerRef}
      popover="manual"
      className="text-base-content pointer-events-none fixed inset-x-4 top-auto bottom-[calc(var(--bottom-nav)+0.75rem)] m-0 w-auto bg-transparent sm:left-auto sm:w-96 lg:right-6 lg:bottom-6"
    >
      <div className="flex flex-col gap-2 p-1">
        {entries.map((entry) => (
          <ToastCard key={entry.id} entry={entry} />
        ))}
      </div>
    </div>
  )
}

const ToastCard = ({ entry }: { entry: ToastEntry }) => {
  const [paused, setPaused] = useState(false)
  const [undoing, setUndoing] = useState(false)
  const isSuccess = entry.kind === "success"

  useEffect(() => {
    if (!isSuccess || paused || undoing) return
    const timer = setTimeout(() => dismiss(entry.id), entry.undo ? UNDO_TIME : SUCCESS_TIME)
    return () => clearTimeout(timer)
  }, [entry, isSuccess, paused, undoing])

  const handleUndo = async () => {
    setUndoing(true)
    try {
      await entry.undo?.()
      toast.success("Rückgängig gemacht")
    } catch (error) {
      toast.error(error)
    }
    dismiss(entry.id)
  }

  return (
    <div
      role={isSuccess ? "status" : "alert"}
      className="animate-toast-in rounded-box border-base-content/15 bg-neutral pointer-events-auto flex items-center gap-3 border py-2 pr-2 pl-4 shadow-xl"
      onPointerEnter={(e) => e.pointerType === "mouse" && setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={`h-7 w-7 shrink-0 ${isSuccess ? "text-success" : "text-error"}`}
      >
        <circle cx="12" cy="12" r="10" className="fill-current opacity-20" stroke="none" />
        <path
          pathLength={1}
          className="animate-draw"
          d={isSuccess ? "m7.5 12.5 3 3 6-6.5" : "M12 7.5v5.5M12 16.5v.01"}
        />
      </svg>
      <p className="min-w-0 flex-1 py-1 text-sm font-medium wrap-anywhere text-white">
        {entry.message}
      </p>
      {entry.undo && (
        <button
          type="button"
          className="btn btn-ghost btn-sm shrink-0 px-2 text-white"
          onClick={() => void handleUndo()}
          disabled={undoing}
        >
          {undoing ? (
            <span className="loading loading-xs loading-spinner" />
          ) : (
            <Undo2 className="h-4 w-4" />
          )}
          Rückgängig
        </button>
      )}
      {!entry.undo && (
        <button
          type="button"
          className="btn btn-square btn-ghost btn-sm shrink-0"
          onClick={() => dismiss(entry.id)}
          aria-label="Meldung schließen"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
