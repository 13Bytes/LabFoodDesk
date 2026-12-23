import { BottleWine, Minus, Plus, Zap } from "lucide-react"
import { useState } from "react"
import type { Category, Item } from "~/generated/prisma/client"
import { calculateAdditionalItemPricing } from "~/helper/dataProcessing"
import { formatEuro } from "~/helper/generalFunctions"
import { ConfirmationModal } from "./ConfirmationModal"

type BuyAction = (itemID: string, quantity: number) => Promise<unknown>

interface Props {
  item: (Item & { categories: Category[] }) | { categories: Category[]; id: string; name: string }
  /** has to report the result on its own */
  buyAction: BuyAction
  buyDepositAction?: BuyAction
  /** "buy" books right away, "order" adds the item to a group order */
  mode?: "buy" | "order"
  userBalance?: number
}

const texts = {
  buy: { direct: "Direktkauf", choose: "Kaufen", confirm: "Jetzt kaufen" },
  order: { direct: "Direkt hinzufügen", choose: "Menge", confirm: "Hinzufügen" },
}

const BuyItemCard = ({ item, buyAction, buyDepositAction, mode = "buy", userBalance }: Props) => {
  const [dialog, setDialog] = useState<"item" | "deposit">("item")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [isProcessing, setIsProcessing] = useState(false)

  const itemWithPrice = "price" in item
  const fees = itemWithPrice ? calculateAdditionalItemPricing(item, item.categories) : 0
  const price = itemWithPrice ? item.price + fees : undefined
  const deposit = itemWithPrice ? item.deposit : 0
  const isDeposit = dialog === "deposit"
  const unitPrice = isDeposit ? deposit : price
  const text = texts[mode]

  const run = async (action: BuyAction | undefined, amount: number) => {
    setIsProcessing(true)
    try {
      await action?.(item.id, amount)
    } catch {
      // already reported (see utils/api.ts)
    } finally {
      setIsProcessing(false)
    }
  }

  const openDialog = (type: typeof dialog) => {
    setQuantity(1)
    setDialog(type)
    setDialogOpen(true)
  }

  const depositButton = (className: string) =>
    buyDepositAction &&
    deposit > 0 && (
      <button
        type="button"
        className={`btn btn-ghost btn-sm px-2 font-normal ${className}`}
        onClick={() => openDialog("deposit")}
        disabled={isProcessing}
        aria-label={`Nur Pfand für ${item.name} kaufen (${formatEuro(deposit)})`}
      >
        <BottleWine className="h-4 w-4" aria-hidden="true" />
        Pfand
      </button>
    )

  const total = unitPrice === undefined ? undefined : unitPrice * quantity
  const balanceAfter =
    total === undefined || userBalance === undefined ? undefined : userBalance - total

  return (
    <article className="panel flex flex-col gap-3 p-3 sm:p-4">
      <div className="flex flex-1 items-start justify-between gap-3 sm:flex-col sm:justify-start sm:gap-2">
        <div className="min-w-0">
          <h2 className="leading-tight font-semibold wrap-anywhere text-white sm:text-lg">
            {item.name}
          </h2>
          <p className="text-base-content/80 mt-1 text-xs">
            {item.categories.map((category) => category.name).join(", ")}
          </p>
        </div>
        <div className="flex shrink-0 items-end justify-between sm:mt-auto sm:w-full sm:pt-2">
          <div className="text-right sm:text-left">
            {price !== undefined ? (
              <>
                <p className="text-primary text-lg leading-tight font-bold whitespace-nowrap tabular-nums sm:text-xl">
                  {formatEuro(price)}
                </p>
                {fees > 0 && (
                  <p className="text-base-content/80 mt-0.5 text-xs">
                    inkl. {formatEuro(fees)} Aufpreis
                  </p>
                )}
              </>
            ) : (
              <p className="text-base-content/80 text-sm">Preis nach Einkauf</p>
            )}
          </div>
          {/* next to the price on wide cards, next to the other buttons on phones */}
          {depositButton("hidden sm:inline-flex")}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {depositButton("sm:hidden")}
        <button
          type="button"
          className="btn btn-outline btn-sm border-base-content/25 flex-1 font-medium"
          onClick={() => openDialog("item")}
          disabled={isProcessing}
          aria-label={`${item.name}: ${text.choose}, Menge wählen`}
        >
          {text.choose}
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm flex-[1.4] gap-1.5 px-2 font-semibold whitespace-nowrap"
          onClick={() => void run(buyAction, 1)}
          disabled={isProcessing}
          aria-label={`${text.direct}: 1x ${item.name}`}
        >
          {isProcessing ? (
            <span className="loading loading-xs loading-spinner" />
          ) : (
            <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
          )}
          {text.direct}
        </button>
      </div>

      <ConfirmationModal
        open={dialogOpen}
        close={() => setDialogOpen(false)}
        proceed={() => run(isDeposit ? buyDepositAction : buyAction, quantity)}
        title={isDeposit ? `Pfand für ${item.name}` : item.name}
        proceedText={isDeposit ? "Pfand kaufen" : text.confirm}
      >
        <div className="flex items-center justify-between gap-4">
          <label htmlFor={`quantity-${item.id}`}>Menge</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-square btn-outline border-base-content/25"
              onClick={() => setQuantity(quantity - 1)}
              disabled={quantity <= 1}
              aria-label="Weniger"
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              id={`quantity-${item.id}`}
              type="number"
              inputMode="numeric"
              min={1}
              value={quantity}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
              className="input w-16 text-center text-lg font-semibold"
            />
            <button
              type="button"
              className="btn btn-square btn-outline border-base-content/25"
              onClick={() => setQuantity(quantity + 1)}
              aria-label="Mehr"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {total !== undefined && unitPrice !== undefined ? (
          <dl className="border-base-content/10 *:odd:text-base-content/80 mt-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 border-t pt-4 tabular-nums *:even:text-right">
            <dt>Preis pro Stück</dt>
            <dd>{formatEuro(unitPrice)}</dd>
            {!isDeposit && fees > 0 && (
              <>
                <dt>davon Aufpreis</dt>
                <dd>{formatEuro(fees)}</dd>
              </>
            )}
            <dt>Gesamt</dt>
            <dd className="text-primary text-lg font-bold">{formatEuro(total)}</dd>
            {balanceAfter !== undefined && (
              <>
                <dt>Guthaben danach</dt>
                <dd className={`font-semibold ${balanceAfter < 0 ? "text-error" : ""}`}>
                  {formatEuro(balanceAfter)}
                </dd>
              </>
            )}
          </dl>
        ) : (
          <p className="border-base-content/10 text-base-content/80 mt-4 border-t pt-4 text-sm">
            Der Preis steht erst nach dem Einkauf fest und wird dann abgerechnet.
          </p>
        )}
      </ConfirmationModal>
    </article>
  )
}

export default BuyItemCard
