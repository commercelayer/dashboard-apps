import type { Shipment, StockTransfer } from "@commercelayer/sdk"
import { renderHook } from "@testing-library/react"
import { makeShipment } from "#mocks"
import { useViewStatus } from "./useViewStatus"

const stockLineItem = {
  type: "stock_line_items",
  id: "sli-1",
  created_at: "",
  updated_at: "",
  sku_code: "HAT",
  quantity: 2,
} as const

const parcelWithAllItems = {
  type: "parcels",
  id: "parcel-1",
  created_at: "",
  updated_at: "",
  parcel_line_items: [
    {
      type: "parcel_line_items",
      id: "pli-1",
      created_at: "",
      updated_at: "",
      sku_code: "HAT",
      name: "Hat",
      quantity: 2,
    },
  ],
} as const

const activeTransfer = {
  type: "stock_transfers",
  id: "st-1",
  created_at: "",
  updated_at: "",
  number: "2025591",
  status: "picking",
  quantity: 1,
} as StockTransfer

function makeTestShipment(shipment: Partial<Shipment>): Shipment {
  return {
    ...makeShipment(),
    stock_line_items: [stockLineItem],
    parcels: [],
    carrier_accounts: [],
    ...shipment,
  }
}

function getFooter(shipment: Shipment) {
  return renderHook(() => useViewStatus(shipment)).result.current.footer
}

describe("useViewStatus", () => {
  test("picking can be put on hold or packed", () => {
    const footer = getFooter(makeTestShipment({ status: "picking" }))
    expect(footer.actions.map((a) => a.triggerAttribute)).toEqual([
      "_on_hold",
      "_create_parcel",
    ])
  })

  test("upcoming, picking waits for every stock transfer", () => {
    const waiting = getFooter(
      makeTestShipment({
        status: "upcoming",
        stock_transfers: [{ ...activeTransfer, status: "upcoming" }],
      }),
    )
    expect(waiting.actions[0]).toMatchObject({
      triggerAttribute: "_picking",
      disabled: true,
    })
    expect(waiting.note).toBeDefined()
  })

  test("on hold, picking waits for every stock transfer", () => {
    const waiting = getFooter(
      makeTestShipment({
        status: "on_hold",
        stock_transfers: [activeTransfer],
      }),
    )
    expect(waiting.actions[0]).toMatchObject({
      triggerAttribute: "_picking",
      disabled: true,
    })
    expect(waiting.note).toBeDefined()

    const ready = getFooter(
      makeTestShipment({
        status: "on_hold",
        stock_transfers: [{ ...activeTransfer, status: "completed" }],
      }),
    )
    expect(ready.actions[0]?.disabled).toBe(false)
    expect(ready.note).toBeUndefined()
  })

  test("packing with a carrier purchases labels once every item is packed", () => {
    const withItemsLeft = getFooter(
      makeTestShipment({
        status: "packing",
        carrier_accounts: [
          {
            type: "carrier_accounts",
            id: "ca",
            created_at: "",
            updated_at: "",
          },
        ] as Shipment["carrier_accounts"],
      }),
    )
    expect(withItemsLeft.actions.map((a) => a.triggerAttribute)).toEqual([
      "_picking",
      "_get_rates",
    ])
    expect(withItemsLeft.actions[1]?.disabled).toBe(true)
    expect(withItemsLeft.note).toBeDefined()

    const packed = getFooter(
      makeTestShipment({
        status: "packing",
        parcels: [parcelWithAllItems] as unknown as Shipment["parcels"],
        carrier_accounts: [
          {
            type: "carrier_accounts",
            id: "ca",
            created_at: "",
            updated_at: "",
          },
        ] as Shipment["carrier_accounts"],
      }),
    )
    expect(packed.actions[1]?.disabled).toBe(false)
    expect(packed.note).toBeUndefined()
  })

  test("packing without a carrier, or with labels already bought, is marked as ready to ship", () => {
    expect(
      getFooter(makeTestShipment({ status: "packing" })).actions[1]
        ?.triggerAttribute,
    ).toBe("_ready_to_ship")

    expect(
      getFooter(
        makeTestShipment({
          status: "packing",
          carrier_accounts: [
            {
              type: "carrier_accounts",
              id: "ca",
              created_at: "",
              updated_at: "",
            },
          ] as Shipment["carrier_accounts"],
          purchase_started_at: "2026-12-14T10:00:00.000Z",
          purchase_completed_at: "2026-12-14T10:00:04.000Z",
        }),
      ).actions[1]?.triggerAttribute,
    ).toBe("_ready_to_ship")
  })

  test("back to picking asks for confirmation", () => {
    const footer = getFooter(makeTestShipment({ status: "ready_to_ship" }))
    expect(footer.actions[0]).toMatchObject({
      triggerAttribute: "_picking",
      confirmBackToPicking: true,
    })
    expect(footer.actions[1]?.triggerAttribute).toBe("_ship")
  })

  test("delivered has no status change left", () => {
    expect(
      getFooter(makeTestShipment({ status: "delivered" })).actions,
    ).toEqual([])
  })
})
