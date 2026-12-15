import {
  parseApiError,
  ResourceShipmentParcels,
  toast,
  useCoreSdkProvider,
  useTokenProvider,
  useTranslation,
  withSkeletonTemplate,
} from "@commercelayer/app-elements"
import type { Shipment } from "@commercelayer/sdk"
import { useShipmentDetails } from "#hooks/useShipmentDetails"

interface Props {
  shipment: Shipment
}

/**
 * The parcels of the shipment once packed, with the label and its tracking
 * once purchased.
 */
export const ShipmentParcels = withSkeletonTemplate<Props>(({ shipment }) => {
  const { sdkClient } = useCoreSdkProvider()
  const { canUser } = useTokenProvider()
  const { mutateShipment } = useShipmentDetails(shipment.id)
  const { t } = useTranslation()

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
    <ResourceShipmentParcels
      shipment={shipment}
      onTrackingNumberUpdate={
        canUser("update", "parcels") ? updateTrackingNumber : undefined
      }
    />
  )
})
