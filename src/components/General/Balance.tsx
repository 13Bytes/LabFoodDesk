import { formatEuro } from "~/helper/generalFunctions"

type Props = {
  balance?: number
  allowOverdraw?: boolean
}

export const Balance = ({ balance, allowOverdraw }: Props) => {
  if (balance === undefined) {
    return <span className="skeleton inline-block h-5 w-14 align-middle" />
  }
  let color = ""
  if (allowOverdraw) {
    // may be negative, so only point out big debts
    if (balance < -150) color = "text-warning"
  } else if (balance > 0) {
    color = "text-success"
  } else if (balance < 0) {
    color = "text-error"
  }
  return (
    <span className={`font-bold whitespace-nowrap tabular-nums ${color}`}>
      {formatEuro(balance)}
    </span>
  )
}
