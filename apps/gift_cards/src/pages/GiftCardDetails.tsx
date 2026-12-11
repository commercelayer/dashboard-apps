import {
  GenericPageNotFound,
  maskGiftCardCode,
  PageHeading,
  type PageHeadingProps,
  type PageProps,
  SkeletonTemplate,
  Spacer,
  Tab,
  Tabs,
  useAppLinking,
  useConfirmDialog,
  useCoreSdkProvider,
  useOverlay,
  useTokenProvider,
} from "@commercelayer/app-elements"
import type { GiftCard } from "@commercelayer/sdk"
import { ResourceInfoBlocks } from "dashboard-apps-common/src/components/ResourceInfoBlocks"
import { getResourceModalButton } from "dashboard-apps-common/src/helpers/resourceModal"
import { type FC, useMemo, useState } from "react"
import { useLocation } from "wouter"
import { useSearch } from "wouter/use-browser-location"
import { BadgeStatus } from "#components/BadgeStatus"
import { BalanceLog } from "#components/BalanceLog"
import { DetailsImage } from "#components/DetailsImage"
import { DetailsInfo } from "#components/DetailsInfo"
import { GiftCardTimeline } from "#components/GiftCardTimeline"
import { isGiftCardExpired } from "#data/giftCardStatus"
import { appRoutes } from "#data/routes"
import {
  giftCardIncludeAttribute,
  useGiftCardDetails,
} from "#hooks/useGiftCardDetails"

const GiftCardDetails: FC<PageProps<typeof appRoutes.details>> = ({
  params,
}) => {
  const {
    settings: { extras },
  } = useTokenProvider()
  const [, setLocation] = useLocation()
  const { sdkClient } = useCoreSdkProvider()
  const { canUser } = useTokenProvider()
  const { goBack } = useAppLinking()

  const giftCardId = params?.giftCardId
  const { giftCard, isLoading, error, mutateGiftCard } =
    useGiftCardDetails(giftCardId)

  const queryString = useSearch()

  // The drawer is driven by the route: it is open for as long as this component
  // is mounted, and closing it means navigating away.
  const { Overlay: DetailsDrawer } = useOverlay({ initialOpen: true })

  const closeDrawer = (): void => {
    // `goBack` returns to another app when the gift card was opened from one;
    // within the app it falls back to the list, keeping the url's filters.
    const search = new URLSearchParams(queryString).toString()
    goBack({
      currentResourceId: giftCardId,
      defaultRelativePath:
        search !== ""
          ? appRoutes.home.makePath({}, search)
          : appRoutes.home.makePath({}),
    })
  }

  const { show: showDeleteDialog, ConfirmDialog } = useConfirmDialog()
  const [isUpdating, setIsUpdating] = useState(false)

  // the resource inspector is the only button left in the toolbar: every
  // action on the gift card is an item of its dropdown
  const toolbarButtons = useMemo<
    NonNullable<PageHeadingProps["toolbar"]>["buttons"]
  >(() => {
    if (extras?.openResourceModal == null) {
      return []
    }

    return [getResourceModalButton("gift_cards", giftCardId, extras)]
  }, [extras, giftCardId])

  const toolbarDropdownItems = useMemo<
    NonNullable<PageHeadingProps["toolbar"]>["dropdownItems"]
  >(() => {
    const statusAction = getStatusAction(giftCard)
    const statusItem = statusAction != null &&
      canUser("update", "gift_cards") && {
        label: statusAction.label,
        icon: statusAction.icon,
        disabled: isUpdating,
        onClick: () => {
          setIsUpdating(true)
          void sdkClient.gift_cards[statusAction.trigger](giftCard.id, {
            include: giftCardIncludeAttribute,
          })
            .then(mutateGiftCard)
            .finally(() => {
              setIsUpdating(false)
            })
        },
      }
    const isNegativeStatusAction = statusAction?.isNegative === true

    return [
      [
        !isNegativeStatusAction && statusItem,
        canUser("update", "gift_cards") && {
          label: "Edit",
          icon: "pencilSimple" as const,
          onClick: () => {
            setLocation(
              appRoutes.edit.makePath(
                { giftCardId },
                new URLSearchParams(queryString).toString(),
              ),
            )
          },
        },
        // a negative action sits right above Delete
        isNegativeStatusAction && statusItem,
        canUser("destroy", "gift_cards") && {
          label: "Delete",
          icon: "trash" as const,
          variant: "danger" as const,
          onClick: () => {
            showDeleteDialog()
          },
        },
      ].filter((o) => o !== false),
    ]
  }, [giftCard, isUpdating])

  if (error != null) {
    return <GenericPageNotFound />
  }

  // masked, as in the list: the full code is in the Info block
  const pageTitle = `Gift card ${maskGiftCardCode(giftCard.code)}`

  return (
    <DetailsDrawer drawer onBackdropClick={closeDrawer}>
      <div className="p-6">
        <PageHeading
          title={
            <SkeletonTemplate isLoading={isLoading}>
              {pageTitle}
              <BadgeStatus
                status={giftCard?.status}
                expires_at={giftCard?.expires_at}
              />
            </SkeletonTemplate>
          }
          navigationButton={{
            onClick: closeDrawer,
            label: "",
            icon: "x",
            variant: "button",
          }}
          toolbar={{
            buttons: toolbarButtons,
            dropdownItems: toolbarDropdownItems,
          }}
          gap="none"
        />
        <SkeletonTemplate isLoading={isLoading}>
          <Spacer top="14">
            <Tabs>
              <Tab name="Overview">
                <Spacer top="6">
                  <DetailsInfo giftCard={giftCard} />
                </Spacer>
                <Spacer top="14">
                  <DetailsImage giftCard={giftCard} />
                </Spacer>
                <Spacer top="14">
                  <ResourceInfoBlocks
                    resource={giftCard}
                    onUpdated={async () => {
                      void mutateGiftCard()
                    }}
                  />
                </Spacer>
                <Spacer top="14">
                  <GiftCardTimeline giftCard={giftCard} />
                </Spacer>
              </Tab>
              <Tab name="Balance log">
                <Spacer top="6">
                  <BalanceLog giftCardId={giftCard.id} />
                </Spacer>
              </Tab>
            </Tabs>
          </Spacer>
        </SkeletonTemplate>

        {canUser("destroy", "gift_cards") && (
          <ConfirmDialog
            icon="trash"
            title={`Delete gift card ${maskGiftCardCode(giftCard.code)}`}
            description="This action cannot be undone."
            confirm={{
              label: "Delete gift card",
              variant: "danger",
              onClick: async () => {
                await sdkClient.gift_cards.delete(giftCard.id)
                setLocation(appRoutes.home.makePath({}))
              },
            }}
          />
        )}
      </div>
    </DetailsDrawer>
  )
}

export default GiftCardDetails

interface StatusAction {
  label: string
  icon: "shoppingBag" | "playCircle" | "stopCircle"
  trigger: "_purchase" | "_activate" | "_deactivate"
  /** Turns the gift card off: it goes at the bottom, right above Delete. */
  isNegative: boolean
}

/**
 * The action that moves the gift card to its next status. An expired card has
 * none whatever its status: moving the expiration date forward, from Edit, is
 * what brings it back.
 */
function getStatusAction(giftCard: GiftCard): StatusAction | null {
  if (isGiftCardExpired(giftCard)) {
    return null
  }

  if (giftCard.status === "draft") {
    return {
      label: "Purchase",
      icon: "shoppingBag",
      trigger: "_purchase",
      isNegative: false,
    }
  }

  if (giftCard.status === "inactive") {
    return {
      label: "Activate",
      icon: "playCircle",
      trigger: "_activate",
      isNegative: false,
    }
  }

  if (giftCard.status === "active") {
    return {
      label: "Deactivate",
      icon: "stopCircle",
      trigger: "_deactivate",
      isNegative: true,
    }
  }

  return null
}
