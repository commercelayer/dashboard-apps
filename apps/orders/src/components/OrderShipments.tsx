import {
  Accordion,
  Button,
  CopyToClipboard,
  DescriptionList,
  type DescriptionListItem,
  formatDate,
  getShipmentDisplayStatus,
  getShipmentRate,
  getTrackableParcels,
  Hr,
  Icon,
  ResourceStatusBadge,
  Section,
  ShipmentTrackingModal,
  Text,
  useAppLinking,
  useTokenProvider,
  useTranslation,
  withSkeletonTemplate,
} from "@commercelayer/app-elements"
import type { Address, Order, Shipment } from "@commercelayer/sdk"
import lowerFirst from "lodash-es/lowerFirst"
import sumBy from "lodash-es/sumBy"
import { type FC, useState } from "react"
import type { SetNonNullable, SetRequired } from "type-fest"

interface Props {
  order: Order
}

/** Past this many tracking numbers, the card lists one less and links the rest. */
const maxTrackingNumbers = 3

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

/**
 * Transfers still bringing items to the shipment's stock location: the
 * shipment stays on hold while there is one.
 */
function getActiveStockTransfers(
  shipment: Shipment,
): NonNullable<Shipment["stock_transfers"]> {
  return (
    shipment.stock_transfers?.filter(
      (stockTransfer) =>
        stockTransfer.status !== "completed" &&
        stockTransfer.status !== "cancelled" &&
        stockTransfer.status !== "draft",
    ) ?? []
  )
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
  const activeStockTransfers = getActiveStockTransfers(shipment)
  const [firstStockTransfer] = activeStockTransfers

  // the badge is a plain hold, as on the shipment page and in its list: the
  // reason is given next to the updated date
  const waitingFor =
    firstStockTransfer == null
      ? null
      : activeStockTransfers.length === 1
        ? t("apps.orders.shipments.waiting_for_stock_transfer", {
            number: firstStockTransfer.number,
          })
        : t("apps.orders.shipments.waiting_for_stock_transfers", {
            count: activeStockTransfers.length,
          })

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
        <ResourceStatusBadge status={getShipmentDisplayStatus(shipment)} />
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
        {waitingFor != null && ` · ${waitingFor}`}
      </Text>
    </span>
  )
}

/**
 * Every tracking number on its own line, each with its copy button: customer
 * care copies them one by one. Past the limit, the rest are on the shipment
 * page.
 */
const TrackingNumbers: FC<{
  numbers: string[]
  shipmentLink: ReturnType<ReturnType<typeof useAppLinking>["navigateTo"]>
}> = ({ numbers, shipmentLink }) => {
  const { t } = useTranslation()

  const shown =
    numbers.length > maxTrackingNumbers
      ? numbers.slice(0, maxTrackingNumbers - 1)
      : numbers
  const hidden = numbers.length - shown.length

  return (
    <span className="flex flex-col items-end gap-1">
      {shown.map((number) => (
        // reversed, so the copy button sits before the number but is read
        // after it, and as the last child it drops its bottom border
        <span key={number} className="flex flex-row-reverse items-center gap-2">
          <span className="break-all">{number}</span>
          <CopyToClipboard
            value={number}
            showValue={false}
            className="shrink-0"
          />
        </span>
      ))}
      {hidden > 0 &&
        (shipmentLink != null ? (
          <a {...shipmentLink}>
            {t("apps.orders.shipments.more_tracking_numbers", {
              count: hidden,
            })}
          </a>
        ) : (
          t("apps.orders.shipments.more_tracking_numbers", { count: hidden })
        ))}
    </span>
  )
}

const ShipmentContent: FC<{ shipment: Shipment; order: Order }> = ({
  shipment,
  order,
}) => {
  const { t } = useTranslation()
  const { user, canAccess } = useTokenProvider()
  const { navigateTo } = useAppLinking()
  const [isTracking, setIsTracking] = useState(false)

  const rate = getShipmentRate(shipment)
  // labels bought through a carrier: without one, tracking numbers are typed
  // in by hand and there is nothing to track
  const hasCarrier = rate != null
  const trackableParcels = getTrackableParcels(shipment)
  const parcelsCount = shipment.parcels?.length ?? 0
  // as on the shipment page: the items at the location plus those still
  // arriving by stock transfer, which have no stock line item yet
  const itemsCount =
    shipment.stock_line_items != null
      ? sumBy(shipment.stock_line_items, "quantity") +
        sumBy(getActiveStockTransfers(shipment), "quantity")
      : (shipment.skus_count ?? 0)

  const isDelivered =
    shipment.status === "delivered" && shipment.delivered_at != null

  // one date per shipment: once delivered, the actual date; before, the
  // carrier's estimate or, without a carrier, the date it was shipped on
  const [dateLabel, isoDate] = isDelivered
    ? [t("apps.orders.shipments.delivered_on"), shipment.delivered_at]
    : hasCarrier
      ? [t("common.estimated_delivery"), rate.delivery_date]
      : [t("apps.orders.shipments.shipped_on"), shipment.shipped_at]

  const shipmentLink = canAccess("shipments")
    ? navigateTo({ app: "shipments", resourceId: shipment.id })
    : null

  const items: DescriptionListItem[] = [
    {
      label: t("apps.orders.shipments.origin"),
      value: shipment.stock_location?.name,
    },
    {
      label: t("apps.orders.shipments.destination"),
      value: formatDestination(
        shipment.shipping_address ?? order.shipping_address,
      ),
    },
    {
      label: t("resources.shipping_methods.name"),
      value: shipment.shipping_method?.name,
    },
    {
      label: t("apps.orders.shipments.tracking_number", {
        count: Math.max(trackableParcels.length, 1),
      }),
      // shown even when empty, so every shipment lists the same fields
      value:
        trackableParcels.length === 0 ? null : (
          <TrackingNumbers
            numbers={trackableParcels.flatMap((parcel) =>
              parcel.tracking_number == null ? [] : [parcel.tracking_number],
            )}
            shipmentLink={shipmentLink}
          />
        ),
    },
    {
      label: t("apps.orders.shipments.items"),
      value:
        parcelsCount > 1
          ? `${t("common.parcel_item", { count: itemsCount })} · ${t(
              "apps.orders.shipments.parcels_count",
              { count: parcelsCount },
            )}`
          : t("common.parcel_item", { count: itemsCount }),
    },
    {
      label: dateLabel,
      value:
        isoDate == null
          ? null
          : formatDate({
              format: "date",
              isoDate,
              timezone: user?.timezone,
              locale: user?.locale,
            }),
    },
  ]

  const canTrack = hasCarrier && trackableParcels.length > 0

  // a borderless white surface on the accordion's gray: `Card` always draws a
  // border, and an override class would lose to its own in the stylesheet order
  return (
    <div className="bg-white rounded p-6">
      <DescriptionList items={items} />
      {(canTrack || shipmentLink != null) && (
        <>
          <Hr className="my-6" />
          {/* each button is wrapped: a button's padding would count toward
              its flex basis and make it wider than its sibling */}
          <div className="flex flex-wrap gap-4">
            {canTrack && (
              <div className="flex-1 min-w-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  fullWidth
                  alignItems="center"
                  onClick={() => {
                    setIsTracking(true)
                  }}
                >
                  <Icon name="mapPin" size={16} aria-hidden="true" />
                  {t("apps.orders.shipments.track")}
                </Button>
                <ShipmentTrackingModal
                  shipment={shipment}
                  show={isTracking}
                  onClose={() => {
                    setIsTracking(false)
                  }}
                />
              </div>
            )}
            {shipmentLink != null && (
              <div className="flex-1 min-w-0">
                <Button
                  variant="secondary"
                  size="small"
                  fullWidth
                  alignItems="center"
                  {...shipmentLink}
                >
                  {t("apps.orders.actions.view_details")}
                </Button>
              </div>
            )}
          </div>
        </>
      )}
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
