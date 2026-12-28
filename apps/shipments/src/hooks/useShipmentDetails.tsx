import {
  getShipmentPurchaseStatus,
  isMockedId,
  useCoreApi,
  useTranslation,
} from "@commercelayer/app-elements"
import type { Shipment } from "@commercelayer/sdk"
import isEmpty from "lodash-es/isEmpty"
import { makeShipment } from "#mocks"

export const shipmentIncludeAttribute = [
  "order",
  "order.customer",
  "shipping_method",
  "shipping_address",
  "stock_location",
  "origin_address",
  "stock_line_items",
  "stock_line_items.sku",
  "stock_transfers",
  "stock_transfers.line_item", // Required to fill fake stock line items from stock transfers in picking list
  "stock_transfers.origin_stock_location",

  "parcels",
  "parcels.package",
  "parcels.parcel_line_items",
  "parcels.attachments",

  "carrier_accounts",
]

export function useShipmentDetails(
  id: string,
  paused: boolean = false,
  shouldRevalidate: boolean = true,
) {
  const { t } = useTranslation()
  const {
    data: shipment,
    isLoading,
    mutate: mutateShipment,
    isValidating,
    error,
  } = useCoreApi(
    "shipments",
    "retrieve",
    !isMockedId(id) && !isEmpty(id)
      ? [id, { include: shipmentIncludeAttribute }]
      : null,
    {
      isPaused: () => paused,
      fallbackData: makeShipment(),
      // a label purchase runs in the background: its outcome shows up on the
      // page even when nobody is waiting for it in the purchase modal
      refreshInterval: (latest) =>
        latest != null && getShipmentPurchaseStatus(latest) === "purchasing"
          ? 3000
          : 0,
      ...(shouldRevalidate
        ? {}
        : {
            revalidateIfStale: false,
            revalidateOnFocus: false,
            revalidateOnMount: true,
            revalidateOnReconnect: false,
          }),
    },
  )

  const purchaseError = getPurchaseError(shipment, t)

  return {
    shipment,
    isLoading,
    mutateShipment,
    isValidating,
    error,
    purchaseError,
  }
}

/**
 * Why the last label purchase failed, if it did. The sandbox carriers never
 * fail a purchase: a real one reports a code such as
 * `SHIPMENT.POSTAGE.FAILURE` with the carrier's own message.
 */
export function getPurchaseError(
  shipment: Shipment,
  t: ReturnType<typeof useTranslation>["t"],
): string | null {
  if (getShipmentPurchaseStatus(shipment) !== "failed") {
    return null
  }
  return [
    shipment.purchase_error_code,
    shipment.purchase_error_message ??
      t("apps.shipments.details.purchase_label_error"),
  ]
    .filter((part) => part != null && part !== "")
    .join(" ")
}
