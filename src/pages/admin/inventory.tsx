import PageHeader from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import InventoryOverview from "~/components/PageComponents/InventoryOverview"
import ProcurementItemOverview from "~/components/PageComponents/ProcurementItemOverview"

const InventoryPage = () => (
  <RegularPage>
    <PageHeader title="Inventar" />
    <InventoryOverview />
    <ProcurementItemOverview />
  </RegularPage>
)

export default InventoryPage
