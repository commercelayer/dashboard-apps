import {
  Card,
  Dropdown,
  DropdownItem,
  formatDate,
  getReturnDisplayStatus,
  Icon,
  ListItem,
  ResourceStatusBadge,
  Section,
  Text,
  useAppLinking,
  useTokenProvider,
  useTranslation,
  withSkeletonTemplate,
} from "@commercelayer/app-elements"
import type { Return } from "@commercelayer/sdk"
import lowerFirst from "lodash-es/lowerFirst"
import type { FC } from "react"

interface Props {
  returns?: Return[]
}

const returnStatuses = [
  "requested",
  "approved",
  "cancelled",
  "shipped",
  "rejected",
  "received",
  "refunded",
]

const ReturnListItem: FC<{ returnObj: Return; isLast: boolean }> = ({
  returnObj,
  isLast,
}) => {
  const { t } = useTranslation()
  const { user, canAccess } = useTokenProvider()
  const { navigateTo } = useAppLinking()
  const displayStatus = getReturnDisplayStatus(returnObj)

  const navigateToReturn = canAccess("returns")
    ? navigateTo({
        app: "returns",
        resourceId: returnObj.id,
      })
    : null

  return (
    <ListItem padding="y" borderStyle={isLast ? "none" : "dashed"}>
      <div>
        <div className="flex items-center gap-2">
          <Text weight="semibold">
            {t("resources.returns.name")} #{returnObj.number}
          </Text>
          <ResourceStatusBadge status={displayStatus} />
        </div>
        <Text variant="info" size="small">
          {t("common.updated")}{" "}
          {lowerFirst(
            formatDate({
              format: "full",
              isoDate: returnObj.updated_at,
              timezone: user?.timezone,
              locale: user?.locale,
            }),
          )}
        </Text>
      </div>
      {navigateToReturn != null && (
        <Dropdown
          dropdownLabel={<Icon name="dotsThree" size="24" />}
          dropdownItems={
            <DropdownItem
              label={t("apps.orders.actions.view_details")}
              icon="eye"
              {...navigateToReturn}
            />
          }
        />
      )}
    </ListItem>
  )
}

export const OrderReturns = withSkeletonTemplate<Props>(({ returns }) => {
  const visibleReturns =
    returns?.filter((returnObj) => returnStatuses.includes(returnObj.status)) ??
    []

  if (visibleReturns.length === 0) {
    return null
  }

  return (
    <Section title="Returns" border="none">
      <Card
        backgroundColor="light"
        overflow="visible"
        gap="4"
        style={{ paddingTop: 0, paddingBottom: 0 }}
      >
        {visibleReturns.map((returnObj, index) => (
          <ReturnListItem
            key={returnObj.id}
            returnObj={returnObj}
            isLast={index === visibleReturns.length - 1}
          />
        ))}
      </Card>
    </Section>
  )
})
