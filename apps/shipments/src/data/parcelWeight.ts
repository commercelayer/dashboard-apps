import type { StockLineItem } from "@commercelayer/sdk"

export type UnitOfWeight = "gr" | "oz" | "lb"

export const unitsOfWeight: UnitOfWeight[] = ["gr", "oz", "lb"]

const gramsPerUnit: Record<UnitOfWeight, number> = {
  gr: 1,
  oz: 28.349523125,
  lb: 453.59237,
}

export function isUnitOfWeight(value: unknown): value is UnitOfWeight {
  return unitsOfWeight.includes(value as UnitOfWeight)
}

const unitSymbols: Record<UnitOfWeight, string> = {
  gr: "g",
  oz: "oz",
  lb: "lb",
}

/**
 * A parcel weight as people read it: `100 g`, `1.5 lb`. The API gives the
 * amount as a decimal string, such as `100.0`.
 */
export function formatWeight(
  weight: number | string,
  unit: string | null | undefined,
  locale?: string,
): string {
  const amount = Number(weight)
  const formatted = Number.isNaN(amount)
    ? String(weight)
    : amount.toLocaleString(locale, { maximumFractionDigits: 2 })
  const symbol = isUnitOfWeight(unit) ? unitSymbols[unit] : (unit ?? "")
  return `${formatted} ${symbol}`.trim()
}

/**
 * Converts a weight from one unit to another, rounded to two decimals.
 */
export function convertWeight(
  value: number,
  from: UnitOfWeight,
  to: UnitOfWeight,
): number {
  const converted = (value * gramsPerUnit[from]) / gramsPerUnit[to]
  return Math.round(converted * 100) / 100
}

/**
 * The weight of the selected items from their SKUs, in the given unit. It is
 * only an estimate when every selected SKU has a weight and a unit, since one
 * missing would make the total look right while it is not: `null` otherwise.
 */
export function estimateParcelWeight({
  items,
  stockLineItems,
  unit,
}: {
  /** The selected stock line items, with the quantity going in the parcel. */
  items: Array<{ value: string; quantity: number }>
  stockLineItems: StockLineItem[]
  unit: UnitOfWeight
}): number | null {
  const selected = items.filter((item) => item.quantity > 0)
  if (selected.length === 0) {
    return null
  }

  let grams = 0
  for (const item of selected) {
    const sku = stockLineItems.find(
      (stockLineItem) => stockLineItem.id === item.value,
    )?.sku
    const skuUnit = sku?.unit_of_weight
    if (sku?.weight == null || sku.weight <= 0 || !isUnitOfWeight(skuUnit)) {
      return null
    }
    grams += sku.weight * gramsPerUnit[skuUnit] * item.quantity
  }

  return convertWeight(grams, "gr", unit)
}

/**
 * The unit the SKUs of the selected items share, if they share one.
 */
export function getSkusUnitOfWeight({
  items,
  stockLineItems,
}: {
  items: Array<{ value: string }>
  stockLineItems: StockLineItem[]
}): UnitOfWeight | undefined {
  const units = new Set(
    items.map(
      (item) =>
        stockLineItems.find((stockLineItem) => stockLineItem.id === item.value)
          ?.sku?.unit_of_weight,
    ),
  )
  const [unit] = units
  return units.size === 1 && isUnitOfWeight(unit) ? unit : undefined
}
