import { type NextPage } from "next"
import Link from "next/link"
import { useRouter } from "next/router"
import { Home, ArrowLeft, Coffee } from "lucide-react"
import RegularPage from "~/components/Layout/RegularPage"

const Custom404: NextPage = () => {
  const router = useRouter()

  return (
    <RegularPage width="narrow">
      <div className="flex flex-col items-center py-8 text-center">
        <div className="text-primary flex items-center gap-4 text-8xl font-bold" aria-hidden="true">
          4
          <Coffee size={80} />4
        </div>
        <h1 className="mt-8 text-2xl font-bold text-white sm:text-3xl">Kein Essen hier!</h1>
        <p className="mt-2 max-w-md">
          Die Seite, nach der du suchst, gibt es nicht oder sie wurde verschoben. Auch im
          Kühlschrank haben wir nachgesehen. 🍕
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn btn-primary">
            <Home size={20} />
            Zur Startseite
          </Link>
          <button
            type="button"
            onClick={() => router.back()}
            className="btn btn-outline border-base-content/25"
          >
            <ArrowLeft size={20} />
            Zurück
          </button>
        </div>
      </div>
    </RegularPage>
  )
}

export default Custom404
