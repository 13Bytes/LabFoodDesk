import { Pencil } from "lucide-react"

const EditButton = ({ name, onClick }: { name: string | null; onClick: () => void }) => (
  <button
    type="button"
    className="btn btn-ghost btn-sm px-2"
    onClick={onClick}
    aria-label={`${name} bearbeiten`}
  >
    <Pencil className="h-4 w-4" />
    <span className="hidden sm:inline">Bearbeiten</span>
  </button>
)

export default EditButton
