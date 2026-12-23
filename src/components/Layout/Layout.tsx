import { Roboto } from "next/font/google"
import { Toaster } from "../General/Toast"
import BottomNav from "./BottomNav"
import Header from "./Header"

const font = Roboto({
  subsets: ["latin"],
})

interface Props {
  children: React.ReactNode
}

export default function Layout({ children }: Props) {
  return (
    <div
      className={`bg-base-300 min-h-dvh pr-[env(safe-area-inset-right)] pb-(--bottom-nav) pl-[env(safe-area-inset-left)] ${font.className}`}
    >
      <Header />
      <main>{children}</main>
      <BottomNav />
      <Toaster />
    </div>
  )
}
