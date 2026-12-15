import type { Sku, StockLineItem } from "@commercelayer/sdk"
import {
  convertWeight,
  estimateParcelWeight,
  formatWeight,
  getSkusUnitOfWeight,
} from "./parcelWeight"

function makeStockLineItem(
  id: string,
  sku: Pick<Sku, "weight" | "unit_of_weight"> | null,
): StockLineItem {
  return {
    type: "stock_line_items",
    id,
    created_at: "",
    updated_at: "",
    quantity: 5,
    sku:
      sku == null
        ? null
        : {
            type: "skus",
            id: `sku-${id}`,
            created_at: "",
            updated_at: "",
            code: id,
            name: id,
            ...sku,
          },
  }
}

const hat = makeStockLineItem("hat", { weight: 200, unit_of_weight: "gr" })
const shirt = makeStockLineItem("shirt", { weight: 1, unit_of_weight: "lb" })
const mug = makeStockLineItem("mug", { unit_of_weight: "gr" })

describe("convertWeight", () => {
  test("converts between units, rounded to two decimals", () => {
    expect(convertWeight(1, "lb", "gr")).toBe(453.59)
    expect(convertWeight(16, "oz", "lb")).toBe(1)
    expect(convertWeight(500, "gr", "gr")).toBe(500)
  })
})

describe("estimateParcelWeight", () => {
  const stockLineItems = [hat, shirt, mug]

  test("sums the SKU weights of the selected pieces, in the given unit", () => {
    expect(
      estimateParcelWeight({
        items: [
          { value: "hat", quantity: 2 },
          { value: "shirt", quantity: 1 },
        ],
        stockLineItems,
        unit: "gr",
      }),
    ).toBe(853.59)
  })

  test("is not an estimate when a selected SKU has no weight", () => {
    expect(
      estimateParcelWeight({
        items: [
          { value: "hat", quantity: 1 },
          { value: "mug", quantity: 1 },
        ],
        stockLineItems,
        unit: "gr",
      }),
    ).toBeNull()
  })

  test("is not an estimate without a selection", () => {
    expect(
      estimateParcelWeight({ items: [], stockLineItems, unit: "gr" }),
    ).toBeNull()
  })
})

describe("getSkusUnitOfWeight", () => {
  test("gives the unit the selected SKUs share, if any", () => {
    expect(
      getSkusUnitOfWeight({
        items: [{ value: "hat" }, { value: "mug" }],
        stockLineItems: [hat, shirt, mug],
      }),
    ).toBe("gr")
    expect(
      getSkusUnitOfWeight({
        items: [{ value: "hat" }, { value: "shirt" }],
        stockLineItems: [hat, shirt, mug],
      }),
    ).toBeUndefined()
  })
})

describe("formatWeight", () => {
  test("drops the trailing zeros of the API amount and uses the unit symbol", () => {
    expect(formatWeight("100.0", "gr", "en")).toBe("100 g")
    expect(formatWeight(1.5, "lb", "en")).toBe("1.5 lb")
  })

  test("keeps an unknown unit as it is", () => {
    expect(formatWeight("2", "kg", "en")).toBe("2 kg")
  })
})
