import type en from "./en"

const it: typeof en = {
  apps: {
    shipments: {
      attributes: {
        status: "Stato spedizione",
      },
      details: {
        items: "Articoli",
        to_pick: "Da prelevare",
        arriving: "In arrivo",
        to_pack: "Da imballare",
        packed_items: "Articoli imballati",
        shipped_items: "Articoli spediti",
        no_items: "Nessun articolo trovato",
        all_stock_transfers_cancelled:
          "Tutti i trasferimenti di magazzino sono stati annullati",
        waiting_for_stock_transfer:
          "In attesa del trasferimento di magazzino #{{number}}",
        waiting_for_stock_transfers:
          "In attesa di {{count}} trasferimenti di magazzino",
        waiting_for_stock_transfers_note:
          "Disponibile quando tutti i trasferimenti di magazzino sono completati",
        pack_all_to_purchase_labels:
          "Imballa tutti gli articoli per acquistare le etichette",
        pack_all_to_mark_ready_to_ship:
          "Imballa tutti gli articoli per segnarla come pronta per la spedizione",
        transfer_number: "Trasferimento #{{number}}",
        transfer_upcoming_from: "In arrivo da {{location}}",
        transfer_on_hold_at: "In attesa presso {{location}}",
        transfer_picking_at: "In prelievo presso {{location}}",
        transfer_in_transit_from: "In transito da {{location}}",
        back_to_picking_title: "Tornare al prelievo?",
        back_to_picking_description:
          "Tutti i colli vengono rimossi e i loro articoli tornano nella lista di prelievo.",
        labels_not_voided: "Le etichette acquistate non vengono annullate.",
        remove_parcel_title: "Rimuovere il collo?",
        remove_parcel_description:
          "I suoi articoli tornano nella lista da imballare.",
        status_change_failed: "Impossibile cambiare lo stato della spedizione",
        tracking_number_updated: "Numero di tracking aggiornato",
        tracking_number_update_failed:
          "Impossibile aggiornare il numero di tracking",
        label_already_purchased: "Etichetta già acquistata",
        get_rates_error: "Errore nel recupero delle tariffe",
        purchase_label_error:
          "Errore nell'acquisto dell'etichetta di spedizione. Contatta il tuo corriere.",
        select_rate: "Seleziona una tariffa di spedizione",
        getting_rates: "Recupero tariffe...",
        purchasing: "Acquisto in corso...",
        not_in_packing: "La spedizione non è in stato di imballaggio",
        picking_list: "Lista di prelievo",
        origin: "Magazzino di partenza",
        ship_from: "Partenza da",
        ship_to: "Destinazione",
        weight: "Peso",
      },
      tasks: {
        packing: "Da imballare",
      },
      actions: {
        create_parcel: "Crea collo",
        remove_parcel: "Rimuovi collo",
        put_on_hold: "Metti in sospeso",
        start_picking: "Inizia prelievo",
        start_packing: "Inizia imballaggio",
        continue_packing: "Continua imballaggio",
        set_back_to_picking: "Torna in stato prelievo",
        set_ready_to_ship: "Segna come pronto per la spedizione",
        set_shipped: "Segna come spedito",
        set_delivered: "Segna come consegnato",
        purchase_label: "Acquista etichetta",
        purchase_labels: "Acquista etichette",
      },
      form: {
        unit_of_weight: "Unità di peso",
        required_package: "Selezionare un imballo",
        invalid_weight: "Selezionare un peso valido",
        invalid_unit_of_weight: "Selezionare un'unità di peso valida",
        incoterms_rules: "Regole Incoterms",
        select_option: "Seleziona un'opzione",
        delivery_confirmation: "Conferma di consegna",
        require_custom_forms: "Richiedi moduli doganali",
        customs_info_type: "Tipo di merce che stai spedendo",
        content_explanation_hint: "Descrivi brevemente il contenuto del pacco",
        customs_info_failed_delivery_label:
          "Istruzioni in caso di mancata consegna",
        customs_info_restriction_type_label: "Trattamenti speciali richiesti",
        customs_info_customs_signer_label: "Firma doganale",
        customs_info_confirm_checkbox_label:
          "Confermo che le informazioni sono corrette",
        required_custom_form_value:
          "Richiesto quando si specifica un valore del modulo doganale",
        required_if_other_is_selected: 'Richiesto se "Altro" è selezionato',
        required_restriction_comments:
          "Richiesto se si specificano restrizioni doganali",
        customs_info_customs_signer_signature: "Firma",
        customs_info_customs_signer_no_signature: "Nessuna firma",
        customs_info_type_merchandise: "Merce",
        customs_info_type_gift: "Regalo",
        customs_info_type_documents: "Documenti",
        customs_info_type_returned_goods: "Beni restituiti",
        customs_info_type_sample: "Campione",
        customs_info_type_other: "Altro",
        customs_info_failed_delivery_return: "Restituzione",
        customs_info_failed_delivery_abandon: "Abbandono",
        customs_info_restriction_type_none: "Nessuna restrizione",
        customs_info_restriction_type_other: "Altro",
        customs_info_restriction_type_quarantine: "Quarantena",
        customs_info_restriction_type_sanitary_phytosanitary_inspection:
          "Ispezione sanitaria o fitosanitaria",
        no_packages_found: "Nessun imballo trovato in questo magazzino",
        select_package: "Seleziona un imballo",
        packing_items: "Prodotti",
        pack_items: "Imballa elementi · {{items}}",
        more_options: "Altre opzioni",
      },
    },
  },
}

export default it
