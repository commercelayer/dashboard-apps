import {
  Alert,
  Button,
  EmptyState,
  formatDateWithPredicate,
  PageLayout,
  ResourceAttachments,
  SkeletonTemplate,
  Spacer,
  useAppLinking,
  useTokenProvider,
  useTranslation,
} from "@commercelayer/app-elements"
import { ResourceInfoBlocks } from "dashboard-apps-common/src/components/ResourceInfoBlocks"
import { getResourceModalButton } from "dashboard-apps-common/src/helpers/resourceModal"
import { useRoute } from "wouter"
import { ShipmentAddresses } from "#components/ShipmentAddresses"
import { ShipmentInfo } from "#components/ShipmentInfo"
import { ShipmentItemsBox } from "#components/ShipmentItemsBox"
import { ShipmentStatusBadge } from "#components/ShipmentStatusBadge"
import { ShipmentTimeline } from "#components/ShipmentTimeline"
import { appRoutes } from "#data/routes"
import { useWaitingForStockTransfersLabel } from "#hooks/useActiveStockTransfers"
import { useShipmentDetails } from "#hooks/useShipmentDetails"

function ShipmentDetails(): React.JSX.Element {
  const {
    canUser,
    settings: { mode, extras },
    user,
  } = useTokenProvider()
  const [, params] = useRoute<{ shipmentId: string }>(appRoutes.details.path)
  const { goBack } = useAppLinking()
  const { t } = useTranslation()

  const shipmentId = params?.shipmentId ?? ""

  const { shipment, isLoading, error, mutateShipment, purchaseError } =
    useShipmentDetails(shipmentId)
  const waitingForStockTransfers = useWaitingForStockTransfersLabel(shipment)

  if (shipmentId === undefined || !canUser("read", "orders") || error != null) {
    return (
      <PageLayout
        title={t("resources.shipments.name_other")}
        navigationButton={{
          onClick: () => {
            goBack({
              defaultRelativePath: appRoutes.home.makePath({}),
            })
          },
          label: "",
          icon: "arrowLeft",
          variant: "button",
        }}
        mode={mode}
      >
        <EmptyState
          title={t("common.not_authorized")}
          description={t("common.not_authorized_description")}
          action={
            <Button
              variant="primary"
              onClick={() => {
                goBack({
                  defaultRelativePath: appRoutes.home.makePath({}),
                })
              }}
            >
              {t("common.go_back")}
            </Button>
          }
        />
      </PageLayout>
    )
  }

  const pageTitle = `${t("resources.shipments.name")} #${shipment.number}`

  // no menu of actions: every status change sits under the main box, and the
  // order and the customer are links in the facts above it
  const toolbarButtons =
    extras?.openResourceModal != null
      ? [getResourceModalButton("shipments", shipment.id, extras)]
      : []

  return (
    <PageLayout
      mode={mode}
      toolbar={{ buttons: toolbarButtons }}
      title={
        <SkeletonTemplate isLoading={isLoading}>
          {pageTitle}
          <ShipmentStatusBadge shipment={shipment} />
        </SkeletonTemplate>
      }
      description={
        <SkeletonTemplate isLoading={isLoading}>
          {formatDateWithPredicate({
            predicate: t("common.updated"),
            isoDate: shipment.updated_at,
            timezone: user?.timezone,
            locale: user?.locale,
            format: "full",
          })}
          {waitingForStockTransfers != null && ` · ${waitingForStockTransfers}`}
        </SkeletonTemplate>
      }
      navigationButton={{
        onClick: () => {
          goBack({
            currentResourceId: shipmentId,
            defaultRelativePath: appRoutes.home.makePath({}),
          })
        },
        label: "",
        icon: "arrowLeft",
        variant: "button",
      }}
      // no bottom gap under the heading: the main column opens with a
      // `Spacer top="14"`, which is what the sidebar column lines up with
      gap="only-top"
      fullWidth
      alert={
        // only while buying labels is still the next step: a shipment moved on
        // without them keeps the error of its last attempt
        shipment.status === "packing" &&
        purchaseError != null && <Alert status="error">{purchaseError}</Alert>
      }
      sidebar={
        <SkeletonTemplate isLoading={isLoading}>
          <ShipmentAddresses shipment={shipment} />
          <Spacer top={{ base: "14", lg: "10" }}>
            <ResourceInfoBlocks
              resource={shipment}
              onUpdated={async () => {
                void mutateShipment()
              }}
            />
          </Spacer>
        </SkeletonTemplate>
      }
      // stays last at every width: stacked, it follows the sidebar instead of
      // letting the sidebar sink to the bottom of the page
    >
      <SkeletonTemplate isLoading={isLoading}>
        <ShipmentInfo shipment={shipment} />
        <Spacer top="14">
          <ShipmentItemsBox shipment={shipment} />
        </Spacer>
        <Spacer top="14">
          <ResourceAttachments
            resourceType="shipments"
            resourceId={shipment.id}
          />
        </Spacer>
        <Spacer top="14">
          <ShipmentTimeline shipment={shipment} />
        </Spacer>
      </SkeletonTemplate>
    </PageLayout>
  )
}

export default ShipmentDetails
