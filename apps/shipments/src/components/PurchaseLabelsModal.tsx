import {
  Alert,
  Button,
  InputRadioGroup,
  Modal,
  ModalFooterButtons,
  type Rate,
  Spinner,
  Text,
  toast,
  useTranslation,
} from "@commercelayer/app-elements"
import type { Shipment } from "@commercelayer/sdk"
import { type FC, useMemo, useState } from "react"
import { getApiErrorMessages } from "#data/apiErrors"
import type { useLabelPurchase } from "#hooks/useLabelPurchase"
import { useShipmentRates } from "#hooks/useShipmentRates"
import { useTriggerAttribute } from "#hooks/useTriggerAttribute"

interface Props {
  shipment: Shipment
  /**
   * The purchase is kept by the page: closing the modal while it runs leaves
   * it running, and the page shows how it ends.
   */
  labelPurchase: ReturnType<typeof useLabelPurchase>
  onClose: () => void
}

/**
 * The rates of the connected carriers for the packed parcels. Buying one
 * moves the shipment to ready to ship; skipping the labels moves it there
 * too, and the tracking numbers are then added by hand.
 */
export const PurchaseLabelsModal: FC<Props> = ({
  shipment,
  labelPurchase,
  onClose,
}) => {
  const { t } = useTranslation()
  const { state: ratesState, retry } = useShipmentRates(shipment)
  const { state: purchaseState, purchase, reset } = labelPurchase
  const { trigger } = useTriggerAttribute(shipment.id)
  const [selectedRateId, setSelectedRateId] = useState<string>()
  const [isSkipping, setIsSkipping] = useState(false)
  const [skipErrors, setSkipErrors] = useState<string[]>()

  const rates = useMemo(
    () =>
      ratesState.status === "ready"
        ? sortRates(ratesState.rates, shipment.currency_code)
        : [],
    [ratesState, shipment.currency_code],
  )
  // the cheapest rate comes first, and is the one selected at first
  const selectedRate =
    rates.find((rate) => rate.id === selectedRateId) ?? rates[0]
  const isPurchasing = purchaseState.status === "purchasing"
  const isBusy = isPurchasing || isSkipping
  const parcelsCount = shipment.parcels?.length ?? 0

  const onPurchase = async (): Promise<void> => {
    if (selectedRate == null) {
      return
    }
    setSkipErrors(undefined)
    const outcome = await purchase(selectedRate.id)
    if (outcome === "purchased") {
      toast(t("apps.shipments.labels.purchased"))
      onClose()
    }
    if (outcome === "pending") {
      onClose()
    }
  }

  const onSkip = async (): Promise<void> => {
    setIsSkipping(true)
    setSkipErrors(undefined)
    reset()
    try {
      await trigger("_ready_to_ship")
      onClose()
    } catch (error) {
      setSkipErrors(
        getApiErrorMessages(
          error,
          t("apps.shipments.details.status_change_failed"),
        ),
      )
    } finally {
      setIsSkipping(false)
    }
  }

  const errors =
    purchaseState.status === "failed" ? purchaseState.errors : skipErrors

  return (
    <Modal show size="medium" dismissible={!isSkipping} onClose={onClose}>
      <Modal.Header>{t("apps.shipments.actions.purchase_labels")}</Modal.Header>
      <Modal.Body>
        <div className="flex flex-col gap-4">
          <div className="flex items-baseline gap-2">
            <Text size="small" weight="semibold">
              {t("apps.shipments.labels.rates")}
            </Text>
            <Text size="x-small" variant="info">
              {t("apps.shipments.labels.parcels", { count: parcelsCount })}
            </Text>
          </div>
          {/* above the rates: a long list would hide it */}
          {errors != null && errors.length > 0 && (
            <Alert status="error">
              {errors.map((error) => (
                <p key={error}>{error}</p>
              ))}
            </Alert>
          )}
          {ratesState.status === "loading" && (
            <div className="flex items-center gap-3 py-4">
              <Spinner />
              <Text variant="info">
                {t("apps.shipments.details.getting_rates")}
              </Text>
            </div>
          )}
          {ratesState.status === "error" && (
            <Alert status="error">
              {ratesState.errors.map((error) => (
                <p key={error}>{error}</p>
              ))}
              <Button type="button" variant="link" size="small" onClick={retry}>
                {t("common.retry")}
              </Button>
            </Alert>
          )}
          {ratesState.status === "ready" && rates.length === 0 && (
            <Text variant="info">{t("apps.shipments.labels.no_rates")}</Text>
          )}
          {rates.length > 0 && (
            <InputRadioGroup
              // a new list of rates starts again from the cheapest
              key={rates.map((rate) => rate.id).join()}
              name="rate"
              defaultValue={selectedRate?.id}
              options={rates.map((rate) => ({
                value: rate.id,
                content: <RateOption rate={rate} />,
              }))}
              onChange={(rateId) => {
                setSelectedRateId(rateId)
                reset()
              }}
            />
          )}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <ModalFooterButtons
          start={
            <Button
              type="button"
              variant="link"
              className="text-xs"
              disabled={isBusy}
              onClick={() => {
                void onSkip()
              }}
            >
              {t("apps.shipments.labels.skip_labels")}
            </Button>
          }
        >
          <Button
            type="button"
            variant="secondary"
            size="small"
            disabled={isSkipping}
            onClick={onClose}
          >
            {t("common.cancel")}
          </Button>
          <Button
            type="button"
            size="small"
            disabled={selectedRate == null || isBusy}
            onClick={() => {
              void onPurchase()
            }}
          >
            {isPurchasing
              ? t("apps.shipments.labels.purchasing")
              : selectedRate != null
                ? t("apps.shipments.labels.purchase_with_cost", {
                    cost: selectedRate.formatted_rate,
                  })
                : t("apps.shipments.actions.purchase_labels")}
          </Button>
        </ModalFooterButtons>
      </Modal.Footer>
    </Modal>
  )
}

const RateOption: FC<{ rate: Rate }> = ({ rate }) => {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-4 w-full">
      <div className="flex-1 min-w-0">
        <Text weight="semibold" tag="div">
          {rate.carrier}{" "}
          <span className="font-normal text-gray-500">{rate.service}</span>
        </Text>
        {rate.delivery_days != null && (
          <Text size="x-small" variant="info" tag="div">
            {t("apps.shipments.labels.delivery_in_days", {
              count: rate.delivery_days,
            })}
          </Text>
        )}
      </div>
      <Text weight="semibold">{rate.formatted_rate}</Text>
    </div>
  )
}

/**
 * Cheapest first. Amounts compare only within a currency: the rates in the
 * shipment's currency come first, then each other currency in turn.
 */
export function sortRates(rates: Rate[], currency?: string | null): Rate[] {
  return [...rates].sort((a, b) => {
    if (a.currency !== b.currency) {
      if (a.currency === currency) return -1
      if (b.currency === currency) return 1
      return a.currency.localeCompare(b.currency)
    }
    return a.rate - b.rate
  })
}
