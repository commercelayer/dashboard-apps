import {
  Accordion,
  Alert,
  Button,
  Hr,
  Icon,
  isAllStockTransfersCancelled,
  ResourceLineItems,
  Section,
  Text,
  useAppLinking,
  useTokenProvider,
  useTranslation,
  withSkeletonTemplate,
} from "@commercelayer/app-elements"
import type { Shipment, StockTransfer } from "@commercelayer/sdk"
import sumBy from "lodash-es/sumBy"
import type { FC, ReactNode } from "react"
import { useLocation } from "wouter"
import { ShipmentFooter } from "#components/ShipmentFooter"
import { ShipmentParcels } from "#components/ShipmentParcels"
import { appRoutes } from "#data/routes"
import { usePickingList } from "#hooks/usePickingList"
import { useStockTransfersList } from "#hooks/useStockTransfersList"
import { useViewStatus } from "#hooks/useViewStatus"

interface Props {
  shipment: Shipment
}

/**
 * The main box of the shipment page: what is left to pick or pack, then the
 * parcels, with the status changes under it.
 */
export const ShipmentItemsBox = withSkeletonTemplate<Props>(
  ({ shipment, isLoading }) => {
    const viewStatus = useViewStatus(shipment)

    if (isLoading === true) {
      return null
    }

    return (
      <Section title={viewStatus.title} border="none">
        <BoxContent shipment={shipment} />
        <ShipmentFooter shipment={shipment} />
      </Section>
    )
  },
)

const BoxContent: FC<{ shipment: Shipment }> = ({ shipment }) => {
  switch (shipment.status) {
    case "upcoming":
    case "on_hold":
    case "picking":
      return <PickingList shipment={shipment} />
    case "packing":
      return <PackingList shipment={shipment} />
    default:
      return <PackedList shipment={shipment} />
  }
}

const PickingList: FC<{ shipment: Shipment }> = ({ shipment }) => {
  const { t } = useTranslation()
  const pickingList = usePickingList(shipment)
  const arrivingList = useStockTransfersList(shipment)

  if (pickingList.length === 0 && arrivingList.length === 0) {
    return <NoItems shipment={shipment} />
  }

  if (arrivingList.length === 0) {
    return (
      <GrayBox>
        <WhiteCard>
          <ResourceLineItems items={pickingList} />
        </WhiteCard>
      </GrayBox>
    )
  }

  return (
    <Accordion>
      {pickingList.length > 0 && (
        <Accordion.Item
          collapsible={false}
          header={
            <EntryHeader
              icon="packageIcon"
              title={t("apps.shipments.details.to_pick")}
              suffix={sumBy(pickingList, "quantity")}
            />
          }
        >
          <WhiteCard>
            <ResourceLineItems items={pickingList} />
          </WhiteCard>
        </Accordion.Item>
      )}
      <Accordion.Item
        collapsible={false}
        header={
          <EntryHeader
            icon="truck"
            title={t("apps.shipments.details.arriving")}
            suffix={sumBy(arrivingList, "quantity")}
          />
        }
      >
        <WhiteCard>
          <ResourceLineItems
            items={arrivingList}
            renderItemDetails={(item) => {
              const transfer = arrivingList.find(
                (arriving) => arriving.id === item.id,
              )?.transfer
              return transfer == null ? null : (
                <TransferLine transfer={transfer} />
              )
            }}
          />
        </WhiteCard>
      </Accordion.Item>
    </Accordion>
  )
}

const PackingList: FC<{ shipment: Shipment }> = ({ shipment }) => {
  const { t } = useTranslation()
  const [, setLocation] = useLocation()
  const pickingList = usePickingList(shipment)
  const hasParcels = (shipment.parcels?.length ?? 0) > 0

  return (
    <div className="flex flex-col gap-4">
      {pickingList.length > 0 && (
        <Accordion>
          <Accordion.Item
            defaultOpen
            header={
              <EntryHeader
                icon="stack"
                title={t("apps.shipments.details.to_pack")}
                suffix={sumBy(pickingList, "quantity")}
              />
            }
          >
            <WhiteCard>
              <ResourceLineItems items={pickingList} />
              <Hr className="my-6" />
              <Button
                type="button"
                variant="secondary"
                size="small"
                fullWidth
                alignItems="center"
                onClick={() => {
                  setLocation(
                    appRoutes.packing.makePath({ shipmentId: shipment.id }),
                  )
                }}
              >
                <Icon name="plus" size={16} aria-hidden="true" />
                {t("apps.shipments.actions.create_parcel")}
              </Button>
            </WhiteCard>
          </Accordion.Item>
        </Accordion>
      )}
      {hasParcels && <ShipmentParcels shipment={shipment} />}
    </div>
  )
}

const PackedList: FC<{ shipment: Shipment }> = ({ shipment }) => {
  const { t } = useTranslation()
  const items = shipment.stock_line_items ?? []

  if ((shipment.parcels?.length ?? 0) > 0) {
    return <ShipmentParcels shipment={shipment} />
  }

  if (items.length === 0) {
    return <NoItems shipment={shipment} />
  }

  return (
    <Accordion>
      <Accordion.Item
        collapsible={false}
        header={
          <EntryHeader
            icon="packageIcon"
            title={
              shipment.status === "ready_to_ship"
                ? t("apps.shipments.details.packed_items")
                : t("apps.shipments.details.shipped_items")
            }
            suffix={t("common.parcel_item", {
              count: sumBy(items, "quantity"),
            })}
          />
        }
      >
        <WhiteCard>
          <ResourceLineItems items={items} />
        </WhiteCard>
      </Accordion.Item>
    </Accordion>
  )
}

const NoItems: FC<{ shipment: Shipment }> = ({ shipment }) => {
  const { t } = useTranslation()
  // the next step, when every transfer is cancelled, is still to be decided
  return isAllStockTransfersCancelled(shipment) ? (
    <Alert status="error">
      {t("apps.shipments.details.all_stock_transfers_cancelled")}
    </Alert>
  ) : (
    <Text variant="info">{t("apps.shipments.details.no_items")}</Text>
  )
}

/**
 * `Transfer #2025591 · Picking at Paris Warehouse`: the transfer is handled in
 * its own app, so this is information only, with a link to it.
 */
const TransferLine: FC<{ transfer: StockTransfer }> = ({ transfer }) => {
  const { t } = useTranslation()
  const { canAccess } = useTokenProvider()
  const { navigateTo } = useAppLinking()
  const location = transfer.origin_stock_location?.name

  const label = t("apps.shipments.details.transfer_number", {
    number: transfer.number,
  })

  const state =
    location == null
      ? null
      : transfer.status === "upcoming"
        ? t("apps.shipments.details.transfer_upcoming_from", { location })
        : transfer.status === "on_hold"
          ? t("apps.shipments.details.transfer_on_hold_at", { location })
          : transfer.status === "picking"
            ? t("apps.shipments.details.transfer_picking_at", { location })
            : transfer.status === "in_transit"
              ? t("apps.shipments.details.transfer_in_transit_from", {
                  location,
                })
              : null

  return (
    <Text size="small" variant="info" tag="div" className="mt-1">
      {canAccess("stock_transfers") ? (
        <a
          className="underline"
          {...navigateTo({ app: "stock_transfers", resourceId: transfer.id })}
        >
          {label}
        </a>
      ) : (
        label
      )}
      {state != null && ` · ${state}`}
    </Text>
  )
}

const EntryHeader: FC<{
  icon: "packageIcon" | "truck" | "stack"
  title: string
  suffix?: ReactNode
}> = ({ icon, title, suffix }) => (
  <span className="flex items-center gap-2 font-semibold">
    <Icon name={icon} size={16} aria-hidden="true" />
    {title}
    {suffix != null && (
      <span className="text-gray-500 font-normal">{suffix}</span>
    )}
  </span>
)

const GrayBox: FC<{ children: ReactNode }> = ({ children }) => (
  <div className="bg-gray-50 rounded p-6">{children}</div>
)

/**
 * A borderless white surface on the box's gray: `Card` always draws a border.
 */
const WhiteCard: FC<{ children: ReactNode }> = ({ children }) => (
  <div className="bg-white rounded p-6">{children}</div>
)
