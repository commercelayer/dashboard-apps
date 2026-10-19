import {
  PageLayout,
  Spacer,
  Tab,
  Tabs,
  useAppLinking,
  useResourceFilters,
  useTokenProvider,
} from "@commercelayer/app-elements"
import { type FC, useEffect, useMemo } from "react"
import { useLocation, useRoute } from "wouter"
import { navigate, useSearch } from "wouter/use-browser-location"
import { useGiftCardsTableColumns } from "#components/giftCardsTableColumns"
import { ListEmptyState } from "#components/ListEmptyState"
import { instructions } from "#data/filters"
import { appRoutes } from "#data/routes"
import { giftCardsTableSettings } from "#data/tableSettings"
import { type GiftCardTab, giftCardTabs } from "#data/tabs"

const GiftCardList: FC = () => {
  const { canUser } = useTokenProvider()
  const { navigateTo } = useAppLinking()
  const queryString = useSearch()
  const [, setLocation] = useLocation()

  /** The tab is kept in the url via `viewTitle`, so a refresh or a shared link restores it. */
  const [activeTabIndex, activeTab] = useMemo(() => {
    const index = getActiveTabIndex(giftCardTabs, queryString)
    return [index, giftCardTabs[index] as GiftCardTab] as const
  }, [queryString])

  const {
    FilteredTable,
    FiltersBar,
    FiltersDrawer,
    adapters,
    hasActiveFilter,
  } = useResourceFilters({
    instructions,
    tableSettings: giftCardsTableSettings,
  })

  const columns = useGiftCardsTableColumns()

  const handleFiltersUpdate = (queryString: string): void => {
    navigate(`?${queryString}`, { replace: true })
  }

  /**
   * Landing without a tab in the url would show the first tab as active while
   * none of its filters are applied, so they are written once. Filters already in
   * the url win, so an inbound link keeps filtering by what it asked for.
   *
   * Only on the list's own route: the list also stays mounted under the details
   * drawer, whose url must not pick up the tab's filters.
   */
  const [isListRoute] = useRoute(appRoutes.home.path)
  const hasTabInUrl = new URLSearchParams(queryString).get("viewTitle") != null
  useEffect(() => {
    if (isListRoute && !hasTabInUrl) {
      const incomingFilters = Object.entries(
        adapters.adaptUrlQueryToFormValues({ queryString }),
      ).filter(([, value]) => hasFilterValue(value))

      navigate(
        `?${adapters.adaptFormValuesToUrlQuery({
          formValues: {
            ...activeTab.formValues,
            ...Object.fromEntries(incomingFilters),
          },
        })}`,
        { replace: true },
      )
    }
  }, [isListRoute, hasTabInUrl])

  const table = (
    <FilteredTable
      type="gift_cards"
      columns={columns}
      query={{
        fields: {
          gift_cards: [
            "id",
            "code",
            "status",
            "currency_code",
            "formatted_balance",
            "formatted_initial_balance",
            "created_at",
            "updated_at",
            "expires_at",
            "reference",
            "gift_card_recipient",
            "tags",
          ],
          tags: ["id", "name"],
        },
        // the Customer column reads the recipient's customer, or its email;
        // the Tags column reads the tags
        include: [
          "gift_card_recipient",
          "gift_card_recipient.customer",
          "tags",
        ],
        pageSize: 25,
      }}
      // columns the user turns on may not fit: past that point the table
      // scrolls sideways rather than squeezing them
      layout="fit-or-scroll"
      hideTitle
      getRowHref={(giftCard) =>
        navigateTo({ app: "gift_cards", resourceId: giftCard.id })?.href
      }
      onRowClick={(giftCard, event) => {
        navigateTo({ app: "gift_cards", resourceId: giftCard.id })?.onClick(
          event as React.MouseEvent<HTMLAnchorElement>,
        )
      }}
      emptyState={
        <ListEmptyState scope={hasActiveFilter ? "userFiltered" : "history"} />
      }
    />
  )

  return (
    <PageLayout
      title="Gift cards"
      fullWidth
      toolbar={{
        buttons: canUser("create", "gift_cards")
          ? [
              {
                icon: "plus",
                label: "New gift card",
                size: "small",
                onClick: () => {
                  setLocation(appRoutes.new.makePath({}))
                },
              },
            ]
          : undefined,
      }}
    >
      {/* Remounted per tab so `Tabs` (which owns its active index internally)
          picks up the tab restored from the url. */}
      <Tabs
        key={activeTabIndex}
        defaultTab={activeTabIndex}
        onTabSwitch={(index) => {
          const tab = giftCardTabs[index]
          if (tab == null || index === activeTabIndex) {
            return
          }
          // switching tab replaces the filters with the tab's own ones
          navigate(
            `?${adapters.adaptFormValuesToUrlQuery({
              formValues: tab.formValues,
            })}`,
            { replace: true },
          )
        }}
      >
        {giftCardTabs.map((tab) => (
          <Tab key={tab.label} name={tab.label}>
            {/* The tab's own filters are the baseline: only what the user adds
                on top of them shows up as a removable pill. The spacer brings the
                gap below the tab bar to 24px: 16 from the panel, 8 from here. */}
            <Spacer top="2">
              <FiltersBar
                queryString={queryString}
                onUpdate={handleFiltersUpdate}
                defaultValues={tab.formValues}
                searchBarDebounceMs={1000}
              />
            </Spacer>
            <Spacer bottom="14">{table}</Spacer>
          </Tab>
        ))}
      </Tabs>

      <FiltersDrawer onUpdate={handleFiltersUpdate} />
    </PageLayout>
  )
}

/**
 * The tab named by the url's `viewTitle`, falling back to the first one when the
 * url names none or one that no longer exists.
 */
function getActiveTabIndex(tabs: GiftCardTab[], queryString: string): number {
  const viewTitle = new URLSearchParams(queryString).get("viewTitle")
  const index = tabs.findIndex((tab) => tab.formValues.viewTitle === viewTitle)
  if (index === -1) {
    return 0
  }
  return index
}

/**
 * Whether a filter value is actually set. Not `lodash/isEmpty`, which reports
 * booleans and numbers as empty and would drop them.
 */
function hasFilterValue(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.length > 0
  }
  return value != null && value !== ""
}

export default GiftCardList
