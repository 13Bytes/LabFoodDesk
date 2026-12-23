import { type PropsWithChildren } from "react"
import Modal from "../Layout/Modal"

type Props = {
  open: boolean
  close: () => void
  proceed: () => void | Promise<void>
  title: string
  /** names the action, e.g. "Löschen" */
  proceedText: string
  proceedButtonClass?: string
}

export const ConfirmationModal = (props: PropsWithChildren<Props>) => (
  <Modal open={props.open} setOpen={props.close} title={props.title}>
    {props.children}
    <div className="mt-6 grid grid-cols-2 gap-3 sm:flex sm:justify-end">
      <button
        type="button"
        className="btn btn-outline border-base-content/20"
        onClick={props.close}
      >
        Abbrechen
      </button>
      <button
        type="button"
        className={`btn ${props.proceedButtonClass ?? "btn-primary"}`}
        onClick={() => {
          props.close()
          void props.proceed()
        }}
      >
        {props.proceedText}
      </button>
    </div>
  </Modal>
)
