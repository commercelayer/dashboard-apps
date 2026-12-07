import {
  type DropdownItemProps,
  type TriggerAttribute,
  t,
} from "@commercelayer/app-elements"
import type { Order, OrderUpdate } from "@commercelayer/sdk"
import { isLegacyPaymentModel } from "#components/OrderPayment/paymentSessionUtils"

export type UITriggerAttributes =
  | Extract<
      TriggerAttribute<OrderUpdate>,
      | "_approve"
      | "_cancel"
      | "_capture"
      | "_refund"
      | "_archive"
      | "_unarchive"
      | "_place"
      | "_fulfill"
    >
  | "__cancel_transactions"

export function getTriggerAttributes(order: Order): UITriggerAttributes[] {
  const archiveTriggerAttribute: Extract<
    UITriggerAttributes,
    "_archive" | "_unarchive"
  > = order.archived_at == null ? "_archive" : "_unarchive"

  const combinedStatus =
    `${order.status}:${order.payment_status}:${order.fulfillment_status}` as const

  if (order.status === "editing") {
    return []
  }

  if (order.status === "pending" && order.payment_status !== "unpaid") {
    return ["_place", "__cancel_transactions"]
  }

  // Legacy orders keep no actions on the partial statuses.
  if (
    isLegacyPaymentModel(order) &&
    (order.payment_status === "partially_paid" ||
      order.payment_status === "partially_voided")
  ) {
    return []
  }

  switch (combinedStatus) {
    case "placed:authorized:unfulfilled":
    case "placed:authorized:not_required":
    // Partial statuses read as authorized here: part of the money has been
    // taken or released, and whatever is left still needs the same decision.
    case "placed:partially_paid:unfulfilled":
    case "placed:partially_paid:not_required":
    case "placed:partially_voided:unfulfilled":
    case "placed:partially_voided:not_required":
    case "placed:paid:unfulfilled":
    case "placed:paid:not_required":
    case "placed:partially_refunded:unfulfilled":
    case "placed:partially_refunded:not_required":
    case "placed:free:unfulfilled":
    case "placed:free:not_required":
      return ["_approve", "_cancel"]

    case "placed:unpaid:unfulfilled":
    case "placed:partially_authorized:unfulfilled":
    case "placed:partially_authorized:not_required":
      return ["_cancel"]

    case "approved:authorized:unfulfilled":
    case "approved:authorized:not_required":
      return ["_cancel", "_capture"]

    case "approved:authorized:in_progress":
    case "approved:authorized:fulfilled":
      return ["_capture"]

    // Partly collected: there is still something to capture, and what was
    // already captured can be refunded, so both are offered.
    case "approved:partially_paid:unfulfilled":
    case "approved:partially_paid:not_required":
    case "approved:partially_voided:unfulfilled":
    case "approved:partially_voided:not_required":
      return ["_cancel", "_capture", "_refund"]

    case "approved:partially_paid:in_progress":
    case "approved:partially_paid:fulfilled":
    case "approved:partially_voided:in_progress":
    case "approved:partially_voided:fulfilled":
      return ["_capture", "_refund"]

    case "approved:paid:in_progress":
    case "approved:partially_refunded:in_progress":
      return ["_refund"]

    case "approved:paid:fulfilled":
    case "approved:partially_refunded:fulfilled":
      return ["_refund", archiveTriggerAttribute]

    case "approved:free:fulfilled": // TODO: This could be a gift-card and what If i do return?
    case "cancelled:refunded:fulfilled":
      return [archiveTriggerAttribute]

    case "approved:paid:not_required":
    case "approved:partially_refunded:not_required":
      return ["_refund", archiveTriggerAttribute]

    case "approved:free:not_required":
    case "cancelled:voided:unfulfilled":
    case "cancelled:partially_voided:unfulfilled":
    case "cancelled:partially_voided:not_required":
    case "cancelled:refunded:unfulfilled":
    case "cancelled:refunded:not_required":
    case "cancelled:unpaid:unfulfilled":
    case "cancelled:free:unfulfilled":
      return [archiveTriggerAttribute]

    default:
      return []
  }
}

export function getTriggerAttributeName(
  triggerAttribute: UITriggerAttributes,
): string {
  const dictionary: Record<typeof triggerAttribute, string> = {
    _approve: t("apps.orders.actions.approve"),
    _archive: t("apps.orders.actions.archive"),
    _cancel: t("apps.orders.actions.cancel"),
    _capture: t("apps.orders.actions.capture_payment"),
    _refund: t("apps.orders.actions.refund_payment"),
    _unarchive: t("apps.orders.actions.unarchive"),
    _place: t("apps.orders.actions.place"),
    _fulfill: "Mark as fulfilled",
    __cancel_transactions: t("apps.orders.actions.cancel_transactions"),
  }

  return dictionary[triggerAttribute]
}

export function getTriggerAttributeIcon(
  triggerAttribute: UITriggerAttributes,
): DropdownItemProps["icon"] {
  const dictionary: Record<UITriggerAttributes, DropdownItemProps["icon"]> = {
    _archive: "eyeSlash",
    _unarchive: "eye",
    _refund: "creditCard",
    _fulfill: "packageIcon",

    // not shown in dropdown, no need for icons
    _cancel: "keep-space",
    _capture: "keep-space",
    _approve: "keep-space",
    _place: "keep-space",
    __cancel_transactions: "keep-space",
  }

  return dictionary[triggerAttribute]
}
