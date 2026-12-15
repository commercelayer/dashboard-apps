import {
  getShipmentRates,
  type Rate,
  useCoreSdkProvider,
  useTranslation,
} from "@commercelayer/app-elements"
import type { Shipment } from "@commercelayer/sdk"
import { useCallback, useEffect, useState } from "react"
import { getApiErrorMessages } from "#data/apiErrors"
import { useShipmentDetails } from "#hooks/useShipmentDetails"

/** How long the carriers are waited for before giving up. */
const ratesTimeoutMs = 30_000

type RatesState =
  | { status: "loading" }
  | { status: "ready"; rates: Rate[] }
  | { status: "error"; errors: string[] }

/**
 * Asks the carriers for fresh rates and waits for them.
 *
 * Rates arrive in the background: the request only records when it started,
 * and until they arrive the shipment keeps the rates of the previous request.
 * They are ready once a start later than the previous one is completed. When no carrier offers a
 * rate, errors arrive instead, without a completion. A request
 * that fails in the background leaves no trace, hence the timeout.
 */
export function useShipmentRates(shipment: Shipment): {
  state: RatesState
  retry: () => void
} {
  const { t } = useTranslation()
  const { sdkClient } = useCoreSdkProvider()
  const { mutateShipment } = useShipmentDetails(shipment.id)
  const [state, setState] = useState<RatesState>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)

  useEffect(
    function getRates() {
      let isCancelled = false
      setState({ status: "loading" })

      const run = async (): Promise<void> => {
        // the answer to the request can still carry the previous start: the
        // new one shows up on the shipment later
        const previousStart = toTime(shipment.get_rates_started_at)
        // an effect undone right away, as React does in development, must not
        // ask twice: rates of an earlier request would be replaced under us
        await sleep(0)
        if (isCancelled) {
          return
        }
        try {
          await sdkClient.shipments.update({
            id: shipment.id,
            _get_rates: true,
          })
        } catch (error) {
          if (!isCancelled) {
            setState({
              status: "error",
              errors: getApiErrorMessages(
                error,
                t("apps.shipments.details.get_rates_error"),
              ),
            })
          }
          return
        }

        const deadline = Date.now() + ratesTimeoutMs
        let delay = 1000
        while (!isCancelled) {
          const latest = await mutateShipment()
          if (isCancelled || latest == null) {
            return
          }

          const startedAt = toTime(latest.get_rates_started_at)
          const hasStarted =
            startedAt != null &&
            (previousStart == null || startedAt > previousStart)
          const completedAt = toTime(latest.get_rates_completed_at)
          if (hasStarted && completedAt != null && completedAt >= startedAt) {
            setState({ status: "ready", rates: getShipmentRates(latest) })
            return
          }

          // errors stay from an earlier request until a new one fails: they
          // count once the shipment was saved again after this start
          const errors = latest.get_rates_errors ?? []
          const hasNewErrors =
            hasStarted &&
            errors.length > 0 &&
            (toTime(latest.updated_at) ?? 0) > startedAt
          if (hasNewErrors || Date.now() > deadline) {
            setState({
              status: "error",
              errors: hasNewErrors
                ? errors.map((error) => formatRatesError(error, t))
                : [t("apps.shipments.labels.rates_timeout")],
            })
            return
          }

          await sleep(delay)
          delay = Math.min(delay * 1.5, 3000)
        }
      }

      void run()
      return () => {
        isCancelled = true
      }
    },
    [attempt],
  )

  const retry = useCallback(() => {
    setAttempt((value) => value + 1)
  }, [])

  return { state, retry }
}

function formatRatesError(
  error: unknown,
  t: ReturnType<typeof useTranslation>["t"],
): string {
  if (
    typeof error === "object" &&
    error != null &&
    "carrier" in error &&
    typeof error.carrier === "string"
  ) {
    const message =
      "message" in error && typeof error.message === "string"
        ? error.message
        : t("apps.shipments.details.get_rates_error")
    return `${error.carrier}: ${message}`
  }
  return t("apps.shipments.details.get_rates_error")
}

export function toTime(isoDate?: string | null): number | undefined {
  if (isoDate == null) {
    return undefined
  }
  const time = new Date(isoDate).getTime()
  return Number.isNaN(time) ? undefined : time
}

export async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms))
}
