import {
  getShipmentPurchaseStatus,
  useTranslation,
} from "@commercelayer/app-elements"
import type { Shipment, ShipmentUpdate } from "@commercelayer/sdk"
import { useMemo } from "react"
import { useActiveStockTransfers } from "./useActiveStockTransfers"
import { usePickingList } from "./usePickingList"

type TriggerAttribute =
  | Extract<keyof ShipmentUpdate, `_${string}`>
  | "_create_parcel"

export interface FooterAction {
  label: string
  triggerAttribute: TriggerAttribute
  variant?: "primary" | "secondary"
  disabled?: boolean
  /**
   * Asks for confirmation before going back to picking, which removes every
   * parcel of the shipment.
   */
  confirmBackToPicking?: boolean
}

interface ViewStatus {
  /** Title of the box that holds the items or the parcels. */
  title: string
  /** Status changes, under the box. */
  footer: {
    /** Why the primary action is not available yet. */
    note?: string
    actions: FooterAction[]
  }
}

/**
 * What the shipment page shows for the current status: the title of the main
 * box and the status changes under it. Every status change lives there: the
 * page has no other menu of actions.
 */
export function useViewStatus(shipment: Shipment): ViewStatus {
  const { t } = useTranslation()
  const pickingList = usePickingList(shipment)
  const activeStockTransfers = useActiveStockTransfers(shipment)
  const hasItemsToPack = pickingList.length > 0
  const hasParcels = (shipment.parcels?.length ?? 0) > 0
  const hasCarrierAccounts = (shipment.carrier_accounts?.length ?? 0) > 0
  const isWaitingForStockTransfers = activeStockTransfers.length > 0

  return useMemo(() => {
    const purchaseStatus = getShipmentPurchaseStatus(shipment)
    const isPurchased = purchaseStatus === "purchased"

    const backToPicking: FooterAction = {
      label: t("apps.shipments.actions.set_back_to_picking"),
      triggerAttribute: "_picking",
      variant: "secondary",
      confirmBackToPicking: true,
    }

    switch (shipment.status) {
      // upcoming shipments are reached only from the orders app, when one is
      // stuck there. Picking needs every item at the stock location: the API
      // refuses it while a transfer is still active, and once the last one is
      // completed it moves the shipment to picking by itself
      case "upcoming":
      case "on_hold":
        return {
          title: t("apps.shipments.details.picking_list"),
          footer: {
            note: isWaitingForStockTransfers
              ? t("apps.shipments.details.waiting_for_stock_transfers_note")
              : undefined,
            actions: [
              {
                label: t("apps.shipments.actions.start_picking"),
                triggerAttribute: "_picking",
                disabled: isWaitingForStockTransfers,
              },
            ],
          },
        }

      case "picking":
        return {
          title: t("apps.shipments.details.picking_list"),
          footer: {
            actions: [
              {
                label: t("apps.shipments.actions.put_on_hold"),
                variant: "secondary",
                triggerAttribute: "_on_hold",
              },
              {
                label: t("apps.shipments.actions.start_packing"),
                triggerAttribute: "_create_parcel",
              },
            ],
          },
        }

      case "packing": {
        // labels bought but the shipment never moved on: it only needs to be
        // marked as ready to ship
        const purchaseLabels = hasCarrierAccounts && !isPurchased
        // a purchase runs in the background: the page follows it until done
        const isPurchasing = purchaseLabels && purchaseStatus === "purchasing"
        return {
          title: t("resources.parcels.name_other"),
          footer: {
            note: isPurchasing
              ? t("apps.shipments.labels.purchasing")
              : hasItemsToPack
                ? purchaseLabels
                  ? t("apps.shipments.details.pack_all_to_purchase_labels")
                  : t("apps.shipments.details.pack_all_to_mark_ready_to_ship")
                : undefined,
            actions: [
              backToPicking,
              purchaseLabels
                ? {
                    label: t("apps.shipments.actions.purchase_labels"),
                    triggerAttribute: "_get_rates",
                    disabled: hasItemsToPack || isPurchasing,
                  }
                : {
                    label: t("apps.shipments.actions.set_ready_to_ship"),
                    triggerAttribute: "_ready_to_ship",
                    disabled: hasItemsToPack,
                  },
            ],
          },
        }
      }

      case "ready_to_ship":
        return {
          title: hasParcels
            ? t("resources.parcels.name_other")
            : t("apps.shipments.details.items"),
          footer: {
            actions: [
              backToPicking,
              {
                label: t("apps.shipments.actions.set_shipped"),
                triggerAttribute: "_ship",
              },
            ],
          },
        }

      case "shipped":
        return {
          title: hasParcels
            ? t("resources.parcels.name_other")
            : t("apps.shipments.details.items"),
          footer: {
            actions: [
              {
                label: t("apps.shipments.actions.set_delivered"),
                triggerAttribute: "_deliver",
              },
            ],
          },
        }

      default:
        return {
          title: hasParcels
            ? t("resources.parcels.name_other")
            : t("apps.shipments.details.items"),
          footer: { actions: [] },
        }
    }
  }, [
    shipment,
    hasItemsToPack,
    hasParcels,
    hasCarrierAccounts,
    isWaitingForStockTransfers,
    t,
  ])
}
