import type { FiltersInstructions } from "@commercelayer/app-elements"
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
