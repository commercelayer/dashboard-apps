import { useTranslation } from "@commercelayer/app-elements"
import type { Shipment, StockTransfer } from "@commercelayer/sdk"

/**
 * The stock transfers still bringing items to the shipment's stock location:
 * every transfer that is not a draft, completed or cancelled. While there is
 * one, the shipment stays on hold.
 * @param shipment Shipment resource from SDK
 */
export function useActiveStockTransfers(shipment: Shipment): StockTransfer[] {
  return (
    shipment.stock_transfers?.filter(
      (stockTransfer) =>
        stockTransfer.status !== "completed" &&
        stockTransfer.status !== "cancelled" &&
        stockTransfer.status !== "draft",
    ) ?? []
  )
}

/**
 * Why the shipment is waiting, shown next to its updated date: the number of
 * the transfer when there is one, only their count when there are more (the
 * numbers are then on the items).
 */
export function useWaitingForStockTransfersLabel(
  shipment: Shipment,
): string | undefined {
  const { t } = useTranslation()
  const activeStockTransfers = useActiveStockTransfers(shipment)
  const [first] = activeStockTransfers

  if (first == null) {
    return undefined
  }

  return activeStockTransfers.length === 1
    ? t("apps.shipments.details.waiting_for_stock_transfer", {
        number: first.number,
      })
    : t("apps.shipments.details.waiting_for_stock_transfers", {
        count: activeStockTransfers.length,
      })
}
