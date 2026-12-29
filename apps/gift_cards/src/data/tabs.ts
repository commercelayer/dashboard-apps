import type { FormFullValues } from "@commercelayer/app-elements"
import type { GiftCard } from "@commercelayer/sdk"
import { expirableStatuses, expiredAsOfNow } from "#data/giftCardStatus"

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
 * The tabs of the gift cards entry page: one per API status, plus Expired.
 *
 * The API has no expired status (see `getGiftCardDisplayStatus`), so the
 * Expired tab filters by expiry date instead, and an expired card also stays
 * under its own status tab, badged as expired. Expired lists only the statuses
 * badged as expired, so every row in it reads the same.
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
  {
    label: "Expired",
    formValues: {
      status_in: [...expirableStatuses],
      expires_at_lteq: [expiredAsOfNow],
      viewTitle: "Expired",
    },
  },
]
