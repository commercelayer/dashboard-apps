import {
  Accordion,
  Alert,
  Button,
  Icon,
  isAllStockTransfersCancelled,
  ResourceLineItems,
  Section,
  Text,
  useAppLinking,
  useConfirmDialog,
  useCoreSdkProvider,
  useTokenProvider,
  useTranslation,
  withSkeletonTemplate,
} from "@commercelayer/app-elements"
import type { Parcel, Shipment, StockTransfer } from "@commercelayer/sdk"
import sumBy from "lodash-es/sumBy"
import { type FC, type ReactNode, useState } from "react"
import { PackedParcels } from "#components/PackedParcels"
import { ParcelEntry } from "#components/ParcelEntry"
import { ParcelModal } from "#components/ParcelModal"
import { PurchaseLabelsModal } from "#components/PurchaseLabelsModal"
import { ShipmentFooter } from "#components/ShipmentFooter"
import { getSortedParcels } from "#data/parcels"
import { useLabelPurchase } from "#hooks/useLabelPurchase"
import { usePickingList } from "#hooks/usePickingList"
import { useShipmentDetails } from "#hooks/useShipmentDetails"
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
    // the parcel being created or edited: `key` empties the form for the next
    const [parcelForm, setParcelForm] = useState<{
      parcel?: Parcel
      key: number
    }>()
    // the parcels created from this page: they open, the others stay closed
    const [createdParcelIds, setCreatedParcelIds] = useState<string[]>([])
    const [showPurchaseLabels, setShowPurchaseLabels] = useState(false)
    // kept here, not in the modal: closing the modal leaves the purchase
    // running, and it still moves the shipment on when it ends
    const labelPurchase = useLabelPurchase(shipment)

    if (isLoading === true) {
      return null
    }

    const openParcelForm = (parcel?: Parcel): void => {
      setParcelForm({ parcel, key: Date.now() })
    }

    return (
      <Section title={viewStatus.title} border="none">
        <BoxContent
          shipment={shipment}
          createdParcelIds={createdParcelIds}
          onEditParcel={openParcelForm}
        />
        <ShipmentFooter
          shipment={shipment}
          onCreateParcel={() => {
            openParcelForm()
          }}
          onPurchaseLabels={() => {
            labelPurchase.reset()
            setShowPurchaseLabels(true)
          }}
        />
        {showPurchaseLabels && (
          <PurchaseLabelsModal
            shipment={shipment}
            labelPurchase={labelPurchase}
            onClose={() => {
              setShowPurchaseLabels(false)
            }}
          />
        )}
        {parcelForm != null && (
          <ParcelModal
            key={parcelForm.key}
            shipment={shipment}
            parcel={parcelForm.parcel}
            onClose={() => {
              setParcelForm(undefined)
            }}
            onCreated={(parcelId) => {
              setCreatedParcelIds((ids) => [...ids, parcelId])
            }}
            onCreateNext={() => {
              openParcelForm()
            }}
          />
        )}
      </Section>
    )
  },
)

const BoxContent: FC<{
  shipment: Shipment
  createdParcelIds: string[]
  /** Opens the parcel form: empty, or with the parcel to edit. */
  onEditParcel: (parcel?: Parcel) => void
}> = ({ shipment, createdParcelIds, onEditParcel }) => {
  switch (shipment.status) {
    case "upcoming":
    case "on_hold":
    case "picking":
      return <PickingList shipment={shipment} />
    case "packing":
      return (
        <PackingList
          shipment={shipment}
          createdParcelIds={createdParcelIds}
          onEditParcel={onEditParcel}
        />
      )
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
        <WhiteCard closed>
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
          <WhiteCard closed>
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
        <WhiteCard closed>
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

const PackingList: FC<{
  shipment: Shipment
  createdParcelIds: string[]
  onEditParcel: (parcel?: Parcel) => void
}> = ({ shipment, createdParcelIds, onEditParcel }) => {
  const { t } = useTranslation()
  const { canUser } = useTokenProvider()
  const { sdkClient } = useCoreSdkProvider()
  const { mutateShipment } = useShipmentDetails(shipment.id)
  const { show: showRemoveDialog, ConfirmDialog } = useConfirmDialog()
  const [parcelToRemove, setParcelToRemove] = useState<Parcel>()
  const pickingList = usePickingList(shipment)
  const parcels = getSortedParcels(shipment)
  const canCreate = canUser("create", "parcels")
  const canUpdate = canUser("update", "parcels")
  const canDestroy = canUser("destroy", "parcels")

  return (
    <>
      <Accordion>
        {pickingList.length > 0 && (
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
              {canCreate && (
                // the last item's border already closes the list
                <div className="mt-6">
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    fullWidth
                    alignItems="center"
                    onClick={() => {
                      onEditParcel()
                    }}
                  >
                    <Icon name="plus" size={16} aria-hidden="true" />
                    {t("apps.shipments.actions.create_parcel")}
                  </Button>
                </div>
              )}
            </WhiteCard>
          </Accordion.Item>
        )}
        {parcels.map((parcel, index) => (
          <ParcelEntry
            // a new parcel is listed before its id comes back from the form:
            // the new key mounts it again, open
            key={
              createdParcelIds.includes(parcel.id)
                ? `${parcel.id}-created`
                : parcel.id
            }
            parcel={parcel}
            position={index + 1}
            defaultOpen={createdParcelIds.includes(parcel.id)}
            onEdit={
              canUpdate
                ? () => {
                    onEditParcel(parcel)
                  }
                : undefined
            }
            onRemove={
              canDestroy
                ? () => {
                    setParcelToRemove(parcel)
                    showRemoveDialog()
                  }
                : undefined
            }
          />
        ))}
      </Accordion>
      <ConfirmDialog
        icon="trash"
        title={t("apps.shipments.details.remove_parcel_title")}
        description={t("apps.shipments.details.remove_parcel_description")}
        confirm={{
          label: t("apps.shipments.actions.remove_parcel"),
          variant: "danger",
          onClick: async () => {
            if (parcelToRemove == null) {
              return
            }
            await sdkClient.parcels.delete(parcelToRemove.id)
            await mutateShipment()
          },
        }}
      />
    </>
  )
}

const PackedList: FC<{ shipment: Shipment }> = ({ shipment }) => {
  const { t } = useTranslation()
  const items = shipment.stock_line_items ?? []

  if ((shipment.parcels?.length ?? 0) > 0) {
    return <PackedParcels shipment={shipment} />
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
        <WhiteCard closed>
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
/**
 * A white card for a list of items. When nothing follows the list, `closed`
 * drops the border and the padding under its last item, as in a `Card`, and
 * the first item's own top padding stands for the card's.
 */
const WhiteCard: FC<{ children: ReactNode; closed?: boolean }> = ({
  children,
  closed = false,
}) => (
  <div
    className={
      closed
        ? "boxed-container bg-white rounded px-6 pb-6"
        : "bg-white rounded p-6"
    }
  >
    {children}
  </div>
)
