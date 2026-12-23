import Modal from "~/components/Layout/Modal"
import { type RouterOutputs } from "~/utils/api"

type Props = {
  order: RouterOutputs["groupOrders"]["getInProgress"][number]
  setOpen: (arg: boolean) => void
  open: boolean
}

const ItemCounts = ({ title, names }: { title: string; names: string[] }) => {
  if (names.length === 0) return null
  const counts = new Map<string, number>()
  names.forEach((name) => counts.set(name, (counts.get(name) ?? 0) + 1))
  return (
    <section className="mt-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="divide-base-content/10 mt-1 divide-y">
        {[...counts].map(([name, count]) => (
          <li key={name} className="flex gap-4 py-2 text-white">
            <span className="w-8 shrink-0 text-right font-bold tabular-nums">{count}x</span>
            {name}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-sm">Insgesamt {names.length}</p>
    </section>
  )
}

const OrderSummaryModal = ({ order, open, setOpen }: Props) => (
  <Modal open={open} setOpen={setOpen} title="Einkaufsliste">
    <ItemCounts
      title="Gruppen-Artikel"
      names={order.procurementWishes.flatMap((wish) => wish.items.map((item) => item.name))}
    />
    <ItemCounts
      title="Einzel-Artikel"
      names={order.orders
        .filter((o) => !o.canceled)
        .flatMap((o) => o.items.map((mapping) => mapping.item.name))}
    />
  </Modal>
)

export default OrderSummaryModal
