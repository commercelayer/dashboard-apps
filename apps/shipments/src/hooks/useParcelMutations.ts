import { useCoreSdkProvider } from "@commercelayer/app-elements"
import type {
  CommerceLayerBundle,
  Parcel,
  ParcelCreate,
  Shipment,
} from "@commercelayer/sdk"
import { useCallback } from "react"
import type { PackingFormValues } from "#data/packingFormSchema"
import { useShipmentDetails } from "#hooks/useShipmentDetails"

interface ParcelMutations {
  /**
   * Creates a parcel with the selected items. A shipment still in picking is
   * moved to packing first: packing starts with the first parcel saved, so
   * closing the form leaves the shipment as it was. Resolves with the id of
   * the new parcel.
   */
  createParcel: (formValues: PackingFormValues) => Promise<string>
  /**
   * Saves the parcel's attributes and the items that changed. The quantity of
   * a parcel line item is set only when it is created: an item whose quantity
   * changed is removed and added again.
   */
  updateParcel: (parcel: Parcel, formValues: PackingFormValues) => Promise<void>
}

export function useParcelMutations(shipment: Shipment): ParcelMutations {
  const { sdkClient } = useCoreSdkProvider()
  const { mutateShipment } = useShipmentDetails(shipment.id)

  const createParcel = useCallback<ParcelMutations["createParcel"]>(
    async (formValues) => {
      if (shipment.status === "picking") {
        await sdkClient.shipments.update({ id: shipment.id, _packing: true })
      }

      const parcel = await sdkClient.parcels.create({
        ...toParcelAttributes(formValues, sdkClient),
        shipment: sdkClient.shipments.relationship(shipment.id),
      })

      try {
        // one at a time: each one is checked against what is left to pack
        for (const item of formValues.items) {
          await createParcelLineItem(sdkClient, parcel.id, item)
        }
        return parcel.id
      } catch (error) {
        // a parcel with only some of its items would be wrong, and its items
        // go back to the list to pack with it
        await sdkClient.parcels.delete(parcel.id).catch(() => {})
        throw error
      } finally {
        await mutateShipment()
      }
    },
    [shipment.id, shipment.status],
  )

  const updateParcel = useCallback<ParcelMutations["updateParcel"]>(
    async (parcel, formValues) => {
      try {
        await sdkClient.parcels.update({
          id: parcel.id,
          ...toParcelAttributes(formValues, sdkClient),
        })

        const current = parcel.parcel_line_items ?? []
        const stockLineItems = shipment.stock_line_items ?? []
        const toStockLineItemId = (skuCode?: string | null): string | null =>
          stockLineItems.find(
            (stockLineItem) => stockLineItem.sku_code === skuCode,
          )?.id ?? null

        const unchanged = current.filter((parcelLineItem) =>
          formValues.items.some(
            (item) =>
              item.value === toStockLineItemId(parcelLineItem.sku_code) &&
              item.quantity === parcelLineItem.quantity,
          ),
        )

        // removed first, so their quantity is back in the list to pack when
        // the new ones are checked against it
        for (const parcelLineItem of current) {
          if (!unchanged.includes(parcelLineItem)) {
            await sdkClient.parcel_line_items.delete(parcelLineItem.id)
          }
        }

        for (const item of formValues.items) {
          const isUnchanged = unchanged.some(
            (parcelLineItem) =>
              toStockLineItemId(parcelLineItem.sku_code) === item.value,
          )
          if (!isUnchanged) {
            await createParcelLineItem(sdkClient, parcel.id, item)
          }
        }
      } finally {
        await mutateShipment()
      }
    },
    [shipment.stock_line_items],
  )

  return { createParcel, updateParcel }
}

function toParcelAttributes(
  formValues: PackingFormValues,
  sdkClient: CommerceLayerBundle,
): Omit<ParcelCreate, "shipment"> {
  const customs = formValues.customs_info_required === true
  return {
    weight: parseFloat(formValues.weight),
    unit_of_weight: formValues.unitOfWeight,
    package: sdkClient.packages.relationship(formValues.packageId ?? null),
    incoterm: formValues.incoterm ?? null,
    delivery_confirmation: formValues.delivery_confirmation ?? null,
    customs_info_required: customs,
    // emptied when customs are not required, also on a parcel that had them
    eel_pfc: customs ? formValues.eel_pfc || null : null,
    contents_type: customs ? (formValues.contents_type ?? null) : null,
    contents_explanation: customs
      ? formValues.contents_explanation || null
      : null,
    non_delivery_option: customs
      ? (formValues.non_delivery_option ?? null)
      : null,
    restriction_type: customs ? (formValues.restriction_type ?? null) : null,
    restriction_comments: customs
      ? formValues.restriction_comments || null
      : null,
    customs_signer: customs ? formValues.customs_signer || null : null,
    customs_certify: customs ? formValues.customs_certify === true : null,
  }
}

async function createParcelLineItem(
  sdkClient: CommerceLayerBundle,
  parcelId: string,
  item: PackingFormValues["items"][number],
): Promise<void> {
  if (item.quantity <= 0) {
    return
  }
  await sdkClient.parcel_line_items.create({
    quantity: item.quantity,
    stock_line_item: sdkClient.stock_line_items.relationship(item.value),
    parcel: sdkClient.parcels.relationship(parcelId),
  })
}
