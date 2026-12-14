import {
  Accordion,
  Button,
  CopyToClipboard,
  Dropdown,
  DropdownItem,
  formatDate,
  getParcelTrackingDetail,
  getShipmentDisplayStatus,
  getShipmentRate,
  Hr,
  Icon,
  ResourceStatusBadge,
  Section,
  Text,
  useAppLinking,
  useTokenProvider,
  useTrackingDetails,
  useTranslation,
  withSkeletonTemplate,
} from "@commercelayer/app-elements"
import type { Address, Order, Parcel, Shipment } from "@commercelayer/sdk"
import lowerFirst from "lodash-es/lowerFirst"
import { type FC, type ReactNode, useEffect, useRef, useState } from "react"
import type { SetNonNullable, SetRequired } from "type-fest"

interface Props {
  order: Order
}

interface Field {
  label: string
  value: ReactNode
}

/**
 * Splits `19346523/S/001` into the order number and the shipment suffix, which
 * the header shows dimmed.
 */
function splitShipmentNumber(number: string): [string, string] {
  const index = number.indexOf("/")
  return index === -1
    ? [number, ""]
    : [number.slice(0, index), number.slice(index)]
}

function isAwaitingStockTransfer(shipment: Shipment): boolean {
  return (
    shipment.stock_transfers?.some(
      (stockTransfer) =>
        stockTransfer.status !== "completed" &&
        stockTransfer.status !== "cancelled" &&
        stockTransfer.status !== "draft",
    ) ?? false
  )
}

function getParcelsWithTracking(shipment: Shipment): Parcel[] {
  return shipment.parcels?.filter((parcel) => parcel.tracking_number) ?? []
}

/**
 * Only these parcels have something to show in the tracking modal: without
 * events from the carrier, every field in it would read N/A.
 */
function hasTrackingEvents(parcel: Parcel): boolean {
  return getParcelTrackingDetail(parcel) != null
}

/**
 * `Milan (IT)`, or whichever of the two parts the address has.
 */
function formatDestination(address?: Address | null): string | null {
  const city = address?.city
  const country = address?.country_code
  if (city != null && city !== "" && country != null && country !== "") {
    return `${city} (${country})`
  }
  return city || country || null
}

const ShipmentHeader: FC<{ shipment: Shipment }> = ({ shipment }) => {
  const { t } = useTranslation()
  const { user } = useTokenProvider()
  const [orderNumber, suffix] = splitShipmentNumber(shipment.number)

  // spans only: the header is rendered inside the accordion's button, and the
  // spaces between its parts keep them apart in the button's accessible name
  return (
    <span className="block">
      <span className="flex flex-wrap items-center gap-3">
        <Text weight="semibold">
          {t("resources.shipments.name")} #{orderNumber}
          <Text variant="info" weight="regular">
            {suffix}
          </Text>
        </Text>{" "}
        <ResourceStatusBadge
          status={getShipmentDisplayStatus(
            shipment,
            isAwaitingStockTransfer(shipment),
          )}
        />
      </span>{" "}
      <Text size="small" variant="info" className="block">
        {t("common.updated")}{" "}
        {lowerFirst(
          formatDate({
            format: "full",
            isoDate: shipment.updated_at,
            timezone: user?.timezone,
            locale: user?.locale,
          }),
        )}
      </Text>
    </span>
  )
}

/**
 * Label and value pairs in two columns, the right one aligned to the right.
 * Pairs keep their column when the other one is missing, and a row with no
 * values is dropped.
 *
 * Grid placement goes through `style`: the apps get only the utility classes
 * the app-elements stylesheet already contains, and line placement is not
 * among them.
 */
const ShipmentFields: FC<{ rows: Array<[Field | null, Field | null]> }> = ({
  rows,
}) => {
  const visibleRows = rows.filter(
    ([left, right]) => left != null || right != null,
  )

  return (
    <dl className="grid grid-cols-2 gap-6">
      {visibleRows.flatMap(([left, right], rowIndex) =>
        [left, right].map((field, columnIndex) =>
          field == null ? null : (
            <div
              key={field.label}
              className={columnIndex === 0 ? "min-w-0" : "min-w-0 text-right"}
              style={{ gridRow: rowIndex + 1, gridColumn: columnIndex + 1 }}
            >
              <dt>
                <Text variant="info">{field.label}</Text>
              </dt>
              <dd className="font-semibold">{field.value}</dd>
            </div>
          ),
        ),
      )}
    </dl>
  )
}

/**
 * Opens on mount: it is mounted again, with a new key, for each request, so the
 * modal stays outside the dropdown menu that unmounts when an item is clicked.
 */
const ParcelTrackingModal: FC<{
  parcel: Parcel
  shipment: Shipment
}> = ({ parcel, shipment }) => {
  const { TrackingDetailsModal, openTrackingDetails } = useTrackingDetails(
    parcel,
    getShipmentRate(shipment),
  )

  useEffect(() => {
    openTrackingDetails()
  }, [openTrackingDetails])

  return <TrackingDetailsModal />
}

const TrackShipping: FC<{ shipment: Shipment; parcels: Parcel[] }> = ({
  shipment,
  parcels,
}) => {
  const { t } = useTranslation()
  const triggerRef = useRef<HTMLDivElement>(null)
  const [tracked, setTracked] = useState<{
    parcel: Parcel
    request: number
  } | null>(null)

  const track = (parcel: Parcel): void => {
    // the native dialog gives focus back to what had it when it opened: the
    // trigger, rather than a menu item that is gone by the time it closes
    triggerRef.current
      ?.querySelector<HTMLElement>("button")
      ?.focus({ preventScroll: true })
    setTracked((previous) => ({
      parcel,
      request: (previous?.request ?? 0) + 1,
    }))
  }

  const label = (
    <>
      <Icon name="mapPin" size={16} aria-hidden="true" />
      {t("apps.orders.shipments.track_shipping")}
    </>
  )

  return (
    <div ref={triggerRef} className="flex-1 min-w-0">
      {parcels.length === 0 ? (
        // kept in place, so the actions look the same on every shipment; the
        // tracking number can still be read and copied from the fields above
        <Button
          type="button"
          variant="secondary"
          size="small"
          fullWidth
          alignItems="center"
          disabled
        >
          {label}
        </Button>
      ) : parcels.length === 1 && parcels[0] != null ? (
        <Button
          type="button"
          variant="secondary"
          size="small"
          fullWidth
          alignItems="center"
          onClick={() => {
            if (parcels[0] != null) {
              track(parcels[0])
            }
          }}
        >
          {label}
        </Button>
      ) : (
        <Dropdown
          className="w-full"
          menuPosition="bottom-left"
          dropdownLabel={
            <Button
              type="button"
              variant="secondary"
              size="small"
              fullWidth
              alignItems="center"
            >
              {label}
            </Button>
          }
          dropdownItems={parcels.map((parcel) => (
            <DropdownItem
              key={parcel.id}
              label={parcel.tracking_number ?? parcel.id}
              onClick={() => {
                track(parcel)
              }}
            />
          ))}
        />
      )}
      {tracked != null && (
        <ParcelTrackingModal
          key={tracked.request}
          parcel={tracked.parcel}
          shipment={shipment}
        />
      )}
    </div>
  )
}

const ShipmentContent: FC<{ shipment: Shipment; order: Order }> = ({
  shipment,
  order,
}) => {
  const { t } = useTranslation()
  const { user, canAccess } = useTokenProvider()
  const { navigateTo } = useAppLinking()

  const parcelsWithTracking = getParcelsWithTracking(shipment)
  const destination = formatDestination(
    shipment.shipping_address ?? order.shipping_address,
  )

  // once delivered, the actual date replaces the carrier's estimate
  const isDelivered =
    shipment.status === "delivered" && shipment.delivered_at != null
  const arrivalDate = isDelivered
    ? shipment.delivered_at
    : getShipmentRate(shipment)?.delivery_date

  const field = (label: string, value: ReactNode): Field | null =>
    value == null || value === "" ? null : { label, value }

  const rows: Array<[Field | null, Field | null]> = [
    [
      field(t("apps.orders.shipments.origin"), shipment.stock_location?.name),
      field(t("apps.orders.shipments.destination"), destination),
    ],
    [
      field(
        t("resources.shipping_methods.name"),
        shipment.shipping_method?.name,
      ),
      // shown even when empty, so every shipment lists the same fields
      field(
        t("apps.orders.shipments.tracking_number"),
        parcelsWithTracking.length === 0
          ? "-"
          : parcelsWithTracking.map((parcel) => (
              // reversed, so the copy button sits before the number but is
              // read after it, and as the last child it drops its bottom
              // border; through `style`, as the class is not in the stylesheet
              <div
                key={parcel.id}
                className="flex items-center gap-2"
                style={{ flexDirection: "row-reverse" }}
              >
                <span className="break-all">{parcel.tracking_number}</span>
                <CopyToClipboard
                  value={parcel.tracking_number ?? undefined}
                  showValue={false}
                  className="shrink-0"
                />
              </div>
            )),
      ),
    ],
    [
      field(t("apps.orders.shipments.total_items"), shipment.skus_count),
      field(
        isDelivered
          ? t("apps.orders.shipments.delivered")
          : t("common.estimated_delivery"),
        arrivalDate == null
          ? null
          : formatDate({
              format: "date",
              isoDate: arrivalDate,
              timezone: user?.timezone,
              locale: user?.locale,
            }),
      ),
    ],
  ]

  const viewDetails = canAccess("shipments")
    ? navigateTo({ app: "shipments", resourceId: shipment.id })
    : null

  // a borderless white surface on the accordion's gray: `Card` always draws a
  // border, and an override class would lose to its own in the stylesheet order
  return (
    <div className="bg-white rounded p-6">
      <ShipmentFields rows={rows} />
      <Hr className="my-6" />
      <div className="flex flex-wrap gap-4">
        <TrackShipping
          shipment={shipment}
          parcels={parcelsWithTracking.filter(hasTrackingEvents)}
        />
        {/* wrapped like the track button: a button's padding would count
            toward its flex basis and make it wider than its sibling */}
        {viewDetails != null && (
          <div className="flex-1 min-w-0">
            <Button
              variant="secondary"
              size="small"
              fullWidth
              alignItems="center"
              {...viewDetails}
            >
              {t("apps.orders.shipments.view_details")}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

function hasShipments(
  order: Order,
): order is SetRequired<SetNonNullable<Order, "shipments">, "shipments"> {
  return (
    order.shipments != null &&
    order.shipments.length > 0 &&
    order.shipments.filter((shipment) =>
      ["draft", "cancelled"].includes(shipment.status),
    ).length === 0
  )
}

export const OrderShipments = withSkeletonTemplate<Props>(({ order }) => {
  const { t } = useTranslation()

  if (!hasShipments(order)) {
    return null
  }

  return (
    <Section
      title={t("resources.shipments.name", {
        count: order.shipments.length,
      })}
      border="none"
    >
      <Accordion headingLevel={3}>
        {order.shipments.map((shipment, index) => (
          <Accordion.Item
            key={shipment.id}
            header={<ShipmentHeader shipment={shipment} />}
            defaultOpen={index === 0}
          >
            <ShipmentContent shipment={shipment} order={order} />
          </Accordion.Item>
        ))}
      </Accordion>
    </Section>
  )
})
