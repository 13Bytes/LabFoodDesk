import { type PropsWithChildren } from "react"

const widths = {
  narrow: "max-w-2xl",
  medium: "max-w-5xl",
  wide: "max-w-[100rem]",
}

/** The one container of every page */
export default function RegularPage({
  width = "wide",
  children,
}: PropsWithChildren<{ width?: keyof typeof widths }>) {
  // the space at the end keeps the last button reachable while a toast is shown
  return (
    <div className={`mx-auto flex w-full flex-col gap-5 px-4 pt-5 pb-24 sm:px-6 sm:py-8 ${widths[width]}`}>
      {children}
    </div>
  )
}
