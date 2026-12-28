import type { GiftCard } from "@commercelayer/sdk"

export type GiftCardDisplayStatus = GiftCard["status"] | "expired"

/**
 * The API has no expired status: a gift card past its `expires_at` keeps the one
 * it had, so it is derived here. Only cards that could still be used read as
 * expired: a draft was never issued and a redeemed one is already spent.
 */
export function getGiftCardDisplayStatus(
  giftCard: Pick<GiftCard, "status" | "expires_at">,
  now: Date = new Date(),
): GiftCardDisplayStatus {
  if (
    (giftCard.status === "active" || giftCard.status === "inactive") &&
    isGiftCardExpired(giftCard, now)
  ) {
    return "expired"
  }

  return giftCard.status
}

export function isGiftCardExpired(
  giftCard: Pick<GiftCard, "expires_at">,
  now: Date = new Date(),
): boolean {
  return giftCard.expires_at != null && new Date(giftCard.expires_at) <= now
}

/**
 * Statuses an expired gift card can have: the same ones
 * `getGiftCardDisplayStatus` badges as expired.
 */
export const expirableStatuses = [
  "inactive",
  "active",
] as const satisfies ReadonlyArray<GiftCard["status"]>

/**
 * The value the url carries for the `expires_at_lteq` filter. It stands for the
 * moment the list is fetched, so a refresh or a shared link does not freeze the
 * date the tab was opened at.
 */
export const expiredAsOfNow = "now"

/**
 * The `expires_at_lteq` value sent to the API: the current time when the url
 * asks for cards expired as of now, nothing otherwise. Kept in step with
 * `isGiftCardExpired`, which also counts a card expiring right now as expired.
 */
export function getExpiresAtLteqFilter(
  formValue: unknown,
  now: Date = new Date(),
): string | undefined {
  const values = Array.isArray(formValue) ? formValue : [formValue]
  if (!values.includes(expiredAsOfNow)) {
    return undefined
  }

  return now.toISOString()
}
