import PageHeader from "~/components/Layout/PageHeader"
import RegularPage from "~/components/Layout/RegularPage"
import CategoryOverview from "~/components/PageComponents/CategoryOverview"

const CategoryPage = () => (
  <RegularPage>
    <PageHeader title="Kategorien" />
    <CategoryOverview />
  </RegularPage>
)

export default CategoryPage
