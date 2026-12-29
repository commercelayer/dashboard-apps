import {
  A,
  Alert,
  Badge,
  Button,
  Card,
  CodeEditor,
  Dropdown,
  DropdownItem,
  type DropdownItemProps,
  formatDate,
  formatDateWithPredicate,
  formatNumber,
  GenericPageNotFound,
  getPromotionDisplayStatus,
  Icon,
  Input,
  isMockedId,
  ListItem,
  type PageHeadingProps,
  PageLayout,
  type PageProps,
  Section,
  SkeletonTemplate,
  Spacer,
  Stack,
  StackCell,
  Text,
  type UseResourceListConfig,
  useAppLinking,
  useConfirmDialog,
  useCoreSdkProvider,
  useResourceList,
  useTokenProvider,
  withSkeletonTemplate,
} from "@commercelayer/app-elements"
import type { FlexPromotion } from "@commercelayer/sdk"
import { ResourceInfoBlocks } from "dashboard-apps-common/src/components/ResourceInfoBlocks"
import { getResourceModalButton } from "dashboard-apps-common/src/helpers/resourceModal"
import { chunk } from "lodash-es"
import { type ReactNode, type Ref, useMemo, useRef, useState } from "react"
import { Link, useLocation } from "wouter"
import { CouponList } from "#components/CouponList"
import { SectionFlexRules } from "#components/FlexRuleBuilder"
import {
  appPromotionsReferenceOrigin,
  promotionConfig,
} from "#data/promotions/config"
import { appRoutes } from "#data/routes"
import { ruleBuilderConfig } from "#data/ruleBuilder/config"
import { usePromotionRules } from "#data/ruleBuilder/usePromotionRules"
import { usePromotion } from "#hooks/usePromotion"
import type { Promotion } from "#types"

function Page(
  props: PageProps<typeof appRoutes.promotionDetails>,
): React.JSX.Element {
  const {
    settings: { mode, extras },
  } = useTokenProvider()
  const { goBack } = useAppLinking()

  const [, setLocation] = useLocation()

  const { isLoading, promotion, mutatePromotion, error } = usePromotion(
    props.params.promotionId,
  )

  const viaApi = isGeneratedViaApi(promotion)

  const displayStatus = useDisplayStatus(promotion.id)
  const { sdkClient } = useCoreSdkProvider()

  const { show: showDeleteDialog, ConfirmDialog } = useConfirmDialog()

  const pageTitle = promotion.name

  const statusToggle = getStatusToggle(displayStatus.isEnabled)

  const statusToggleItem: DropdownItemProps = {
    label: statusToggle.label,
    icon: statusToggle.icon,
    onClick: () => {
      void sdkClient[promotion.type]
        .update({
          id: promotion.id,
          _disable: displayStatus.isEnabled,
          _enable: !displayStatus.isEnabled,
        })
        .then(() => {
          void mutatePromotion()
        })
    },
  }

  // a single group: the toolbar dropdown has no separators, and the resource
  // inspector is the only button left in the toolbar
  const dropdownItems: DropdownItemProps[] = []

  if (!statusToggle.isNegative) {
    dropdownItems.push(statusToggleItem)
  }

  dropdownItems.push({
    label: "Edit",
    icon: "pencilSimple",
    onClick: () => {
      setLocation(
        appRoutes.editPromotion.makePath({
          promotionId: props.params.promotionId,
        }),
      )
    },
  })

  const toolbar: PageHeadingProps["toolbar"] = {
    buttons: [],
    dropdownItems: [dropdownItems],
  }

  if (extras?.openResourceModal != null) {
    const resourceInspectorButton = getResourceModalButton(
      promotion.type,
      promotion.id,
      extras,
    )
    toolbar.buttons?.push(resourceInspectorButton)
  }

  if (promotion.type === "flex_promotions") {
    toolbar.dropdownItems?.[0]?.push({
      label: "Duplicate",
      icon: "copy",
      onClick: () => {
        void sdkClient.flex_promotions
          .create({
            expires_at: promotion.expires_at,
            starts_at: promotion.starts_at,
            name: `${promotion.name} (copy)`,
            rules: promotion.rules,
            _disable: true,
          })
          .then((promotion) => {
            setLocation(
              appRoutes.promotionDetails.makePath({
                promotionId: promotion.id,
              }),
            )
          })
      },
    })
  }

  // a negative action sits right above Delete
  if (statusToggle.isNegative) {
    toolbar.dropdownItems?.[0]?.push(statusToggleItem)
  }

  // last, after Duplicate
  toolbar.dropdownItems?.[0]?.push({
    label: "Delete",
    icon: "trash",
    variant: "danger",
    onClick: () => {
      showDeleteDialog()
    },
  })

  if (error != null) {
    return <GenericPageNotFound />
  }

  return (
    <PageLayout
      title={
        <SkeletonTemplate isLoading={isLoading}>
          {pageTitle}
          <Badge
            variant={
              displayStatus.status === "active" ? "success" : "secondary"
            }
            className="inline-block align-middle ml-2"
          >
            {displayStatus.label.toLowerCase()}
          </Badge>
        </SkeletonTemplate>
      }
      overlay={props.overlay}
      scrollToTop
      toolbar={toolbar}
      mode={mode}
      gap="only-top"
      navigationButton={{
        label: "",
        icon: "arrowLeft",
        variant: "button",
        onClick() {
          goBack({
            currentResourceId: promotion.id,
            defaultRelativePath: appRoutes.home.makePath({}),
          })
        },
      }}
      fullWidth
      alert={
        !isLoading &&
        viaApi &&
        promotion.type !== "flex_promotions" && (
          <Alert status="info">
            This promotion is generated via API. Ask developers for details. If
            issues arise, just disable it.
          </Alert>
        )
      }
      sidebar={
        <SkeletonTemplate isLoading={isLoading}>
          <ResourceInfoBlocks
            resource={promotion}
            onUpdated={async () => {
              void mutatePromotion()
            }}
          />
        </SkeletonTemplate>
      }
      // the flex check belongs at the very bottom, below the sidebar, and only
      // flex promotions have one
    >
      <SkeletonTemplate isLoading={isLoading}>
        <ConfirmDialog
          icon="trash"
          title={`Delete promotion ${promotion.name}`}
          description="This action cannot be undone."
          confirm={{
            label: "Delete",
            variant: "danger",
            onClick: async () => {
              // the delete lives on the concrete promotion type, not on `promotions`
              await sdkClient[promotion.type].delete(promotion.id)
              setLocation(appRoutes.home.makePath({}))
            },
          }}
        />
        <SectionInfo promotion={promotion} />

        {promotion.type === "flex_promotions" && (
          <>
            <Spacer top="14">
              <SectionFlexRules promotion={promotion} />
            </Spacer>
          </>
        )}

        {promotion.type !== "flex_promotions" && (
          <>
            <Spacer top="14">
              <SectionActivationRules promotionId={props.params.promotionId} />
            </Spacer>
          </>
        )}

        {/* the coupons list, previously a tab of its own */}
        {!isMockedId(promotion.id) && (
          <Spacer top="14">
            <CouponList promotion={promotion} />
          </Spacer>
        )}
      </SkeletonTemplate>

      {promotion.type === "flex_promotions" ? (
        <SkeletonTemplate isLoading={isLoading}>
          <Spacer top="14" bottom="4">
            <SectionCheck promotion={promotion} />
          </Spacer>
        </SkeletonTemplate>
      ) : undefined}
    </PageLayout>
  )
}

function SectionCheck({
  promotion,
}: {
  promotion: Extract<Promotion, FlexPromotion>
}) {
  const {
    settings: { accessToken, domain, organizationSlug },
  } = useTokenProvider()

  const [results, setResults] = useState<any>()

  const matches = results?.data?.filter((d: { match: boolean }) => d.match)

  return (
    <Section title="Check">
      <Spacer top="4">
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            const orderId = new FormData(event.currentTarget).get("orderId")

            void fetch(
              `https://${organizationSlug}.${domain}/api/flex_promotions/${promotion.id}/check/${orderId?.toString()}`,
              {
                method: "GET",
                headers: {
                  authorization: `Bearer ${accessToken}`,
                  "content-type": "application/vnd.api+json",
                },
              },
            )
              .then(async (response) => await response.json())
              .then(async (json) => {
                setResults(json)
              })
          }}
        >
          <Input
            name="orderId"
            aria-label="Order ID"
            placeholder="Order id"
            style={{ paddingTop: "6px", paddingBottom: "6px" }}
          />
          <Button type="submit" style={{ border: "none" }} size="small">
            Check
          </Button>
        </form>
        {results != null && (
          <Spacer top="4">
            <Text size="small">
              <Spacer bottom="1">
                {matches == null
                  ? "Oops, something went wrong 😱"
                  : matches.length > 0
                    ? "Hurray! It matches 🎉"
                    : "So sad, it doesn't match 😢"}
              </Spacer>
            </Text>
            {results.data?.map((rule: any) => (
              <CheckItem key={rule.id} rule={rule} />
            ))}
          </Spacer>
        )}
      </Spacer>
    </Section>
  )
}

function CheckItem({ rule }: { rule: any }): React.JSX.Element {
  const [show, setShow] = useState(false)

  type ExtractRef<T> = T extends { ref?: Ref<infer R> } ? R | null : never
  const ref = useRef<ExtractRef<Parameters<typeof CodeEditor>[0]>>(null)

  return (
    <div>
      <Spacer top="4">
        <Card
          overflow="visible"
          gap="4"
          style={{
            backgroundColor:
              rule.match === true
                ? "var(--color-green-50)"
                : "var(--color-red-50)",
            color:
              rule.match === true
                ? "var(--color-green-700)"
                : "var(--color-red-700)",
          }}
        >
          <div>
            <button
              type="button"
              onClick={() => {
                setShow(!show)
              }}
              className="flex items-center justify-between w-full gap-2"
            >
              <div className="text-left">{rule.name}</div>
              <Icon
                name={show ? "caretDown" : "caretRight"}
                size={16}
                className="shrink-0"
              />
            </button>
            {show && (
              <Spacer top="4">
                <CodeEditor
                  ref={ref}
                  readOnly
                  language="json"
                  value={JSON.stringify(rule, undefined, 2)}
                  jsonSchema="none"
                  height={550}
                />
              </Spacer>
            )}
          </div>
        </Card>
      </Spacer>
    </div>
  )
}

/**
 * The action that flips the promotion's status: an enabled promotion can be
 * disabled, a disabled one enabled.
 */
function getStatusToggle(isEnabled: boolean): {
  label: string
  icon: "stopCircle" | "playCircle"
  /** Turns the promotion off: it goes at the bottom, right above Delete. */
  isNegative: boolean
} {
  if (isEnabled) {
    return { label: "Disable", icon: "stopCircle", isNegative: true }
  }

  return { label: "Enable", icon: "playCircle", isNegative: false }
}

const isGeneratedViaApi = (promotion: Promotion): boolean =>
  promotion.reference_origin !== appPromotionsReferenceOrigin

const useDisplayStatus = (promotionId: string) => {
  const { user } = useTokenProvider()
  const { promotion } = usePromotion(promotionId)

  const displayStatus = useMemo(() => {
    const displayStatus = getPromotionDisplayStatus(promotion)

    let statusDescription = ""
    switch (displayStatus.status) {
      case "used":
        statusDescription = "Usage limit exceeded"
        break
      case "disabled":
        if (promotion.disabled_at != null) {
          statusDescription = formatDateWithPredicate({
            predicate: "Disabled",
            isoDate: promotion.disabled_at,
            format: "distanceToNow",
            timezone: user?.timezone,
          })
        }
        break
      case "active":
        statusDescription = formatDateWithPredicate({
          predicate: "Expires",
          isoDate: promotion.expires_at,
          format: "distanceToNow",
          timezone: user?.timezone,
        })
        break
      case "expired":
        statusDescription = formatDateWithPredicate({
          predicate: "Expired",
          isoDate: promotion.expires_at,
          format: "distanceToNow",
          timezone: user?.timezone,
        })
        break
      case "upcoming":
        statusDescription = formatDateWithPredicate({
          predicate: "Active",
          isoDate: promotion.starts_at,
          format: "distanceToNow",
          timezone: user?.timezone,
        })
        break
    }

    return {
      ...displayStatus,
      isEnabled: displayStatus.status !== "disabled",
      statusDescription,
    }
  }, [promotion])

  return displayStatus
}

/**
 * What the promotion gives, when it runs, how it competes with the others and what
 * it applies to.
 *
 * The cells are listed first and then paired into `Stack` rows, so the conditional
 * ones never leave a hole: consecutive stacks merge their borders and read as one
 * grid, and a lone trailing cell is the remainder of an odd count. The first five
 * are always there; `Apply to` (not for flex promotions, which carry their scope in
 * their rules), `Priority` and `Options` follow only when they have something to say.
 *
 * The coupon count comes from the coupons list rather than the `coupons_count`
 * attribute, which flex promotions do not have.
 *
 * The per-type extras still render underneath, since a few types (external, free
 * gift, buy X pay Y) carry information of their own.
 */
const SectionInfo = withSkeletonTemplate<{
  promotion: Promotion
}>(({ promotion }) => {
  const { user } = useTokenProvider()
  const config = promotionConfig[promotion.type]

  const query = useMemo<UseResourceListConfig<"coupons">["query"]>(() => {
    return {
      filters: {
        promotion_rule_promotion_id_eq: promotion.id,
      },
      sort: ["-updated_at"],
      pageSize: 10,
    }
  }, [promotion.id])

  const { meta } = useResourceList({
    type: "coupons",
    query,
  })

  const cells: Array<{ label: string; value: ReactNode }> = [
    {
      label:
        promotion.type === "fixed_price_promotions"
          ? "Fixed price"
          : "Discount",
      value: (
        <config.StatusDescription
          // @ts-expect-error TS cannot infer the right promotion
          promotion={promotion}
        />
      ),
    },
    {
      label: "Coupons",
      value: formatNumber({ value: meta?.recordCount, locale: user?.locale }),
    },
    {
      label: "Started on",
      value:
        promotion.starts_at == null
          ? undefined
          : formatDate({
              isoDate: promotion.starts_at,
              format: "full",
              timezone: user?.timezone,
              showCurrentYear: true,
            }),
    },
    {
      label: "Expires on",
      value:
        promotion.expires_at == null
          ? undefined
          : formatDate({
              isoDate: promotion.expires_at,
              format: "full",
              timezone: user?.timezone,
              showCurrentYear: true,
            }),
    },
    {
      label: "Usage",
      value: (
        <>
          {promotion.total_usage_count}
          {promotion.total_usage_limit != null &&
            ` / ${promotion.total_usage_limit}`}
        </>
      ),
    },
  ]

  if (promotion.type !== "flex_promotions") {
    cells.push({
      // a free gift's SKU list is the gifts themselves, as the form names it
      label:
        promotion.type === "free_gift_promotions"
          ? "Free gift products"
          : "Apply to",
      // most specific scope first
      value:
        promotion.sku_list?.name ?? promotion.market?.name ?? "All products",
    })
  }

  if (promotion.priority != null) {
    cells.push({ label: "Priority", value: promotion.priority })
  }

  if (promotion.exclusive === true) {
    cells.push({
      label: "Options",
      value: <Badge variant="secondary">exclusive</Badge>,
    })
  }

  return (
    <>
      {chunk(cells, 2).map((row) => (
        <Stack key={row[0]?.label} size="small">
          {row.map(({ label, value }) => (
            <StackCell key={label} label={label}>
              {value}
            </StackCell>
          ))}
        </Stack>
      ))}
      <config.DetailsSectionInfo
        // @ts-expect-error TS cannot infer the right promotion
        promotion={promotion}
      />
    </>
  )
})

const SectionActivationRules = withSkeletonTemplate<{
  promotionId: string
}>(({ promotionId }) => {
  const { sdkClient } = useCoreSdkProvider()
  const [, setLocation] = useLocation()
  const {
    isLoading: isLoadingPromotion,
    promotion,
    mutatePromotion,
  } = usePromotion(promotionId)
  const { isLoading: isLoadingRules, rules } = usePromotionRules(promotion)

  const addActivationRuleLink = appRoutes.newPromotionActivationRule.makePath({
    promotionId: promotion.id,
  })

  const hasRules = rules.length > 0

  return (
    <SkeletonTemplate isLoading={isLoadingPromotion || isLoadingRules}>
      <Section
        title="Apply when"
        border="none"
        actionButton={
          hasRules ? (
            <Link href={addActivationRuleLink} asChild>
              <A href="" variant="secondary" size="mini" alignItems="center">
                <Icon name="plus" />
                Rule
              </A>
            </Link>
          ) : undefined
        }
      >
        {hasRules ? (
          <Card backgroundColor="light" overflow="visible" gap="4">
            {rules.map((rule, index) => {
              const showOperatorLabel =
                "configKey" in rule &&
                ruleBuilderConfig[rule.configKey]?.operators != null &&
                Object.keys(ruleBuilderConfig[rule.configKey]?.operators ?? {})
                  .length > 1

              return (
                <Spacer key={rule.key} top={index > 0 ? "2" : undefined}>
                  <Card overflow="visible" gap="4">
                    <ListItem padding="none" borderStyle="none">
                      <div>
                        {`${rule.label} `}
                        {`${showOperatorLabel ? `${rule.matcherLabel} ` : ""}`}
                        {rule.values.map((value, i, list) => (
                          <span key={value}>
                            <b>{value}</b>
                            {i < list.length - 1 ? <>,&nbsp;</> : null}
                          </span>
                        ))}
                        {rule.suffixLabel != null && ` ${rule.suffixLabel}`}
                      </div>
                      {rule.valid && (
                        <div>
                          <Dropdown
                            dropdownItems={
                              <>
                                <DropdownItem
                                  label="Delete"
                                  variant="danger"
                                  onClick={() => {
                                    switch (rule.promotionRule.type) {
                                      case "custom_promotion_rules": {
                                        void sdkClient.custom_promotion_rules
                                          .update({
                                            id: rule.promotionRule.id,
                                            filters: {
                                              ...rule.promotionRule.filters,
                                              [rule.predicate]: undefined,
                                            },
                                          })
                                          .then(async () => {
                                            return await mutatePromotion()
                                          })
                                        break
                                      }

                                      case "sku_list_promotion_rules": {
                                        void sdkClient.sku_list_promotion_rules
                                          .delete(rule.promotionRule.id)
                                          .then(async () => {
                                            return await mutatePromotion()
                                          })
                                        break
                                      }
                                    }
                                  }}
                                />
                              </>
                            }
                            dropdownLabel={
                              <Button
                                variant="circle"
                                aria-label="Rule actions"
                              >
                                <Icon name="dotsThree" size={24} />
                              </Button>
                            }
                          />
                        </div>
                      )}
                    </ListItem>
                  </Card>
                </Spacer>
              )
            })}
          </Card>
        ) : (
          <ListItem
            alignIcon="center"
            icon={<Icon name="sliders" size={32} />}
            paddingSize="6"
            variant="boxed"
          >
            <Text>
              Define the application rules to target specific orders for the
              promotion.
            </Text>
            <Button
              alignItems="center"
              size="small"
              variant="secondary"
              onClick={() => {
                setLocation(addActivationRuleLink)
              }}
            >
              <Icon name="plus" size={16} />
              Rule
            </Button>
          </ListItem>
        )}
      </Section>
    </SkeletonTemplate>
  )
})

export default Page
