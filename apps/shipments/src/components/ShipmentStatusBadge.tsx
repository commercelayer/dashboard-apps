import {
  getShipmentDisplayStatus,
  ResourceStatusBadge,
} from "@commercelayer/app-elements"
import type { Shipment } from "@commercelayer/sdk"

interface Props {
  shipment: Shipment
  className?: string
}

/**
 * The shipment's display status, as a badge.
 *
 * Shared by the page title, the Status column and — on mobile, where that column
 * is hidden — the name cell, so the three can never drift apart. A shipment held
 * by stock transfers reads as a plain hold everywhere: the list loads no
 * transfers, so it could not tell, and the reason is given next to the updated
 * date instead.
 */
export function ShipmentStatusBadge({
  shipment,
  className,
}: Props): React.JSX.Element {
  return (
    <ResourceStatusBadge
      status={getShipmentDisplayStatus(shipment)}
      className={className}
    />
  )
}
