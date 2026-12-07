import type {
  DropdownItemProps,
  PageHeadingToolbarProps,
} from "@commercelayer/app-elements"
import type { Shipment } from "@commercelayer/sdk"
import type { FC } from "react"
import { useTriggerAttribute } from "#hooks/useTriggerAttribute"
import { type Action, useViewStatus } from "#hooks/useViewStatus"

export function useShipmentToolbar({ shipment }: { shipment: Shipment }): {
  props: PageHeadingToolbarProps
  /** Components to be mounted in page to supports actions in toolbar props (eg: overlays) */
  Components: FC
} {
  const { trigger } = useTriggerAttribute(shipment.id)
  const viewStatus = useViewStatus(shipment)

  const dropdownItems =
    viewStatus.contextActions?.map((action) => ({
      label: action.label,
      icon: getContextActionIcon(action.triggerAttribute),
      onClick: () => {
        if (action.triggerAttribute === "_create_parcel") {
          return
        }

        void trigger(action.triggerAttribute)
      },
    })) ?? []

  return {
    Components: () => <></>,
    props: {
      buttons: [],
      dropdownItems: [dropdownItems],
    },
  }
}

/**
 * The icon of an action in the toolbar dropdown: Back to picking and Ready to
 * ship are the only ones the dropdown shows.
 */
function getContextActionIcon(
  triggerAttribute: Action["triggerAttribute"],
): DropdownItemProps["icon"] {
  if (triggerAttribute === "_picking") {
    return "handGrabbing"
  }

  if (triggerAttribute === "_ready_to_ship") {
    return "sealCheck"
  }

  return undefined
}
