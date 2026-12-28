import type { Parcel, Shipment } from "@commercelayer/sdk"

/**
 * The parcels of the shipment in the order they were created, which is not
 * the order the API lists them in: their numbers (#1, #2, …) follow it, and
 * the last one is the one the next parcel takes its defaults from.
 */
export function getSortedParcels(shipment: Shipment): Parcel[] {
  return [...(shipment.parcels ?? [])].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  )
}
