import { useState } from "react"
import { Pagination } from "~/components/General/Pagination"
import PageHeader from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import TransactionList from "~/components/PageComponents/TransactionList"
import { api } from "~/utils/api"

const AdminTransactionPage = () => {
  const [page, setPage] = useState(0)

  const {
    data: transactionData,
    fetchNextPage,
    hasNextPage,
  } = api.transaction.getAllInfinite.useInfiniteQuery(
    {},
    {
      placeholderData: (previousData) => previousData,
      getNextPageParam: (lastPage) => {
        if (lastPage.nextPageExists) {
          return lastPage.pageNumber + 1
        } else {
          return undefined
        }
      },
    },
  )

  const maxPage = hasNextPage ? Infinity : page

  return (
    <RegularPage>
      <PageHeader title="Transaktionen" />
      <TransactionList transactions={transactionData?.pages[page]?.items} />
      <Pagination page={page} maxPage={maxPage} setPage={setPage} fetchNextPage={fetchNextPage} />
    </RegularPage>
  )
}

export default AdminTransactionPage
