import {
  Button,
  getShipmentPurchaseStatus,
  Text,
  toast,
  useConfirmDialog,
  useTokenProvider,
  useTranslation,
} from "@commercelayer/app-elements"
import type { Shipment } from "@commercelayer/sdk"
import { type FC, useState } from "react"
import { getApiErrorMessages } from "#data/apiErrors"
import { useTriggerAttribute } from "#hooks/useTriggerAttribute"
import { type FooterAction, useViewStatus } from "#hooks/useViewStatus"

/**
 * The status changes of the shipment, under its main box, with the reason when
 * the next step is not available yet.
 */
export const ShipmentFooter: FC<{
  shipment: Shipment
  /**
   * Opens the parcel form. The shipment moves to packing when the first
   * parcel is saved, so closing the form leaves it in picking.
   */
  onCreateParcel: () => void
  /** Opens the rates of the connected carriers. */
  onPurchaseLabels: () => void
}> = ({ shipment, onCreateParcel, onPurchaseLabels }) => {
  const { t } = useTranslation()
  const { canUser } = useTokenProvider()
  const { trigger } = useTriggerAttribute(shipment.id)
  const { footer } = useViewStatus(shipment)
  const [pending, setPending] = useState<FooterAction["triggerAttribute"]>()
  const { show: showBackToPicking, ConfirmDialog } = useConfirmDialog()

  if (footer.actions.length === 0 || !canUser("update", "shipments")) {
    return null
  }

  const run = async (
    triggerAttribute: Exclude<
      FooterAction["triggerAttribute"],
      "_create_parcel"
    >,
  ): Promise<void> => {
    setPending(triggerAttribute)
    try {
      await trigger(triggerAttribute)
    } catch (error) {
      toast(
        getApiErrorMessages(
          error,
          t("apps.shipments.details.status_change_failed"),
        ).join(". "),
        { type: "error" },
      )
    } finally {
      setPending(undefined)
    }
  }

  const onClick = async (action: FooterAction): Promise<void> => {
    switch (action.triggerAttribute) {
      case "_create_parcel":
        onCreateParcel()
        return
      case "_get_rates":
        onPurchaseLabels()
        return
      default:
        if (action.confirmBackToPicking === true) {
          showBackToPicking()
          return
        }
        await run(action.triggerAttribute)
    }
  }

  const hasPurchasedLabels = getShipmentPurchaseStatus(shipment) === "purchased"

  return (
    // only utility classes the app-elements stylesheet already contains
    <div className="flex flex-wrap items-center justify-end gap-4 pt-6">
      {footer.note != null && (
        <Text size="small" variant="info" tag="div" className="flex-1">
          {footer.note}
        </Text>
      )}
      {footer.actions.map((action) => (
        <Button
          key={action.label}
          type="button"
          size="small"
          variant={action.variant ?? "primary"}
          disabled={action.disabled === true || pending != null}
          onClick={() => {
            void onClick(action)
          }}
        >
          {action.label}
        </Button>
      ))}
      <ConfirmDialog
        icon="arrowUUpLeft"
        title={t("apps.shipments.details.back_to_picking_title")}
        description={
          <>
            {t("apps.shipments.details.back_to_picking_description")}
            {hasPurchasedLabels &&
              ` ${t("apps.shipments.details.labels_not_voided")}`}
          </>
        }
        confirm={{
          label: t("apps.shipments.actions.set_back_to_picking"),
          onClick: async () => {
            await trigger("_picking")
          },
        }}
        errorMessage={t("apps.shipments.details.status_change_failed")}
      />
    </div>
  )
}
