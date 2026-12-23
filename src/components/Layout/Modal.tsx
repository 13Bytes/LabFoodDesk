import { X } from "lucide-react"
import { type ReactNode, useEffect, useId, useRef } from "react"

interface Props {
  children: ReactNode
  open: boolean
  setOpen: (open: false) => void
  title?: string
  className?: string
  closeFunctionCall?: () => void
}

/** Dialog in the middle of the screen, on phones attached to its bottom */
export default function Modal({
  children,
  open,
  setOpen,
  title,
  className = "",
  closeFunctionCall,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className="modal modal-bottom sm:modal-middle"
      aria-labelledby={title ? titleId : undefined}
      // also covers the escape key
      onClose={() => {
        setOpen(false)
        closeFunctionCall?.()
      }}
    >
      <div
        className={`modal-box border-base-content/10 border pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6 ${className}`}
      >
        <form method="dialog">
          <button
            className="btn btn-circle btn-ghost btn-sm absolute top-3 right-3 z-10"
            aria-label="Schließen"
          >
            <X className="h-4 w-4" />
          </button>
        </form>
        {title && (
          <h2 id={titleId} className="mb-4 pr-10 text-lg font-bold text-white">
            {title}
          </h2>
        )}
        {children}
      </div>
      <form method="dialog" className="modal-backdrop">
        <button tabIndex={-1} aria-hidden="true">
          Schließen
        </button>
      </form>
    </dialog>
  )
}
