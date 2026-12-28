import {
  Button,
  Input,
  Modal,
  ModalFooterButtons,
  Text,
  toast,
  useCoreSdkProvider,
  useTranslation,
} from "@commercelayer/app-elements"
import type { Parcel } from "@commercelayer/sdk"
import { type FC, useEffect, useRef, useState } from "react"
import { getApiErrorMessages } from "#data/apiErrors"
import { useShipmentDetails } from "#hooks/useShipmentDetails"

interface Props {
  shipmentId: string
  parcel: Parcel
  onClose: () => void
}

/**
 * The tracking number of a parcel shipped without purchased labels, as the
 * carrier gave it.
 */
export const TrackingNumberModal: FC<Props> = ({
  shipmentId,
  parcel,
  onClose,
}) => {
  const { t } = useTranslation()
  const { sdkClient } = useCoreSdkProvider()
  const { mutateShipment } = useShipmentDetails(shipmentId)
  const [value, setValue] = useState(parcel.tracking_number ?? "")
  const [isSaving, setIsSaving] = useState(false)
  const [errors, setErrors] = useState<string[]>()
  const inputRef = useRef<HTMLInputElement>(null)

  // React's `autoFocus` runs before the dialog is open, when the field cannot
  // take the focus yet
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [])

  const save = async (): Promise<void> => {
    setIsSaving(true)
    setErrors(undefined)
    try {
      await sdkClient.parcels.update({
        id: parcel.id,
        tracking_number: value.trim() === "" ? null : value.trim(),
      })
      await mutateShipment()
      toast(t("apps.shipments.details.tracking_number_updated"))
      onClose()
    } catch (error) {
      setErrors(
        getApiErrorMessages(
          error,
          t("apps.shipments.details.tracking_number_update_failed"),
        ),
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Modal
      show
      size="small"
      dismissible={!isSaving}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <Modal.Header>
        {parcel.tracking_number != null && parcel.tracking_number !== ""
          ? t("apps.shipments.labels.edit_tracking")
          : t("apps.shipments.labels.add_tracking")}
      </Modal.Header>
      <Modal.Body>
        <Input
          label={t("apps.shipments.labels.tracking_number")}
          name="tracking_number"
          value={value}
          autoComplete="off"
          ref={inputRef}
          onChange={(event) => {
            setValue(event.currentTarget.value)
          }}
        />
        {errors != null && (
          <Text variant="danger" size="small" tag="div" className="mt-2">
            {errors.join(". ")}
          </Text>
        )}
      </Modal.Body>
      <Modal.Footer>
        <ModalFooterButtons>
          <Button
            type="button"
            variant="secondary"
            size="small"
            disabled={isSaving}
            onClick={onClose}
          >
            {t("common.cancel")}
          </Button>
          <Button type="submit" size="small" disabled={isSaving}>
            {t("common.update")}
          </Button>
        </ModalFooterButtons>
      </Modal.Footer>
    </Modal>
  )
}
