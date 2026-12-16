import {
  A,
  Accordion,
  Button,
  CopyToClipboard,
  DescriptionList,
  type DescriptionListItem,
  formatDate,
  getShipmentPurchaseStatus,
  getShipmentRate,
  Hr,
  hasSingleTracking,
  Icon,
  ShipmentTrackingModal,
  useTokenProvider,
  useTranslation,
} from "@commercelayer/app-elements"
import type { Parcel, Shipment } from "@commercelayer/sdk"
import { type FC, type ReactNode, useState } from "react"
import { EntryActions, ParcelEntry } from "#components/ParcelEntry"
import { TrackingNumberModal } from "#components/TrackingNumberModal"
import { getSortedParcels } from "#data/parcels"

interface Props {
  shipment: Shipment
}

/**
 * The parcels once packed. With purchased labels, a Label entry comes first
 * and the tracking goes where the carrier put it: on the label when it gave
 * one number for the whole shipment, on each parcel otherwise. Without
 * labels, each parcel takes its tracking number by hand.
 */
export const PackedParcels: FC<Props> = ({ shipment }) => {
  const { t } = useTranslation()
  const { user, canUser } = useTokenProvider()
  const [trackedParcelId, setTrackedParcelId] = useState<string | null>()
  const [editedParcel, setEditedParcel] = useState<Parcel>()

  const parcels = getSortedParcels(shipment)
  const isPurchased = getShipmentPurchaseStatus(shipment) === "purchased"
  const isSingleTracking = hasSingleTracking(shipment)
  const labelUrls = parcels.flatMap((parcel) =>
    parcel.shipping_label_url != null ? [parcel.shipping_label_url] : [],
  )
  const isDelivered = shipment.status === "delivered"

  const formatFull = (isoDate?: string | null): string | null =>
    isoDate == null
      ? null
      : formatDate({
          format: "full",
          isoDate,
          timezone: user?.timezone,
          locale: user?.locale,
        })

  // one per shipment: the selected rate's date, then the day it was delivered
  const deliveryFact: DescriptionListItem = isDelivered
    ? {
        label: t("apps.shipments.labels.delivered_on"),
        value: formatFull(shipment.delivered_at),
      }
    : {
        label: t("common.estimated_delivery"),
        value: formatEstimatedDelivery(getShipmentRate(shipment), user),
      }

  const trackButton = (parcelId?: string): ReactNode => (
    <Button
      type="button"
      variant="secondary"
      size="small"
      fullWidth
      alignItems="center"
      onClick={() => {
        setTrackedParcelId(parcelId ?? null)
      }}
    >
      <Icon name="mapPin" size={16} aria-hidden="true" />
      {t("apps.shipments.labels.track")}
    </Button>
  )

  const printButton = (href: string, label: string): ReactNode => (
    <A
      href={href}
      target="_blank"
      rel="noreferrer"
      variant="secondary"
      size="small"
      fullWidth
      alignItems="center"
    >
      <Icon name="printer" size={16} aria-hidden="true" />
      {label}
    </A>
  )

  const getParcelTracking = (
    parcel: Parcel,
  ): Pick<Parameters<typeof ParcelEntry>[0], "trackingFacts" | "actions"> => {
    if (isPurchased) {
      if (isSingleTracking) {
        // the label's single number covers this parcel too: only its own
        // label, when each parcel got one
        return labelUrls.length > 1 && parcel.shipping_label_url != null
          ? {
              actions: (
                <EntryActions>
                  {printButton(
                    parcel.shipping_label_url,
                    t("apps.shipments.labels.print_label"),
                  )}
                </EntryActions>
              ),
            }
          : {}
      }
      return {
        trackingFacts: [
          {
            label: t("common.tracking"),
            value: <TrackingNumber value={parcel.tracking_number} />,
          },
          deliveryFact,
        ],
        actions: (
          <EntryActions>
            {parcel.tracking_number != null && trackButton(parcel.id)}
            {parcel.shipping_label_url != null &&
              printButton(
                parcel.shipping_label_url,
                t("apps.shipments.labels.print_label"),
              )}
          </EntryActions>
        ),
      }
    }

    const canEdit = canUser("update", "parcels")
    return {
      trackingFacts: [
        {
          label: t("common.tracking"),
          value:
            parcel.tracking_number != null && parcel.tracking_number !== "" ? (
              <span className="inline-flex items-center gap-2 max-w-full">
                <span className="wrap-anywhere">{parcel.tracking_number}</span>
                {canEdit && (
                  <button
                    type="button"
                    className="text-gray-500 hover:text-gray-800 shrink-0"
                    aria-label={t("apps.shipments.labels.edit_tracking")}
                    onClick={() => {
                      setEditedParcel(parcel)
                    }}
                  >
                    <Icon name="pencilSimple" size={16} aria-hidden="true" />
                  </button>
                )}
              </span>
            ) : canEdit ? (
              <Button
                type="button"
                variant="link"
                className="text-xs"
                onClick={() => {
                  setEditedParcel(parcel)
                }}
              >
                {t("apps.shipments.labels.add_tracking")}
              </Button>
            ) : null,
        },
        isDelivered
          ? deliveryFact
          : {
              label: t("apps.shipments.labels.shipped_on"),
              value: formatFull(shipment.shipped_at),
            },
      ],
    }
  }

  return (
    <>
      <Accordion>
        {isPurchased && (
          <LabelEntry
            shipment={shipment}
            deliveryFact={deliveryFact}
            isSingleTracking={isSingleTracking}
            actions={
              <EntryActions>
                {trackButton()}
                {labelUrls.length === 1 &&
                  labelUrls[0] != null &&
                  printButton(
                    labelUrls[0],
                    t("apps.shipments.labels.print_label"),
                  )}
              </EntryActions>
            }
          />
        )}
        {parcels.map((parcel, index) => (
          <ParcelEntry
            key={parcel.id}
            parcel={parcel}
            position={index + 1}
            defaultOpen
            {...getParcelTracking(parcel)}
          />
        ))}
      </Accordion>
      <ShipmentTrackingModal
        shipment={shipment}
        show={trackedParcelId !== undefined}
        parcelId={trackedParcelId ?? undefined}
        onClose={() => {
          setTrackedParcelId(undefined)
        }}
      />
      {editedParcel != null && (
        <TrackingNumberModal
          key={editedParcel.id}
          shipmentId={shipment.id}
          parcel={editedParcel}
          onClose={() => {
            setEditedParcel(undefined)
          }}
        />
      )}
    </>
  )
}

/**
 * The purchased labels: service and cost, then the tracking number and the
 * delivery date. The purchase date stays in the timeline.
 */
const LabelEntry: FC<{
  shipment: Shipment
  deliveryFact: DescriptionListItem
  isSingleTracking: boolean
  actions: ReactNode
}> = ({ shipment, deliveryFact, isSingleTracking, actions }) => {
  const { t } = useTranslation()
  const rate = getShipmentRate(shipment)
  const trackingNumber = shipment.parcels?.find(
    (parcel) => parcel.tracking_number != null,
  )?.tracking_number

  return (
    <Accordion.Item
      defaultOpen
      header={
        <span className="flex items-center gap-2 font-semibold">
          <Icon name="tag" size={16} aria-hidden="true" />
          {t("apps.shipments.labels.label")}
        </span>
      }
    >
      <div className="bg-white rounded p-6">
        <DescriptionList
          items={[
            {
              label: t("apps.shipments.labels.service"),
              value:
                rate != null
                  ? [rate.carrier, rate.service].join(" · ")
                  : undefined,
            },
            {
              label: t("apps.shipments.labels.cost"),
              value: rate?.formatted_rate,
            },
            {
              label: t("common.tracking"),
              value: isSingleTracking ? (
                <TrackingNumber value={trackingNumber} />
              ) : (
                t("apps.shipments.labels.per_parcel")
              ),
            },
            deliveryFact,
          ]}
        />
        <Hr className="my-6" />
        {actions}
      </div>
    </Accordion.Item>
  )
}

/**
 * The number with its copy button on the left, as in the tracking modal: the
 * button keeps its place whatever the length of the number.
 */
const TrackingNumber: FC<{ value?: string | null }> = ({ value }) =>
  value == null || value === "" ? null : (
    <span className="inline-flex items-center gap-1 max-w-full">
      <CopyToClipboard value={value} showValue={false} className="shrink-0" />
      <span className="wrap-anywhere">{value}</span>
    </span>
  )

function formatEstimatedDelivery(
  rate: ReturnType<typeof getShipmentRate>,
  user: ReturnType<typeof useTokenProvider>["user"],
): string | null {
  if (rate?.delivery_date == null) {
    return null
  }
  return formatDate({
    format: "date",
    isoDate: rate.delivery_date,
    timezone: user?.timezone,
    locale: user?.locale,
  })
}
