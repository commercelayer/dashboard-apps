import {
  Button,
  HookedForm,
  HookedInput,
  HookedInputSelect,
  HookedValidationApiError,
  Section,
  Spacer,
  Text,
} from "@commercelayer/app-elements"
import type { Sku, StockItem } from "@commercelayer/sdk"
import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { type UseFormSetError, useForm } from "react-hook-form"
import { z } from "zod"
import { useAddItemOverlay } from "#hooks/useAddItemOverlay"
import { ListItemSku } from "./ListItemSku"
import { StockLocationSelector } from "./StockLocationSelector"

const stockItemFormSchema = z.object({
  id: z.string().optional(),
  stockLocation: z.string().min(1),
  item: z.string().min(1),
  quantity: z.number().min(0),
  lowQuantity: z.preprocess(
    // an emptied number input reads as `NaN`: no threshold, rather than an error
    (value) =>
      typeof value === "number" && Number.isNaN(value) ? null : value,
    z.number().int().min(1).nullable().optional(),
  ),
})

export type StockItemFormValues = z.infer<typeof stockItemFormSchema>

interface Props {
  resource?: StockItem
  defaultValues?: Partial<StockItemFormValues>
  onSubmit: (
    formValues: StockItemFormValues,
    setError: UseFormSetError<StockItemFormValues>,
  ) => void
  apiError?: any
}

export function StockItemForm({
  resource,
  defaultValues,
  onSubmit,
  apiError,
}: Props): React.JSX.Element {
  const stockItemFormMethods = useForm<
    z.input<typeof stockItemFormSchema>,
    unknown,
    StockItemFormValues
  >({
    defaultValues,
    resolver: zodResolver(stockItemFormSchema),
  })

  const {
    formState: { isSubmitting },
  } = stockItemFormMethods

  const { show: showAddItemOverlay, Overlay: AddItemOverlay } =
    useAddItemOverlay()

  const [selectedItemResource, setSelectedItemResource] = useState<Sku>()
  const sku = resource?.sku != null ? resource?.sku : selectedItemResource
  const stockItemFormWatchedItem = stockItemFormMethods.watch("item")

  return (
    <>
      <HookedForm
        {...stockItemFormMethods}
        onSubmit={(formValues) => {
          onSubmit(formValues, stockItemFormMethods.setError)
        }}
      >
        <Section>
          {defaultValues?.stockLocation == null && (
            <Spacer top="12" bottom="4">
              <StockLocationSelector />
            </Spacer>
          )}
          <Spacer
            top={defaultValues?.stockLocation == null ? "6" : "12"}
            bottom="4"
          >
            <Text weight="semibold" size="small">
              SKU
            </Text>
            <Spacer top="2">
              {stockItemFormWatchedItem == null ? (
                <button
                  type="button"
                  onClick={() => {
                    showAddItemOverlay({ type: "skus" })
                  }}
                >
                  <HookedInputSelect
                    name="item"
                    aria-label="SKU"
                    initialValues={[]}
                    placeholder="Select an SKU"
                    onSelect={() => {}}
                  />
                </button>
              ) : (
                <ListItemSku
                  resource={sku}
                  disabled={defaultValues?.id != null}
                  variant="boxed"
                  onSelect={() => {
                    if (defaultValues?.id == null) {
                      showAddItemOverlay({ type: "skus", excludedId: sku?.id })
                    }
                  }}
                />
              )}
              <AddItemOverlay
                onConfirm={(resource) => {
                  setSelectedItemResource(resource)
                  stockItemFormMethods.setValue("item", resource.id)
                }}
              />
            </Spacer>
          </Spacer>
          <Spacer top="6" bottom="4">
            <HookedInput
              name="quantity"
              label="Quantity"
              type="number"
              min="0"
            />
          </Spacer>
          <Spacer top="6" bottom="4">
            <HookedInput
              name="lowQuantity"
              label="Low stock threshold"
              type="number"
              min="1"
              hint={{
                text: (
                  <Text variant="info">
                    Stock is considered low when the available quantity
                    (quantity minus reserved) falls below this threshold. Leave
                    it empty to never flag it.
                  </Text>
                ),
              }}
            />
          </Spacer>
        </Section>
        <Spacer top="14">
          <Button type="submit" disabled={isSubmitting} fullWidth>
            {defaultValues?.id == null ? "Create" : "Update"}
          </Button>
          <Spacer top="2">
            <HookedValidationApiError apiError={apiError} />
          </Spacer>
        </Spacer>
      </HookedForm>
    </>
  )
}
