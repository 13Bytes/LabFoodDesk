import { Package } from "lucide-react"
import { type NextPage } from "next"
import Link from "next/link"
import { useRouter } from "next/router"
import BuyItemCard from "~/components/General/BuyItemCard"
import EmptyState from "~/components/General/EmptyState"
import PageHeader from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import { useBuyItem } from "~/helper/useBuyItem"
import { api } from "~/utils/api"

/** Target of links to single products */
const BuySingleItemPage: NextPage = () => {
  const router = useRouter()
  const allItemsRequest = api.item.getBuyable.useQuery()
  const { data: userData } = api.user.getMe.useQuery()
  const { buyItem, buyDeposit } = useBuyItem()

  const userQuery = router.query.filter_string ?? ""
  const filterString = Array.isArray(userQuery) ? (userQuery[0] ?? "") : userQuery

  const displayedItems = allItemsRequest.data?.filter((item) =>
    item.name.toLowerCase().includes(filterString.toLowerCase()),
  )

  return (
    <RegularPage width="narrow">
      <PageHeader title="Kaufen" subtitle={`Produkte mit „${filterString}“`} />
      {displayedItems?.length === 0 && (
        <EmptyState icon={Package} title="Keine Produkte gefunden">
          <Link href="/buy" className="link">
            Alle Produkte anzeigen
          </Link>
        </EmptyState>
      )}
      {displayedItems?.map((item) => (
        <BuyItemCard
          key={item.id}
          item={item}
          userBalance={userData?.balance}
          buyAction={async (_id, quantity) => {
            await buyItem(item, quantity)
            await router.push("/buy")
          }}
          buyDepositAction={(_id, quantity) => buyDeposit(item, quantity)}
        />
      ))}
    </RegularPage>
  )
}

export default BuySingleItemPage
