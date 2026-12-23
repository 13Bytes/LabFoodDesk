import { useState } from "react"

type Bar = {
  /** shown below the bar if set */
  tick?: string
  /** what the bar stands for, e.g. "12 bis 13 Uhr" */
  label: string
  value: number
  valueText: string
}

/** Bars of one series. The line on top describes the touched bar, otherwise the highest one */
const BarChart = ({ title, bars }: { title: string; bars: Bar[] }) => {
  const [selected, setSelected] = useState<number>()
  const max = Math.max(...bars.map((bar) => bar.value))
  const shown = bars[selected ?? bars.findIndex((bar) => bar.value === max)]

  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
        <span className="font-medium">{title}</span>
        {max > 0 && shown && (
          <span aria-hidden="true" className="tabular-nums">
            {shown.label}: <strong className="text-white">{shown.valueText}</strong>
          </span>
        )}
      </figcaption>
      <div
        aria-hidden="true"
        className="border-base-content/20 mt-3 flex h-36 border-b"
        onPointerLeave={() => setSelected(undefined)}
      >
        {bars.map((bar, index) => (
          // the whole column reacts, not only the bar
          <div
            key={bar.label}
            className="flex h-full flex-1 items-end justify-center px-px"
            onPointerEnter={() => setSelected(index)}
            onPointerDown={() => setSelected(index)}
          >
            <div
              className={`bg-primary w-full max-w-6 rounded-t ${selected === undefined || selected === index ? "" : "opacity-50"}`}
              style={{ height: max > 0 ? `${(bar.value / max) * 100}%` : 0 }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="text-base-content/80 mt-1 flex text-xs">
        {bars.map((bar) => (
          <span key={bar.label} className="flex w-0 flex-1 justify-center whitespace-nowrap">
            {bar.tick}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {bars.map((bar) => (
            <tr key={bar.label}>
              <th scope="row">{bar.label}</th>
              <td>{bar.valueText}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

export default BarChart
