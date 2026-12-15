import type { Shipment, StockLineItem, StockTransfer } from "@commercelayer/sdk"
import { useMemo } from "react"
import { useActiveStockTransfers } from "./useActiveStockTransfers"

export interface StockTransferItem extends StockLineItem {
  type: "stock_line_items"
  /** The transfer that brings the item to the shipment's stock location. */
  transfer: StockTransfer
}

/**
 * Items still arriving by stock transfer, one per active transfer, shaped as
 * stock line items so they list like the items already at the location. The
 * id of each item is the id of its transfer.
 * @param shipment Shipment resource from SDK
 */
export function useStockTransfersList(shipment: Shipment): StockTransferItem[] {
  const activeStockTransfers = useActiveStockTransfers(shipment)
  return useMemo(
    () =>
      activeStockTransfers.map((stockTransfer) => ({
        id: stockTransfer.id,
        type: "stock_line_items",
        created_at: "",
        updated_at: "",
        sku_code: stockTransfer.sku_code,
        quantity: stockTransfer.quantity,
        sku: {
          id: "",
          type: "skus",
          created_at: "",
          updated_at: "",
          code: stockTransfer.line_item?.sku_code ?? "",
          name: stockTransfer.line_item?.name ?? "",
          image_url: stockTransfer.line_item?.image_url ?? "",
        },
        transfer: stockTransfer,
      })),
    [activeStockTransfers],
  )
}
