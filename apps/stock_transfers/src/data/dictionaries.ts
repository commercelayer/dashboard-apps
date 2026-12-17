import type {
  DropdownItemProps,
  TriggerAttribute,
} from "@commercelayer/app-elements"
import type { StockTransfer, StockTransferUpdate } from "@commercelayer/sdk"

type ActionVariant = "primary" | "secondary"

interface TriggerAction {
  triggerAttribute: UITriggerAttributes
  variant?: ActionVariant
  /**
   * Not a button in the page: the action shows only in the toolbar dropdown.
   * Cancel is always one of them, in every status. The other actions have
   * their button next to the stock items, and the dropdown leaves them out.
   */
  hidden?: true
}

export function getStockTransferTriggerActions(
  stockTransfer: StockTransfer,
): TriggerAction[] {
  switch (stockTransfer.status) {
    case "upcoming":
    case "on_hold":
      return [
        { triggerAttribute: "_cancel", hidden: true },
        { triggerAttribute: "_picking", variant: "primary" },
      ]
    case "picking":
      return [
        {
          triggerAttribute: "_cancel",
          hidden: true,
        },
        {
          triggerAttribute: "_on_hold",
          variant: "secondary",
        },
        {
          triggerAttribute: "_in_transit",
          variant: "primary",
        },
      ]
    case "in_transit":
      return [
        {
          triggerAttribute: "_cancel",
          hidden: true,
        },
        {
          triggerAttribute: "_complete",
          variant: "primary",
        },
      ]
    default:
      return []
  }
}

type UITriggerAttributes = Extract<
  TriggerAttribute<StockTransferUpdate>,
  | "_upcoming"
  | "_on_hold"
  | "_picking"
  | "_in_transit"
  | "_complete"
  | "_cancel"
>

export function getStockTransferTriggerAttributeName(
  triggerAttribute: UITriggerAttributes,
): string {
  const dictionary: Record<typeof triggerAttribute, string> = {
    _upcoming: "Mark upcoming",
    _on_hold: "Put on hold",
    _picking: "Start picking",
    _in_transit: "Mark in transit",
    _complete: "Complete",
    _cancel: "Cancel",
  }

  return dictionary[triggerAttribute]
}

/**
 * The icon of a trigger in the toolbar dropdown.
 */
export function getStockTransferTriggerAttributeIcon(
  triggerAttribute: UITriggerAttributes,
): DropdownItemProps["icon"] {
  const dictionary: Record<typeof triggerAttribute, DropdownItemProps["icon"]> =
    {
      _upcoming: "calendarBlank",
      _on_hold: "pause",
      _picking: "handGrabbing",
      _in_transit: "truck",
      _complete: "flagCheckered",
      _cancel: "xCircle",
    }

  return dictionary[triggerAttribute]
}

/**
 * Cancel is the only trigger that throws the transfer away.
 */
export function getStockTransferTriggerAttributeVariant(
  triggerAttribute: UITriggerAttributes,
): DropdownItemProps["variant"] {
  if (triggerAttribute === "_cancel") {
    return "danger"
  }

  return undefined
}
