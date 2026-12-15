import {
  Accordion,
  Button,
  DescriptionList,
  type DescriptionListItem,
  formatDate,
  Hr,
  Icon,
  ResourceLineItems,
  useTokenProvider,
  useTranslation,
} from "@commercelayer/app-elements"
import type { Parcel } from "@commercelayer/sdk"
import type { FC } from "react"
import { formatPackageSize } from "#components/ParcelFormFields"
import {
  getContentType,
  getDeliveryConfirmation,
  getIncotermsRule,
  getNonDeliveryOption,
  getRestrictionType,
} from "#data/customsInfo"

interface Props {
  parcel: Parcel
  /** Its position in the shipment, from 1, to tell parcels of the same package apart. */
  position: number
  /** Opens the parcel's form. Without it, the parcel cannot be changed. */
  onEdit?: () => void
  onRemove?: () => void
  defaultOpen?: boolean
}

/**
 * A parcel as an entry of the shipment's box: its items, then its facts in a
 * grid and, for a cross-border parcel, its customs form.
 */
export const ParcelEntry: FC<Props> = ({
  parcel,
  position,
  onEdit,
  onRemove,
  defaultOpen = false,
}) => {
  const { t } = useTranslation()
  const { user } = useTokenProvider()
  const items = parcel.parcel_line_items ?? []
  const itemsCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const packageName = parcel.package?.name ?? t("resources.parcels.name")

  const facts: DescriptionListItem[] = [
    {
      label: t("apps.shipments.details.items"),
      value: t("common.parcel_item", { count: itemsCount }),
    },
    {
      label: t("apps.shipments.details.weight"),
      value:
        parcel.weight != null
          ? `${parcel.weight} ${parcel.unit_of_weight ?? ""}`.trim()
          : null,
    },
    {
      label: t("apps.shipments.parcel_form.dimensions"),
      value: parcel.package != null ? formatPackageSize(parcel.package) : null,
    },
    {
      label: t("common.created"),
      value: formatDate({
        format: "full",
        isoDate: parcel.created_at,
        timezone: user?.timezone,
        locale: user?.locale,
      }),
    },
  ]

  if (parcel.incoterm != null && parcel.incoterm !== "") {
    facts.push({
      label: t("apps.shipments.parcel_form.incoterm"),
      value: getIncotermsRule().getLabel(parcel.incoterm as never),
    })
  }

  if (
    parcel.delivery_confirmation != null &&
    parcel.delivery_confirmation !== ""
  ) {
    facts.push({
      label: t("apps.shipments.parcel_form.delivery_confirmation"),
      value: getDeliveryConfirmation().getLabel(
        parcel.delivery_confirmation as never,
      ),
    })
  }

  return (
    <Accordion.Item
      defaultOpen={defaultOpen}
      header={
        <span className="flex items-center gap-2 font-semibold">
          <Icon name="packageIcon" size={16} aria-hidden="true" />
          {packageName}
          <span className="text-gray-500 font-normal">#{position}</span>
        </span>
      }
    >
      <div className="bg-white rounded p-6">
        <ResourceLineItems items={items} size="small" />
        <Hr className="my-6" />
        <DescriptionList items={facts} />
        {parcel.customs_info_required === true && (
          <>
            <hr className="my-6 border-t border-dashed border-gray-200" />
            <DescriptionList items={getCustomsFacts(parcel, t)} />
          </>
        )}
        {(onEdit != null || onRemove != null) && (
          <>
            <Hr className="my-6" />
            {/* each button is wrapped: a button's padding would count toward
                its flex basis and make it wider than its sibling */}
            <div className="flex flex-wrap gap-4">
              {onEdit != null && (
                <div className="flex-1 min-w-0">
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    fullWidth
                    alignItems="center"
                    onClick={onEdit}
                  >
                    <Icon name="pencilSimple" size={16} aria-hidden="true" />
                    {t("common.edit")}
                  </Button>
                </div>
              )}
              {onRemove != null && (
                <div className="flex-1 min-w-0">
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    fullWidth
                    alignItems="center"
                    onClick={onRemove}
                  >
                    <Icon name="trash" size={16} aria-hidden="true" />
                    {t("common.remove")}
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </Accordion.Item>
  )
}

/**
 * Always the same six fields, in the form's words, so parcels compare at a
 * glance: one left empty shows as such.
 */
function getCustomsFacts(
  parcel: Parcel,
  t: ReturnType<typeof useTranslation>["t"],
): DescriptionListItem[] {
  const restriction =
    parcel.restriction_type == null || parcel.restriction_type === "none"
      ? getRestrictionType().getLabel("none")
      : [
          getRestrictionType().getLabel(parcel.restriction_type as never),
          parcel.restriction_comments,
        ]
          .filter((part) => part != null && part !== "")
          .join(" – ")

  return [
    {
      label: t("apps.shipments.parcel_form.contents"),
      value:
        parcel.contents_type === "other"
          ? parcel.contents_explanation
          : parcel.contents_type != null
            ? getContentType().getLabel(parcel.contents_type as never)
            : null,
    },
    {
      label: t("apps.shipments.parcel_form.if_undeliverable"),
      value:
        parcel.non_delivery_option != null
          ? getNonDeliveryOption().getLabel(parcel.non_delivery_option as never)
          : null,
    },
    {
      label: t("apps.shipments.parcel_form.special_treatment"),
      value: restriction,
    },
    { label: "EEL/PFC", value: parcel.eel_pfc },
    {
      label: t("apps.shipments.form.customs_info_customs_signer_label"),
      value: parcel.customs_signer,
    },
    {
      label: t("apps.shipments.parcel_form.certified"),
      value:
        parcel.customs_certify === true
          ? t("apps.shipments.parcel_form.yes")
          : t("apps.shipments.parcel_form.no"),
    },
  ]
}
