import type { FiltersInstructions } from "@commercelayer/app-elements"
import { expiredAsOfNow, getExpiresAtLteqFilter } from "#data/giftCardStatus"
import { listableStatuses } from "#data/tabs"

export const instructions: FiltersInstructions = [
  {
    label: "Markets",
    type: "options",
    sdk: {
      predicate: "market_id_in",
    },
    render: {
      component: "inputSelect",
      props: {
        fieldForLabel: "name",
        fieldForValue: "id",
        resource: "markets",
        searchBy: "name_i_cont",
        sortBy: { attribute: "name", direction: "asc" },
        hideWhenSingleItem: true,
        filters: {
          disabled_at_null: true,
        },
      },
    },
  },
  {
    label: "Status",
    type: "options",
    // the tab owns the status, so the status field would only contradict it
    hidden: true,
    sdk: {
      predicate: "status_in",
      defaultOptions: [...listableStatuses],
    },
    render: {
      component: "inputSelect",
      props: {
        options: [
          { value: "draft", label: "Draft", isHidden: true },
          { value: "inactive", label: "Inactive" },
          { value: "active", label: "Active" },
          { value: "redeemed", label: "Redeemed" },
        ],
      },
    },
  },
  {
    label: "Expired",
    type: "options",
    // only the Expired tab sets it, so there is no field to show
    hidden: true,
    sdk: {
      predicate: "expires_at_lteq",
      parseFormValue: (value) => getExpiresAtLteqFilter(value),
    },
    render: {
      component: "inputToggleButton",
      props: {
        mode: "single",
        options: [{ value: expiredAsOfNow, label: "Expired", isHidden: true }],
      },
    },
  },
  {
    label: "Search",
    type: "textSearch",
    sdk: {
      predicate: "gift_card_recipient_email_or_code_cont",
    },
    render: {
      component: "searchBar",
    },
  },
]
