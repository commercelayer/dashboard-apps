import {
  InputSelect,
  type InputSelectValue,
  Label,
  type PossibleSelectValue,
} from "@commercelayer/app-elements"
import { useEffect, useId, useState } from "react"
import type {
  SearchableResource,
  SearchParams,
} from "#components/Form/ResourceFinder/utils"
import { fetchInitialResources, fetchResourcesByHint } from "./utils"

interface Props<ResType extends SearchableResource>
  extends SearchParams<ResType> {
  /**
   * Text to show above the input
   */
  label: string
  /**
   * Optional input placeholder
   */
  placeholder?: string
  /**
   * Enables the selection of multiple values
   */
  isMulti?: boolean
  /**
   * callback function fired when the resource is selected from the list
   */
  onSelect: (value: PossibleSelectValue) => void
}

export function ResourceFinder<ResType extends SearchableResource>({
  label,
  placeholder = "Type to search or select from the list...",
  resourceType,
  sdkClient,
  isMulti,
  onSelect,
  fields,
  filters,
  fieldForValue,
  fieldForLabel,
}: Props<ResType>): React.JSX.Element {
  const inputId = useId()
  const [isLoading, setIsLoading] = useState(true)
  const [initialValues, setInitialValues] = useState<InputSelectValue[]>([])
  useEffect(() => {
    if (resourceType == null) {
      return
    }
    setIsLoading(true)
    void fetchInitialResources({
      sdkClient,
      resourceType,
      fields,
      filters,
      fieldForValue,
      fieldForLabel,
    })
      .then(setInitialValues)
      .finally(() => {
        setIsLoading(false)
      })
  }, [resourceType])
  return (
    <div>
      <Label gap htmlFor={inputId}>
        {label}
      </Label>
      <InputSelect
        inputId={inputId}
        initialValues={initialValues}
        placeholder={placeholder}
        isLoading={isLoading}
        isMulti={isMulti}
        isClearable
        onSelect={onSelect}
        loadAsyncValues={async (hint) => {
          return await fetchResourcesByHint({
            sdkClient,
            hint,
            resourceType,
            fields,
            filters,
            fieldForValue,
            fieldForLabel,
          })
        }}
      />
    </div>
  )
}
