import type { PageHeadingToolbarProps } from "@commercelayer/app-elements"
import type { Shipment } from "@commercelayer/sdk"
import type { FC } from "react"

/**
 * The toolbar of the shipment page. Unlike the other apps, the status actions
 * (Back to picking, Ready to ship) are not in its dropdown: they sit at the
 * bottom of the packing list, as secondary buttons next to the primary one.
 */
export function useShipmentToolbar(_: { shipment: Shipment }): {
  props: PageHeadingToolbarProps
  /** Components to be mounted in page to supports actions in toolbar props (eg: overlays) */
  Components: FC
} {
  return {
    Components: () => <></>,
    props: {
      buttons: [],
    },
  }
}
