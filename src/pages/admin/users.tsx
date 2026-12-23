import PageHeader from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import UserOverview from "~/components/PageComponents/UserOverview"

const UserPage = () => (
  <RegularPage>
    <PageHeader title="Nutzer" />
    <UserOverview />
  </RegularPage>
)

export default UserPage
