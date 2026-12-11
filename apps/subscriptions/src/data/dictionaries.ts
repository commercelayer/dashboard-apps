import type {
  BadgeProps,
  IconProps,
  TriggerAttribute,
} from "@commercelayer/app-elements"
import type {
  OrderSubscription,
  OrderSubscriptionUpdate,
} from "@commercelayer/sdk"

type ActionVariant = "primary" | "secondary"

interface TriggerAction {
  triggerAttribute: UITriggerAttributes
  variant?: ActionVariant
  hidden?: true
}

export function getOrderSubscriptionTriggerAction(
  orderSubscription: OrderSubscription,
): TriggerAction | undefined {
  const status = orderSubscription.status
  switch (status) {
    case "pending":
    case "inactive":
      return { triggerAttribute: "_activate" }
    case "active":
      return { triggerAttribute: "_deactivate" }
    default:
      return undefined
  }
}

type UITriggerAttributes = Extract<
  TriggerAttribute<OrderSubscriptionUpdate>,
  "_activate" | "_deactivate" | "_cancel"
>

export function getOrderSubscriptionTriggerActionName(
  triggerAttribute: UITriggerAttributes,
): string {
  const dictionary: Record<typeof triggerAttribute, string> = {
    _activate: "Activate",
    _deactivate: "Deactivate",
    _cancel: "Cancel",
  }

  return dictionary[triggerAttribute]
}

export function getOrderSubscriptionTriggerActionIcon(
  triggerAttribute: UITriggerAttributes,
): IconProps["name"] {
  const dictionary: Record<typeof triggerAttribute, IconProps["name"]> = {
    _activate: "playCircle",
    _deactivate: "stopCircle",
    _cancel: "xCircle",
  }

  return dictionary[triggerAttribute]
}

/**
 * Badge variant for a subscription status. `pending` is recoverable rather than
 * broken — it warns; the terminal and dormant states are neutral.
 */
export function getSubscriptionStatusBadgeVariant(
  status: OrderSubscription["status"],
): BadgeProps["variant"] {
  switch (status) {
    case "active":
    case "running":
      return "success"
    case "pending":
      return "warning"
    default:
      return "secondary"
  }
}

export function getSubscriptionStatusName(
  status: OrderSubscription["status"],
): string {
  switch (status) {
    case "active":
      return "Active"
    case "running":
      return "Running"
    case "pending":
      return "Pending"
    case "inactive":
      return "Inactive"
    case "draft":
      return "Draft"
    case "cancelled":
      return "Cancelled"
    default:
      return ""
  }
}

/**
 * A negative action turns the subscription off: the toolbar dropdown lists it
 * at the bottom, right above Cancel.
 */
export function isOrderSubscriptionTriggerActionNegative(
  triggerAttribute: UITriggerAttributes,
): boolean {
  return triggerAttribute === "_deactivate"
}
