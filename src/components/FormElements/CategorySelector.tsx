import type { Category } from "~/generated/prisma/client"
import type { Control, FieldValues, Path } from "react-hook-form"
import { Controller } from "react-hook-form"
import Select from "react-select"

type CategoryOption = {
  label: string
  value: string
}

type Props<
  TFieldValues extends FieldValues,
  TContext,
  TTransformedValues extends FieldValues | undefined,
> = {
  control: Control<TFieldValues, TContext, TTransformedValues>
  categories: Category[] | undefined
}
const CategorySelector = <
  TFieldValues extends FieldValues,
  TContext,
  TTransformedValues extends FieldValues | undefined,
>(
  props: Props<TFieldValues, TContext, TTransformedValues>,
) => {
  const categories = props.categories ? props.categories : []
  const options = categories.map((category) => ({
    label: category.name,
    value: category.id,
  }))

  return (
    <Controller
      control={props.control}
      name={"categories" as Path<TFieldValues>}
      render={({ field: { onChange, onBlur, value, name, ref } }) => (
        <Select<CategoryOption, true>
          options={options}
          onChange={onChange}
          isMulti={true}
          onBlur={onBlur}
          value={value as CategoryOption[] | undefined}
          name={name}
          ref={ref}
          id="select_categories"
            instanceId="select_categories"
          key="select_categories_key"
          placeholder="Kategorien auswählen"
          noOptionsMessage={() => "Keine weiteren Kategorien"}
          unstyled
          classNames={{
            control: ({ isFocused }) =>
              `min-h-10 rounded-field border bg-base-100 px-3 py-1 ${isFocused ? "border-primary" : "border-base-content/20"}`,
            valueContainer: () => "gap-1",
            placeholder: () => "text-base-content/70",
            multiValue: () => "rounded-md bg-primary/20 text-white",
            multiValueLabel: () => "px-2 py-0.5 text-sm",
            multiValueRemove: () => "rounded-r-md px-1 hover:bg-error/40",
            indicatorSeparator: () => "bg-base-content/20 mx-2",
            menu: () => "mt-1 rounded-field border border-base-content/15 bg-neutral p-1 shadow-xl",
            option: ({ isFocused }) =>
              `rounded-md px-3 py-2 ${isFocused ? "bg-base-content/15 text-white" : ""}`,
            noOptionsMessage: () => "p-2",
          }}
        />
      )}
    />
  )
}

export default CategorySelector
