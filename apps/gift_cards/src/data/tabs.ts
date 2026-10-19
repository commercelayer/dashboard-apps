import type { FormFullValues } from "@commercelayer/app-elements"
import type { GiftCard } from "@commercelayer/sdk"

export interface GiftCardTab {
  /** Tab label, intentionally not localized */
  label: string
  /**
   * Filters for the tab, as form values. They are written to the url query so
   * the active tab survives a refresh and can be shared.
   */
  formValues: FormFullValues
}

/**
 * Statuses a gift card can be listed under: a draft was never issued.
 */
export const listableStatuses = [
  "inactive",
  "active",
  "redeemed",
] as const satisfies ReadonlyArray<GiftCard["status"]>

/**
 * The tabs of the gift cards entry page, one per API status.
 *
 * Expired is deliberately not a tab: the API has no such status (see
 * `getGiftCardDisplayStatus`), so an expired card still appears under its own
 * status, badged as expired.
 */
export const giftCardTabs: GiftCardTab[] = [
  {
    label: "All",
    formValues: {
      status_in: [...listableStatuses],
      viewTitle: "All",
    },
  },
  {
    label: "Active",
    formValues: {
      status_in: ["active"],
      viewTitle: "Active",
    },
  },
  {
    label: "Inactive",
    formValues: {
      status_in: ["inactive"],
      viewTitle: "Inactive",
    },
  },
  {
    label: "Redeemed",
    formValues: {
      status_in: ["redeemed"],
      viewTitle: "Redeemed",
    },
  },
]
