import {
  getShipmentPurchaseStatus,
  toast,
  useCoreSdkProvider,
  useTranslation,
} from "@commercelayer/app-elements"
import type { Shipment } from "@commercelayer/sdk"
import { useCallback, useEffect, useRef, useState } from "react"
import { getApiErrorMessages } from "#data/apiErrors"
import {
  getPurchaseError,
  shipmentIncludeAttribute,
  useShipmentDetails,
} from "#hooks/useShipmentDetails"
import { sleep, toTime } from "#hooks/useShipmentRates"

/**
 * How long a purchase is followed from here. Past it the page keeps showing
 * the purchase as running and picks up its outcome on its own.
 */
const purchaseTimeoutMs = 60_000

export type LabelPurchaseState =
  | { status: "idle" }
  | { status: "purchasing" }
  | { status: "failed"; errors: string[] }

export type LabelPurchaseOutcome = "purchased" | "failed" | "pending"

/**
 * Buys the labels of the selected rate, then marks the shipment as ready to
 * ship.
 *
 * The purchase runs in the background: the request only records when it
 * started, and the outcome arrives later. A request that names a rate the
 * shipment no longer has records no start, so a start later than the previous
 * one is what tells the purchase is on. A failed purchase can be tried again.
 */
export function useLabelPurchase(shipment: Shipment): {
  state: LabelPurchaseState
  purchase: (rateId: string) => Promise<LabelPurchaseOutcome>
  reset: () => void
} {
  const { t } = useTranslation()
  const { sdkClient } = useCoreSdkProvider()
  const { mutateShipment } = useShipmentDetails(shipment.id)
  const [state, setState] = useState<LabelPurchaseState>({ status: "idle" })
  const isMounted = useRef(true)

  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])

  const fail = (errors: string[]): LabelPurchaseOutcome => {
    if (isMounted.current) {
      setState({ status: "failed", errors })
    }
    return "failed"
  }

  const purchase = async (rateId: string): Promise<LabelPurchaseOutcome> => {
    setState({ status: "purchasing" })
    const previousStart = toTime(shipment.purchase_started_at)

    let startedAt: number | undefined
    try {
      const requested = await sdkClient.shipments.update(
        { id: shipment.id, _purchase: true, selected_rate_id: rateId },
        { include: shipmentIncludeAttribute },
      )
      void mutateShipment(requested, { revalidate: false })
      startedAt = toTime(requested.purchase_started_at)
    } catch (error) {
      return fail(
        getApiErrorMessages(
          error,
          t("apps.shipments.details.purchase_label_error"),
        ),
      )
    }

    if (
      startedAt == null ||
      (previousStart != null && startedAt <= previousStart)
    ) {
      return fail([t("apps.shipments.labels.purchase_not_started")])
    }

    const deadline = Date.now() + purchaseTimeoutMs
    let delay = 1000
    let latest: Shipment | undefined
    while (isMounted.current) {
      await sleep(delay)
      delay = Math.min(delay * 1.5, 3000)
      latest = await mutateShipment()
      if (latest == null) {
        continue
      }

      const status = getShipmentPurchaseStatus(latest)
      if (status === "failed") {
        return fail([
          getPurchaseError(latest, t) ??
            t("apps.shipments.details.purchase_label_error"),
        ])
      }
      if (status === "purchased") {
        break
      }
      if (Date.now() > deadline) {
        if (isMounted.current) {
          setState({ status: "idle" })
        }
        return "pending"
      }
    }

    if (latest == null || getShipmentPurchaseStatus(latest) !== "purchased") {
      return "pending"
    }

    if (latest.status === "packing") {
      try {
        const updated = await sdkClient.shipments.update(
          { id: shipment.id, _ready_to_ship: true },
          { include: shipmentIncludeAttribute },
        )
        void mutateShipment(updated, { revalidate: false })
      } catch (error) {
        // the footer still offers to mark the shipment as ready to ship
        toast(
          getApiErrorMessages(
            error,
            t("apps.shipments.labels.ready_to_ship_failed"),
          ).join(". "),
          { type: "error" },
        )
      }
    }

    if (isMounted.current) {
      setState({ status: "idle" })
    }
    return "purchased"
  }

  const reset = useCallback(() => {
    setState({ status: "idle" })
  }, [])

  return { state, purchase, reset }
}
