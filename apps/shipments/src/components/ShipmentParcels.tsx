import {
  parseApiError,
  ResourceShipmentParcels,
  toast,
  useConfirmDialog,
  useCoreSdkProvider,
  useTokenProvider,
  useTranslation,
  withSkeletonTemplate,
} from "@commercelayer/app-elements"
import type { Shipment } from "@commercelayer/sdk"
import { useState } from "react"
import { useShipmentDetails } from "#hooks/useShipmentDetails"

interface Props {
  shipment: Shipment
}

/**
 * The parcels of the shipment, with the label and its tracking once purchased.
 */
export const ShipmentParcels = withSkeletonTemplate<Props>(({ shipment }) => {
  const { sdkClient } = useCoreSdkProvider()
  const { canUser } = useTokenProvider()
  const { mutateShipment } = useShipmentDetails(shipment.id)
  const { t } = useTranslation()
  const { show: showDeleteDialog, ConfirmDialog } = useConfirmDialog()
  const [parcelToDelete, setParcelToDelete] = useState<string>()

  const updateTrackingNumber = async (
    parcelId: string,
    trackingNumber: string,
  ): Promise<void> => {
    await sdkClient.parcels
      .update({
        id: parcelId,
        tracking_number: trackingNumber,
      })
      .then(async () => {
        await mutateShipment()
        toast(t("apps.shipments.details.tracking_number_updated"))
      })
      .catch((error) =>
        toast(
          parseApiError(
            error,
            t("apps.shipments.details.tracking_number_update_failed"),
          ).join(". "),
          { type: "error" },
        ),
      )
  }

  return (
    <>
      <ResourceShipmentParcels
        shipment={shipment}
        onRemoveParcel={(id) => {
          setParcelToDelete(id)
          showDeleteDialog()
        }}
        onTrackingNumberUpdate={
          canUser("update", "parcels") ? updateTrackingNumber : undefined
        }
      />
      <ConfirmDialog
        icon="trash"
        title={t("apps.shipments.details.remove_parcel_title")}
        description={t("apps.shipments.details.remove_parcel_description")}
        confirm={{
          label: t("apps.shipments.actions.remove_parcel"),
          variant: "danger",
          onClick: async () => {
            if (parcelToDelete == null) {
              return
            }
            await sdkClient.parcels.delete(parcelToDelete)
            await mutateShipment()
          },
        }}
      />
    </>
  )
})
