import {
  Button,
  HookedValidationApiError,
  Modal,
  ModalFooterButtons,
  useTranslation,
} from "@commercelayer/app-elements"
import type { Parcel, Shipment } from "@commercelayer/sdk"
import { zodResolver } from "@hookform/resolvers/zod"
import { type FC, useMemo, useState } from "react"
import { FormProvider, useForm } from "react-hook-form"
import {
  ParcelFieldItems,
  ParcelFieldOptions,
  ParcelFieldPackage,
  ParcelFieldsCustoms,
  ParcelFieldWeight,
  type ParcelItemOption,
} from "#components/ParcelFormFields"
import {
  type PackingFormDefaultValues,
  type PackingFormValues,
  packingFormSchema,
} from "#data/packingFormSchema"
import { getSortedParcels } from "#data/parcels"
import {
  estimateParcelWeight,
  getSkusUnitOfWeight,
  isUnitOfWeight,
  type UnitOfWeight,
} from "#data/parcelWeight"
import { useParcelMutations } from "#hooks/useParcelMutations"
import { usePickingList } from "#hooks/usePickingList"

interface Props {
  shipment: Shipment
  /** The parcel to edit. Without one, a new parcel is created. */
  parcel?: Parcel
  onClose: () => void
  /** Called with the id of each parcel created, before the form closes. */
  onCreated: (parcelId: string) => void
  /** Called after "Create and pack next", to open the form again, empty. */
  onCreateNext: () => void
}

/** The fields of the first step, checked before the customs one opens. */
const parcelStepFields = [
  "packageId",
  "items",
  "weight",
  "unitOfWeight",
] as const

/**
 * Creates or edits a parcel. Cross-border shipments add a second step with
 * the customs form.
 */
export const ParcelModal: FC<Props> = ({
  shipment,
  parcel,
  onClose,
  onCreated,
  onCreateNext,
}) => {
  const { t } = useTranslation()
  const { createParcel, updateParcel } = useParcelMutations(shipment)
  const pickingList = usePickingList(shipment)
  const [apiError, setApiError] = useState<unknown>()
  const isEdit = parcel != null
  const isCrossBorder = isCrossBorderShipment(shipment)
  const [step, setStep] = useState<1 | 2>(1)
  const stepCount = isCrossBorder ? 2 : 1

  const options = useMemo(
    () => getItemOptions(shipment, pickingList, parcel),
    [shipment, pickingList, parcel],
  )
  const parcels = getSortedParcels(shipment)
  const lastParcel = parcels.at(-1)
  const lastCustomsParcel = isEdit
    ? undefined
    : parcels.findLast((item) => item.customs_info_required === true)

  const defaults = useMemo(
    () =>
      getDefaultValues({
        shipment,
        parcel,
        options,
        isCrossBorder,
        lastParcel,
        lastCustomsParcel,
      }),
    [],
  )

  const methods = useForm<PackingFormDefaultValues>({
    defaultValues: defaults,
    resolver: zodResolver(packingFormSchema),
  })
  // a new parcel follows the estimate from its SKUs until the weight is typed
  const [isWeightEstimated, setIsWeightEstimated] = useState(!isEdit)

  const selectedCount = methods
    .watch("items")
    .reduce((sum, item) => sum + item.quantity, 0)
  const availableCount = options.reduce(
    (sum, option) => sum + option.available,
    0,
  )
  const canCreateNext =
    !isEdit &&
    (!isCrossBorder || step === 2) &&
    selectedCount > 0 &&
    selectedCount < availableCount

  const save = async (
    values: PackingFormDefaultValues,
    next: boolean,
  ): Promise<void> => {
    setApiError(undefined)
    try {
      // `zodResolver` gives back the parsed output, typed after the input
      const formValues = values as unknown as PackingFormValues
      if (parcel != null) {
        await updateParcel(parcel, formValues)
      } else {
        onCreated(await createParcel(formValues))
      }
      if (next) {
        onCreateNext()
      } else {
        onClose()
      }
    } catch (error) {
      setApiError(error)
    }
  }

  const goToCustoms = async (): Promise<void> => {
    if (await methods.trigger(parcelStepFields)) {
      setStep(2)
    }
  }

  const isSubmitting = methods.formState.isSubmitting
  const isParcelStep = step === 1
  const submitsHere = !isCrossBorder || step === 2
  const parcelName = (item: Parcel): string =>
    `${item.package?.name ?? t("resources.parcels.name")} #${parcels.indexOf(item) + 1}`

  return (
    // no DOM of its own, so it can span the modal's slots
    <FormProvider {...methods}>
      <Modal
        show
        size="large"
        // the customs step is taller: the modal keeps its height between steps
        height={isCrossBorder ? "clamp(480px, 80vh, 800px)" : undefined}
        dismissible={!isSubmitting}
        onClose={onClose}
        onSubmit={(event) => {
          if (submitsHere) {
            void methods.handleSubmit(async (values) => {
              await save(values, false)
            })(event)
          } else {
            event.preventDefault()
            void goToCustoms()
          }
        }}
      >
        <Modal.Header>
          {isEdit
            ? t("apps.shipments.parcel_form.edit_parcel")
            : t("apps.shipments.actions.create_parcel")}
          {stepCount > 1 && (
            <span className="ml-2 font-normal text-gray-500">
              {t("apps.shipments.parcel_form.step", {
                step,
                count: stepCount,
                name: isParcelStep
                  ? t("resources.parcels.name")
                  : t("apps.shipments.parcel_form.customs"),
              })}
            </span>
          )}
        </Modal.Header>
        <Modal.Body>
          {isParcelStep ? (
            <div className="flex flex-col gap-6">
              {shipment.stock_location?.id != null && (
                <ParcelFieldPackage
                  stockLocationId={shipment.stock_location.id}
                  defaultPackageId={lastParcel?.package?.id}
                />
              )}
              <ParcelFieldItems options={options} />
              <ParcelFieldWeight
                stockLineItems={options.map((option) => option.stockLineItem)}
                isEstimated={isWeightEstimated}
                onEstimatedChange={setIsWeightEstimated}
              />
              <ParcelFieldOptions />
            </div>
          ) : (
            <ParcelFieldsCustoms
              prefilledFrom={
                lastCustomsParcel != null
                  ? parcelName(lastCustomsParcel)
                  : undefined
              }
            />
          )}
        </Modal.Body>
        <Modal.Footer>
          <HookedValidationApiError
            apiError={apiError}
            fieldMap={{
              package: "packageId",
              stock_line_item: "items",
              unit_of_weight: "unitOfWeight",
            }}
          />
          <ModalFooterButtons
            start={
              canCreateNext ? (
                <Button
                  type="button"
                  variant="link"
                  className="text-xs"
                  disabled={isSubmitting}
                  onClick={() => {
                    void methods.handleSubmit(async (values) => {
                      await save(values, true)
                    })()
                  }}
                >
                  {t("apps.shipments.parcel_form.create_and_pack_next")}
                </Button>
              ) : undefined
            }
          >
            <Button
              type="button"
              variant="secondary"
              size="small"
              disabled={isSubmitting}
              onClick={() => {
                if (step === 2) {
                  setStep(1)
                } else {
                  onClose()
                }
              }}
            >
              {step === 2 ? t("common.back") : t("common.cancel")}
            </Button>
            <Button type="submit" size="small" disabled={isSubmitting}>
              {!submitsHere
                ? t("common.continue")
                : isEdit
                  ? t("apps.shipments.parcel_form.save_parcel")
                  : t("apps.shipments.actions.create_parcel")}
            </Button>
          </ModalFooterButtons>
        </Modal.Footer>
      </Modal>
    </FormProvider>
  )
}

/**
 * Customs forms are needed when the parcel leaves the origin's country.
 */
export function isCrossBorderShipment(shipment: Shipment): boolean {
  const origin = shipment.origin_address?.country_code
  const destination = shipment.shipping_address?.country_code
  return origin != null && destination != null && origin !== destination
}

/**
 * The stock line items that can go in the parcel, each with how many pieces:
 * those left to pack, plus those already in the parcel being edited.
 */
function getItemOptions(
  shipment: Shipment,
  pickingList: ReturnType<typeof usePickingList>,
  parcel?: Parcel,
): ParcelItemOption[] {
  return (shipment.stock_line_items ?? [])
    .map((stockLineItem) => {
      const left =
        pickingList.find((item) => item.id === stockLineItem.id)?.quantity ?? 0
      const own =
        parcel?.parcel_line_items
          ?.filter((item) => item.sku_code === stockLineItem.sku_code)
          .reduce((sum, item) => sum + item.quantity, 0) ?? 0
      return { stockLineItem, available: left + own }
    })
    .filter((option) => option.available > 0)
}

function getDefaultValues({
  shipment,
  parcel,
  options,
  isCrossBorder,
  lastParcel,
  lastCustomsParcel,
}: {
  shipment: Shipment
  parcel?: Parcel
  options: ParcelItemOption[]
  isCrossBorder: boolean
  lastParcel?: Parcel
  lastCustomsParcel?: Parcel
}): PackingFormDefaultValues {
  const stockLineItems = shipment.stock_line_items ?? []

  if (parcel != null) {
    const items = options.flatMap((option) => {
      const quantity =
        parcel.parcel_line_items
          ?.filter((item) => item.sku_code === option.stockLineItem.sku_code)
          .reduce((sum, item) => sum + item.quantity, 0) ?? 0
      return quantity > 0 ? [{ value: option.stockLineItem.id, quantity }] : []
    })
    return {
      packageId: parcel.package?.id,
      items,
      // the API gives the amount as a decimal string, such as `100.0`
      weight: parcel.weight != null ? String(Number(parcel.weight)) : "",
      unitOfWeight: isUnitOfWeight(parcel.unit_of_weight)
        ? parcel.unit_of_weight
        : undefined,
      incoterm_enabled: parcel.incoterm != null && parcel.incoterm !== "",
      incoterm:
        (parcel.incoterm as PackingFormDefaultValues["incoterm"]) ?? null,
      delivery_confirmation_enabled:
        parcel.delivery_confirmation != null &&
        parcel.delivery_confirmation !== "",
      delivery_confirmation:
        (parcel.delivery_confirmation as PackingFormDefaultValues["delivery_confirmation"]) ??
        null,
      ...getCustomsValues(
        parcel.customs_info_required === true ? parcel : undefined,
        isCrossBorder && parcel.customs_info_required === true,
      ),
      customs_certify:
        parcel.customs_info_required === true &&
        parcel.customs_certify === true,
    }
  }

  // every piece left to pack is selected: one parcel is the common case
  const items = options.map((option) => ({
    value: option.stockLineItem.id,
    quantity: option.available,
  }))
  const unitOfWeight: UnitOfWeight =
    (isUnitOfWeight(lastParcel?.unit_of_weight)
      ? lastParcel.unit_of_weight
      : undefined) ??
    getSkusUnitOfWeight({ items, stockLineItems }) ??
    "gr"
  const estimate = estimateParcelWeight({
    items,
    stockLineItems,
    unit: unitOfWeight,
  })

  return {
    packageId: undefined,
    items,
    weight: estimate == null ? "" : String(estimate),
    unitOfWeight,
    incoterm_enabled: false,
    delivery_confirmation_enabled: false,
    // values rarely change between the parcels of a shipment, but the
    // certification is given again for each one
    ...getCustomsValues(lastCustomsParcel, isCrossBorder),
    customs_certify: false,
  }
}

function getCustomsValues(
  from: Parcel | undefined,
  isRequired: boolean,
): Partial<PackingFormDefaultValues> {
  return {
    customs_info_required: isRequired,
    contents_type:
      (from?.contents_type as PackingFormDefaultValues["contents_type"]) ??
      "merchandise",
    contents_explanation: from?.contents_explanation ?? "",
    non_delivery_option:
      (from?.non_delivery_option as PackingFormDefaultValues["non_delivery_option"]) ??
      "return",
    restriction_type:
      (from?.restriction_type as PackingFormDefaultValues["restriction_type"]) ??
      "none",
    restriction_comments: from?.restriction_comments ?? "",
    eel_pfc: from?.eel_pfc ?? "",
    customs_signer: from?.customs_signer ?? "",
  }
}
