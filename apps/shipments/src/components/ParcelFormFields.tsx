import {
  HookedInput,
  HookedInputCheckbox,
  HookedInputSelect,
  HookedValidationError,
  Icon,
  InputCheckbox,
  InputFeedback,
  type InputSelectValue,
  InputSpinner,
  Text,
  Tooltip,
  useCoreApi,
  useCoreSdkProvider,
  useTranslation,
} from "@commercelayer/app-elements"
import type { ListResponse, Package, StockLineItem } from "@commercelayer/sdk"
import {
  type FC,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useFormContext } from "react-hook-form"
import {
  getContentType,
  getDeliveryConfirmation,
  getIncotermsRule,
  getNonDeliveryOption,
  getRestrictionType,
} from "#data/customsInfo"
import type { PackingFormDefaultValues } from "#data/packingFormSchema"
import {
  convertWeight,
  estimateParcelWeight,
  isUnitOfWeight,
  unitsOfWeight,
} from "#data/parcelWeight"

/** Past this many packages, the list can be searched. */
const searchablePackages = 6

/**
 * The packages of the stock location, the last one used selected when the
 * form opens, the first one otherwise.
 */
export const ParcelFieldPackage: FC<{
  stockLocationId: string
  defaultPackageId?: string
}> = ({ stockLocationId, defaultPackageId }) => {
  const { t } = useTranslation()
  const { sdkClient } = useCoreSdkProvider()
  const { setValue, getValues } = useFormContext<PackingFormDefaultValues>()
  const { packages, isLoading } = usePackages(stockLocationId)
  const options = useMemo(() => packages.map(toPackageOption), [packages])
  const hasMorePages = (packages.meta?.pageCount ?? 1) > 1

  useEffect(
    function selectDefaultPackage() {
      if (isLoading || getValues("packageId") != null) {
        return
      }
      const packageId =
        packages.find((item) => item.id === defaultPackageId)?.id ??
        packages[0]?.id
      if (packageId != null) {
        setValue("packageId", packageId)
      }
    },
    [packages, isLoading],
  )

  if (!isLoading && packages.length === 0) {
    return (
      <InputFeedback message={t("apps.shipments.form.no_packages_found")} />
    )
  }

  return (
    <HookedInputSelect
      name="packageId"
      label={t("resources.packages.name")}
      placeholder={t("apps.shipments.form.select_package")}
      isLoading={isLoading}
      isSearchable={hasMorePages || packages.length > searchablePackages}
      initialValues={options}
      menuFooterText={
        hasMorePages ? t("common.forms.type_to_search_for_more") : undefined
      }
      loadAsyncValues={
        hasMorePages
          ? async (hint) =>
              await sdkClient.packages
                .list({
                  pageSize: 25,
                  filters: {
                    stock_location_id_eq: stockLocationId,
                    name_i_cont: hint,
                  },
                })
                .then((list) => list.map(toPackageOption))
          : undefined
      }
    />
  )
}

function usePackages(stockLocationId: string): {
  packages: ListResponse<Package>
  isLoading: boolean
} {
  const { data, isLoading } = useCoreApi(
    "packages",
    "list",
    [
      {
        fields: ["id", "name", "width", "length", "height", "unit_of_length"],
        filters: { stock_location_id_eq: stockLocationId },
        pageSize: 25,
      },
    ],
    { revalidateOnFocus: false },
  )

  return {
    packages: data ?? (Object.assign([], { meta: {} }) as never),
    isLoading,
  }
}

function toPackageOption(item: Package): InputSelectValue {
  return {
    value: item.id,
    label: `${item.name} · ${formatPackageSize(item)}`,
  }
}

/**
 * `50 × 45.3 × 20 cm`, integers without their decimals.
 */
export function formatPackageSize({
  width,
  length,
  height,
  unit_of_length: unit,
}: Pick<Package, "width" | "length" | "height" | "unit_of_length">): string {
  const format = (value: number | string): string =>
    String(parseFloat(String(value)))
  return `${format(width)} × ${format(length)} × ${format(height)} ${unit}`
}

export interface ParcelItemOption {
  stockLineItem: StockLineItem
  /** Pieces that can go in this parcel: those left to pack, plus its own. */
  available: number
}

/**
 * The items to put in the parcel. A click anywhere on a row includes or
 * excludes it, and the quantity is set on its right: down to zero excludes it
 * too. An item excluded and included again gets back its last quantity.
 */
export const ParcelFieldItems: FC<{ options: ParcelItemOption[] }> = ({
  options,
}) => {
  const { t } = useTranslation()
  const { watch, setValue, formState } =
    useFormContext<PackingFormDefaultValues>()
  const items = watch("items")
  const selectedCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const isAllSelected = options.every((option) =>
    items.some(
      (item) =>
        item.value === option.stockLineItem.id &&
        item.quantity === option.available,
    ),
  )
  // the quantity of each item before it was excluded
  const previousQuantities = useRef<Record<string, number>>({})
  // the steppers keep their own value: they start again from the form's when
  // the selection changes from outside them
  const [selectionVersion, setSelectionVersion] = useState(0)
  const [hoveredId, setHoveredId] = useState<string>()

  const setItems = (
    next: PackingFormDefaultValues["items"],
    fromStepper = false,
  ): void => {
    // an empty selection is pointed out only once saving was tried
    setValue("items", next, {
      shouldDirty: true,
      shouldValidate: formState.isSubmitted,
    })
    if (!fromStepper) {
      setSelectionVersion((version) => version + 1)
    }
  }

  const setQuantity = (
    id: string,
    quantity: number,
    fromStepper = false,
  ): void => {
    const others = items.filter((item) => item.value !== id)
    setItems(
      quantity > 0 ? [...others, { value: id, quantity }] : others,
      fromStepper,
    )
  }

  const toggle = ({ stockLineItem, available }: ParcelItemOption): void => {
    const id = stockLineItem.id
    const quantity = items.find((item) => item.value === id)?.quantity
    if (quantity != null) {
      previousQuantities.current[id] = quantity
      setQuantity(id, 0)
    } else {
      setQuantity(
        id,
        Math.min(available, previousQuantities.current[id] ?? available),
      )
    }
  }

  return (
    <fieldset>
      <div className="flex items-center justify-between gap-2 mb-2">
        <legend className="text-sm font-semibold">
          {t("apps.shipments.parcel_form.selected_items")}{" "}
          <span className="text-gray-500 font-normal">{selectedCount}</span>
        </legend>
        {/* a subtle link: the rows are the main way to pick items */}
        <button
          type="button"
          className="text-xs text-gray-500 hover:underline"
          onClick={() => {
            setItems(
              isAllSelected
                ? []
                : options.map((option) => ({
                    value: option.stockLineItem.id,
                    quantity: option.available,
                  })),
            )
          }}
        >
          {isAllSelected
            ? t("apps.shipments.parcel_form.deselect_all")
            : t("apps.shipments.parcel_form.select_all")}
        </button>
      </div>
      {/* about three rows and a half, so the cut row tells the list scrolls */}
      <div
        className="border border-gray-200 rounded"
        style={{ maxHeight: "12.5rem", overflowY: "auto" }}
      >
        {options.map((option) => {
          const { stockLineItem, available } = option
          const quantity =
            items.find((item) => item.value === stockLineItem.id)?.quantity ?? 0
          const isSelected = quantity > 0
          const isHovered = hoveredId === stockLineItem.id
          const name = stockLineItem.name ?? stockLineItem.sku_code ?? ""
          return (
            // biome-ignore lint/a11y/useSemanticElements: a row holding a stepper cannot be a checkbox input or a label
            <div
              key={stockLineItem.id}
              role="checkbox"
              aria-checked={isSelected}
              aria-label={name}
              tabIndex={0}
              className="flex items-center gap-3 py-2 px-3 cursor-pointer select-none odd:bg-gray-50 hover:bg-gray-100 focus-visible:ring-2"
              onClick={() => {
                toggle(option)
              }}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) {
                  return
                }
                if (event.key === " " || event.key === "Enter") {
                  event.preventDefault()
                  toggle(option)
                }
              }}
              onMouseEnter={() => {
                setHoveredId(stockLineItem.id)
              }}
              onMouseLeave={() => {
                setHoveredId(undefined)
              }}
            >
              <ItemThumbnail
                src={stockLineItem.image_url}
                name={name}
                // the overlay tells what a click on the row does
                overlay={isHovered ? (isSelected ? "minus" : "plus") : null}
                dimmed={!isSelected}
              />
              <div
                className={`flex-1 min-w-0${isSelected ? "" : " opacity-50"}`}
              >
                <Text
                  size="small"
                  weight="semibold"
                  tag="div"
                  className={isSelected ? undefined : "text-gray-500"}
                >
                  {name}
                </Text>
                <Text size="x-small" variant="info" tag="div">
                  {stockLineItem.sku_code} ·{" "}
                  {t("apps.shipments.parcel_form.available", {
                    count: available,
                  })}
                </Text>
              </div>
              {/* the stepper is not part of the row's toggle */}
              {/* biome-ignore lint/a11y/noStaticElementInteractions: it only keeps clicks from reaching the row */}
              {/* biome-ignore lint/a11y/useKeyWithClickEvents: it only keeps clicks from reaching the row */}
              <div
                className="shrink-0"
                onClick={(event) => {
                  event.stopPropagation()
                }}
                onMouseEnter={() => {
                  setHoveredId(undefined)
                }}
                onMouseLeave={() => {
                  setHoveredId(stockLineItem.id)
                }}
              >
                <InputSpinner
                  key={`${stockLineItem.id}-${selectionVersion}`}
                  name={`item_${stockLineItem.id}_quantity`}
                  aria-label={name}
                  defaultValue={quantity}
                  min={0}
                  max={available}
                  disableKeyboard
                  onChange={(next) => {
                    setQuantity(stockLineItem.id, next, true)
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
      <HookedValidationError name="items" />
    </fieldset>
  )
}

const ItemThumbnail: FC<{
  src?: string | null
  name: string
  overlay: "plus" | "minus" | null
  dimmed: boolean
}> = ({ src, name, overlay, dimmed }) => (
  <div className="relative shrink-0 w-8 h-8 rounded overflow-hidden bg-gray-100">
    {src != null && src !== "" && (
      <img
        src={src}
        alt={name}
        className={`w-8 h-8 object-contain${dimmed ? " opacity-50" : ""}`}
      />
    )}
    <span
      aria-hidden="true"
      className={`absolute inset-0 flex items-center justify-center bg-gray-100 transition-opacity ${overlay == null ? "opacity-0" : ""}`}
    >
      <Icon name={overlay ?? "plus"} size={14} />
    </span>
  </div>
)

/**
 * The weight, estimated from the SKUs of the selected items while it is not
 * edited. Once it is, the estimate is offered back as a reset.
 */
export const ParcelFieldWeight: FC<{
  stockLineItems: StockLineItem[]
  isEstimated: boolean
  onEstimatedChange: (isEstimated: boolean) => void
}> = ({ stockLineItems, isEstimated, onEstimatedChange }) => {
  const { t } = useTranslation()
  const { watch, setValue } = useFormContext<PackingFormDefaultValues>()
  const items = watch("items")
  const unit = watch("unitOfWeight")
  const weight = watch("weight")

  const estimate = isUnitOfWeight(unit)
    ? estimateParcelWeight({ items, stockLineItems, unit })
    : null

  useEffect(
    function followTheEstimate() {
      if (isEstimated) {
        setValue("weight", estimate == null ? "" : String(estimate))
      }
    },
    [estimate, isEstimated],
  )

  const unitLabel = isUnitOfWeight(unit)
    ? t(`apps.shipments.parcel_form.units.${unit}`)
    : ""

  const suffix =
    estimate == null ? undefined : isEstimated ? (
      <Tooltip
        label={
          <span
            className="flex text-gray-400"
            // focusable, so the tooltip is reached from the keyboard too
            // biome-ignore lint/a11y/noNoninteractiveTabindex: it opens a tooltip
            tabIndex={0}
            role="img"
            aria-label={t("apps.shipments.parcel_form.calculated_from_skus")}
          >
            <Icon name="calculator" size={16} />
          </span>
        }
        content={t("apps.shipments.parcel_form.calculated_from_skus")}
      />
    ) : String(estimate) !== weight ? (
      <Tooltip
        label={
          <button
            type="button"
            className="flex text-gray-500"
            aria-label={t("apps.shipments.parcel_form.reset_weight", {
              weight: estimate,
              unit: unitLabel,
            })}
            onClick={() => {
              onEstimatedChange(true)
            }}
          >
            <Icon name="arrowUUpLeft" size={16} />
          </button>
        }
        content={t("apps.shipments.parcel_form.reset_weight", {
          weight: estimate,
          unit: unitLabel,
        })}
      />
    ) : undefined

  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: "2fr 1fr" }}>
      <div>
        <HookedInput
          name="weight"
          label={t("apps.shipments.details.weight")}
          inputMode="decimal"
          suffix={suffix}
          // `onChange` belongs to the form: typing a weight stops following
          // the estimate
          onInput={() => {
            onEstimatedChange(false)
          }}
        />
      </div>
      <HookedInputSelect
        name="unitOfWeight"
        label={"\u00A0"} // keeps the select aligned with the weight
        aria-label={t("apps.shipments.form.unit_of_weight")}
        initialValues={unitsOfWeight.map((value) => ({
          value,
          label: t(`apps.shipments.parcel_form.units.${value}`),
        }))}
        onSelect={(selected) => {
          // a weight typed in keeps its amount in the new unit
          const next =
            selected != null && "value" in selected ? selected.value : null
          if (
            !isEstimated &&
            isUnitOfWeight(unit) &&
            isUnitOfWeight(next) &&
            weight !== "" &&
            weight != null
          ) {
            setValue(
              "weight",
              String(convertWeight(parseFloat(weight), unit, next)),
            )
          }
        }}
      />
    </div>
  )
}

/**
 * An optional attribute of the parcel, its field shown once checked. Checking
 * it off empties the field.
 */
export const ParcelFieldOption: FC<{
  name: "incoterm" | "delivery_confirmation"
  label: string
  children: ReactNode
}> = ({ name, label, children }) => {
  const { watch, setValue } = useFormContext<PackingFormDefaultValues>()
  const toggle = `${name}_enabled` as const
  const isEnabled = watch(toggle) === true

  useEffect(
    function emptyWhenUnchecked() {
      if (!isEnabled) {
        setValue(name, undefined)
      }
    },
    [isEnabled],
  )

  return (
    <div>
      <HookedInputCheckbox name={toggle}>
        <Text size="small">{label}</Text>
      </HookedInputCheckbox>
      {isEnabled && <div className="mt-2 pl-8">{children}</div>}
    </div>
  )
}

export const ParcelFieldOptions: FC = () => {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-4">
      <ParcelFieldOption
        name="incoterm"
        label={t("apps.shipments.parcel_form.set_incoterm")}
      >
        <HookedInputSelect
          name="incoterm"
          aria-label={t("apps.shipments.parcel_form.incoterm")}
          initialValues={getIncotermsRule().selectOptions}
          placeholder={t("apps.shipments.form.select_option")}
        />
      </ParcelFieldOption>
      <ParcelFieldOption
        name="delivery_confirmation"
        label={t("apps.shipments.parcel_form.set_delivery_confirmation")}
      >
        <HookedInputSelect
          name="delivery_confirmation"
          aria-label={t("apps.shipments.parcel_form.delivery_confirmation")}
          initialValues={getDeliveryConfirmation().selectOptions}
          placeholder={t("apps.shipments.form.select_option")}
        />
      </ParcelFieldOption>
    </div>
  )
}

/**
 * The customs form of a cross-border parcel. "Not required" disables its
 * fields without hiding them, so the modal keeps its height.
 */
export const ParcelFieldsCustoms: FC<{ prefilledFrom?: string }> = ({
  prefilledFrom,
}) => {
  const { t } = useTranslation()
  const { watch, setValue } = useFormContext<PackingFormDefaultValues>()
  const isRequired = watch("customs_info_required") === true
  const contentsType = watch("contents_type")
  const restrictionType = watch("restriction_type")
  const isDisabled = !isRequired

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center justify-between gap-4">
          <span className="font-semibold">
            {t("apps.shipments.parcel_form.customs")}
          </span>
          <InputCheckbox
            name="customs_not_required"
            checked={!isRequired}
            onChange={(event) => {
              setValue("customs_info_required", !event.currentTarget.checked, {
                shouldDirty: true,
              })
            }}
          >
            {t("apps.shipments.parcel_form.not_required")}
          </InputCheckbox>
        </div>
        {prefilledFrom != null && (
          <Text size="small" variant="info" tag="div" className="mt-1">
            {t("apps.shipments.parcel_form.prefilled_from", {
              parcel: prefilledFrom,
            })}
          </Text>
        )}
      </div>
      {/* dimmed while disabled: the fields keep their look when disabled */}
      <fieldset
        disabled={isDisabled}
        className={`flex flex-col gap-4 bg-gray-50 rounded p-4${isDisabled ? " opacity-50" : ""}`}
      >
        <div className="grid grid-cols-2 gap-4">
          <HookedInputSelect
            name="contents_type"
            label={t("apps.shipments.parcel_form.contents_type")}
            initialValues={getContentType().selectOptions}
            isDisabled={isDisabled}
          />
          <HookedInputSelect
            name="non_delivery_option"
            label={t("apps.shipments.parcel_form.if_undeliverable")}
            initialValues={getNonDeliveryOption().selectOptions}
            isDisabled={isDisabled}
          />
        </div>
        {contentsType === "other" && (
          <HookedInput
            name="contents_explanation"
            autoComplete="off"
            disabled={isDisabled}
            label={t("apps.shipments.parcel_form.contents_description")}
            placeholder={t("apps.shipments.parcel_form.describe_contents")}
          />
        )}
        <div className="grid grid-cols-2 gap-4">
          <HookedInputSelect
            name="restriction_type"
            label={t("apps.shipments.parcel_form.special_treatment")}
            initialValues={getRestrictionType().selectOptions}
            isDisabled={isDisabled}
          />
          <HookedInput
            name="eel_pfc"
            autoComplete="off"
            disabled={isDisabled}
            label="EEL/PFC"
            placeholder={t("apps.shipments.parcel_form.optional")}
          />
        </div>
        {restrictionType != null && restrictionType !== "none" && (
          <HookedInput
            name="restriction_comments"
            autoComplete="off"
            disabled={isDisabled}
            label={t("apps.shipments.parcel_form.treatment_details")}
            placeholder={t("apps.shipments.parcel_form.describe_treatment")}
          />
        )}
        <HookedInput
          name="customs_signer"
          autoComplete="off"
          disabled={isDisabled}
          label={t("apps.shipments.form.customs_info_customs_signer_label")}
          placeholder={t("apps.shipments.parcel_form.full_name")}
        />
        <HookedInputCheckbox name="customs_certify" disabled={isDisabled}>
          {t("apps.shipments.parcel_form.certify")}
        </HookedInputCheckbox>
      </fieldset>
    </div>
  )
}
