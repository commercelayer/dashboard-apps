import type { Rate } from "@commercelayer/app-elements"
import { describe, expect, test } from "vitest"
import { sortRates } from "./PurchaseLabelsModal"

const rate = (id: string, amount: number, currency: string): Rate =>
  ({ id, rate: amount, currency }) as Rate

describe("sortRates", () => {
  test("puts the shipment's currency first, cheapest first within each currency", () => {
    const rates = [
      rate("gbp-high", 300, "GBP"),
      rate("eur-high", 12, "EUR"),
      rate("hkd", 3000, "HKD"),
      rate("eur-low", 0.02, "EUR"),
      rate("gbp-low", 10, "GBP"),
    ]

    expect(sortRates(rates, "EUR").map(({ id }) => id)).toEqual([
      "eur-low",
      "eur-high",
      "gbp-low",
      "gbp-high",
      "hkd",
    ])
  })

  test("sorts by price alone when every rate has the same currency", () => {
    const rates = [rate("b", 9, "USD"), rate("a", 4, "USD")]

    expect(sortRates(rates, undefined).map(({ id }) => id)).toEqual(["a", "b"])
  })
})
