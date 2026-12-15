import type en from "./en"

const it: typeof en = {
  apps: {
    orders: {
      attributes: {
        status: "Stato",
        payment_status: "Stato pagamento",
        fulfillment_status: "Stato spedizione",
      },
      tasks: {
        cart: "Carrello",
        archived: "Archiviati",
        request_return: "Richiedi reso",
      },
      details: {
        summary: "Riepilogo",
        to_be_calculated: "Da calcolare",
        shipping: "Spedizione",
        subtotal: "Totale parziale",
        total: "Totale",
        payment_method: "Metodo di pagamento",
        taxes: "Tasse",
        included: "incluse",
        discount: "Sconto",
        use_for_shipping: "Usa per la spedizione",
        use_for_billing: "Usa per la fatturazione",
        new_total_line1:
          "Il nuovo totale è {{new_total}}, {{difference}} in più rispetto al totale originale.",
        new_total_line2: "Modifica il totale per renderlo uguale o inferiore.",
        waiting_for_successful_capture: "In attesa di catturare il pagamento",
        customer_registered: "Registrato",
        customer_guest: "Ospite",
        copied_from: "Copiato dall'ordine",
      },
      form: {
        language: "Lingua",
        language_hint: "La lingua usata per il checkout",
        error_create_order:
          "Non è possibile creare l'ordine senza un prodotto valido. Selezionane uno.",
        email: "Indirizzo Email",
        email_placeholder: "Cerca o aggiungi un indirizzo email",
        email_hint: "L'indirizzo email del cliente per questo ordine.",
        coupon_code: "Codice coupon",
        select_adjustment_amount:
          "Seleziona un tipo di importo positivo per aumentare il totale dell'ordine.",
        manual_adjustment_name: "Modifica manuale",
      },
      actions: {
        add_item: "Aggiungi prodotto",
        approve: "Approva",
        archive: "Archivia",
        cancel_transactions: "Annulla pagamento",
        cancel: "Annulla ordine",
        capture_payment: "Cattura pagamento",
        capture: "Cattura",
        place: "Piazza ordine",
        refund: "Rimborsa",
        refund_payment: "Rimborsa pagamento",
        unarchive: "Ripristina",
        continue_editing: "Continua modifiche",
        finish_editing: "Finalizza",
        adjust_total: "Modifica il totale",
        view_details: "Vedi dettagli",
      },
      duplicate: {
        action: "Duplica",
        title: "Duplicare questo ordine?",
        description:
          "Un nuovo ordine con lo stesso cliente, gli stessi prodotti e indirizzi si apre nell'editor, da controllare e piazzare. Questo ordine non viene modificato.",
        copying: "Duplicazione dell'ordine in corso…",
        confirm: "Duplica",
        error_aborted:
          "Questo ordine è già in fase di duplicazione. Riprova tra qualche secondo.",
        error_failed: "Non è stato possibile duplicare l'ordine.",
        error_timeout:
          "La duplicazione dell'ordine sta richiedendo più tempo del previsto. Il nuovo ordine comparirà nella lista ordini appena pronto.",
      },
      shipments: {
        origin: "Origine",
        destination: "Destinazione",
        tracking_number: "Numero di tracking",
        tracking_number_other: "Numeri di tracking",
        more_tracking_numbers: "+{{count}} altri",
        items: "Articoli",
        parcels_count: "{{count}} collo",
        parcels_count_other: "{{count}} colli",
        shipped_on: "Spedita il",
        delivered_on: "Consegnata il",
        track: "Traccia",
        waiting_for_stock_transfer:
          "In attesa del trasferimento di magazzino #{{number}}",
        waiting_for_stock_transfers:
          "In attesa di {{count}} trasferimenti di magazzino",
      },
    },
    returns: {
      details: {
        origin: "Magazzino origine",
        destination: "Magazzino destinazione",
        to_destination: "Verso",
      },
    },
  },
}

export default it
