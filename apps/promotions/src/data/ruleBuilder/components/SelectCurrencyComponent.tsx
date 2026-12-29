import {
  type CurrencyCode,
  currencies,
  HookedInputSelect,
  type InputSelectValue,
} from "@commercelayer/app-elements"
import type { Promotion } from "#types"
import { useCurrencyCodes } from "../currency"

export function SelectCurrencyComponent({
  promotion,
}: {
  promotion: Promotion
}): React.JSX.Element {
  const currencyCodes = useCurrencyCodes(promotion)
  const currencyValues: InputSelectValue[] =
    currencyCodes.length > 0
      ? currencyCodes.map((currencyCode) => {
          const currency =
            currencies[currencyCode.toLowerCase() as Lowercase<CurrencyCode>]
          return {
            label: `${currency.name} (${currencyCode})`,
            value: currencyCode,
          }
        })
      : Object.entries(currencies).map(([code, currency]) => ({
          label: `${currency.name} (${code.toUpperCase()})`,
          value: code.toUpperCase(),
        }))

  return (
    <HookedInputSelect
      name="value"
      aria-label="Currencies"
      placeholder="Search..."
      initialValues={currencyValues}
      isMulti
    />
  )
}
