(() => {
  const $ = id => document.getElementById(id);
  // The static product page reads the inventory service over HTTPS in the background.
  const apiOrigin = 'https://mercante-in-giappone.hagakuresush-0222.chatgpt.site';
  const secureShop = 'https://mercanteingiappone.hagakuresushi.it';
  const insecure = location.protocol!=='https:';
  const form = $('preorder-form');
  const dialog = $('review-dialog');
  const qty = $('quantity');
  const pay = $('pay');
  const result = $('order-result');
  const format = new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',minimumFractionDigits:0});
  const price = cents => format.format(cents / 100);
  const pieces = n => n + (n===1 ? ' cofanetto' : ' cofanetti');
  const venue = value => Array.from(form.elements.pickup).find(el=>el.value===value)?.nextElementSibling;
  let snapshot = null;
  let loading = 0;
  let busy = false;
  let pending = null;
  let orderId = null;
  const messageClosed = 'I pagamenti online non sono ancora attivi. Nessun cofanetto è stato riservato.';
  const stored = 'mercante-preordine';
  const remember = id => {
    try {
      if (id) sessionStorage.setItem(stored,id);
      else sessionStorage.removeItem(stored);
    } catch { /* The Stripe return URL also carries the random order key. */ }
  };
  async function api(endpoint,body) {
    const response = await fetch(apiOrigin+'/api/' + endpoint,{
      method:body ? 'POST' : 'GET', cache:'no-store', redirect:'error',
      headers:body ? {'Content-Type':'application/json'} : {},
      body:body ? JSON.stringify(body) : undefined,
      signal:AbortSignal.timeout(24000),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    return data;
  }
  function updateQty() {
    const n = qty.valueAsNumber;
    const max = snapshot?.remaining || 0;
    const valid = Number.isInteger(n) && n>0 && n<=max;
    $('minus').disabled = !max || !(n>1);
    $('plus').disabled = !max || n>=max;
    $('total').textContent = valid ? price(n*snapshot.unitAmount) : '—';
    $('review').disabled = !max;
    if (busy) return;
    if (dialog.open && pending) {
      pay.disabled = !snapshot?.enabled || pending.quantity>max || pending.unitAmount!==snapshot.unitAmount;
      if (!snapshot) $('pay-note').textContent = 'Impossibile verificare la disponibilità. Riprova tra poco.';
      else if (pending.quantity>max || pending.unitAmount!==snapshot.unitAmount) {
        $('pay-note').textContent = 'La disponibilità o il prezzo sono cambiati. Rivedi il preordine.';
      } else if (!snapshot.enabled) $('pay-note').textContent = messageClosed;
    }
  }
  function renderStock(s) {
    snapshot = s;
    const remaining = s?.remaining || 0;
    const label = !s ? 'Da verificare' : s.soldOut ? 'Edizione esaurita'
      : remaining === 0 ? 'Tutti riservati' : remaining===1 ? '1 rimasto' : remaining+' rimasti';
    document.querySelectorAll('[data-stock]').forEach(node=>{
      if (node.textContent!==label) node.textContent=label;
    });
    document.documentElement.style.setProperty('--remaining', (s ? remaining/s.total*100 : 0)+'%');
    const cta = s && !remaining ? (s.soldOut ? 'Esaurito' : 'Tutti riservati') : 'Pre-order now';
    document.querySelectorAll('[data-cta]').forEach(node=>{
      node.textContent=cta;
      node.lang = cta==='Pre-order now' ? 'en':'it';
    });
    if (s) document.querySelectorAll('[data-price]').forEach(node=>node.textContent=price(s.unitAmount));
    $('retry-stock').hidden = !!s;
    $('order-info').textContent = !s ? 'Disponibilità non raggiungibile. Riprova tra poco.'
      : s.soldOut ? 'I 50 cofanetti di questa edizione sono esauriti.'
      : !remaining ? 'Tutti i cofanetti sono al momento riservati. Ricontrolla tra poco.'
      : !s.enabled ? 'Puoi vedere il riepilogo. I pagamenti online non sono ancora attivi.'
      : s.testing ? 'Modalità di prova Stripe. Nessun acquisto reale.'
      : 'Dopo il pagamento con Stripe scarica la ricevuta e presentala al ritiro.';
    form.querySelector('fieldset').disabled = !remaining;
    qty.disabled = !remaining;
    qty.max = String(remaining || 1);
    $('review').textContent = s && !remaining ? label : 'Rivedi il preordine';
    updateQty();
  }
  async function refresh() {
    if (insecure) {
      renderStock(null);
      $('order-info').textContent='Stiamo aggiornando il sito. Il preordine sarà disponibile su questa pagina appena la connessione sicura sarà attiva.';
      $('retry-stock').textContent='Riprova in HTTPS';
      $('retry-stock').onclick=()=>location.replace(secureShop+'/#ordina');
      return;
    }
    const tag = ++loading;
    try {
      const data = await api('stock');
      if (!Number.isInteger(data.remaining) || data.total!==50 || data.remaining<0 || data.remaining>data.total ||
          !Number.isInteger(data.unitAmount) || data.unitAmount<=0) throw new Error();
      if (tag===loading) renderStock(data);
    } catch {
      if (tag===loading) renderStock(null);
    }
  }
  $('retry-stock').onclick=refresh;
  $('plus').onclick=()=>{qty.stepUp();updateQty();};
  $('minus').onclick=()=>{qty.stepDown();updateQty();};
  qty.oninput=updateQty;
  form.onsubmit=event=>{
    event.preventDefault();
    if (!snapshot?.remaining || busy || !form.reportValidity()) return;
    const pickup = form.elements.pickup.value;
    const quantity = qty.valueAsNumber;
    const node = venue(pickup);
    pending = {quantity,pickup,unitAmount:snapshot.unitAmount};
    $('review-venue').textContent = node.querySelector('strong').textContent;
    $('review-address').textContent = node.querySelector('small').textContent;
    $('review-count').textContent = pieces(quantity) + ' × ' + price(snapshot.unitAmount);
    $('review-amount').textContent = price(quantity*snapshot.unitAmount);
    pay.querySelector('b').textContent = 'Paga ' + price(quantity*snapshot.unitAmount) + ' con Stripe';
    $('pay-note').textContent = snapshot.testing ? 'Pagamento di prova. Nessun addebito reale.'
      : 'Inserisci nome e cognome, email e dati di pagamento su Stripe. Il nome comparirà sulla ricevuta di ritiro.';
    dialog.showModal();
    updateQty();
  };
  dialog.querySelector('.dialog-close').onclick=$('back').onclick=()=>{if (!busy) dialog.close();};
  dialog.addEventListener('cancel',e=>{if (busy) e.preventDefault();});
  function setBusy(value) {
    busy=value;
    pay.disabled=value;
    $('back').disabled=value;
    dialog.querySelector('.dialog-close').disabled=value;
    dialog.setAttribute('aria-busy',String(value));
  }
  function goToStripe(url) {
    if (new URL(url).origin!=='https://checkout.stripe.com') throw new Error();
    location.assign(url);
  }
  pay.onclick=async ()=>{
    if (busy || !snapshot?.enabled || !pending || pay.disabled) return;
    setBusy(true);
    $('pay-note').textContent = 'Apertura del pagamento sicuro…';
    const id=crypto.randomUUID();
    remember(id);
    try {
      const data=await api('checkout',{id,pickup:pending.pickup,quantity:pending.quantity});
      if (data.url) {
        goToStripe(data.url);
        return;
      }
    } catch (error) {
      if (['not_configured','stripe_unavailable','unavailable','invalid_order'].includes(error.message)) {
        remember(null);
        setBusy(false);
        await refresh();
        $('pay-note').textContent=error.message==='unavailable'
          ? 'Quantità non disponibile o troppi preordini in corso. Controlla la quantità o riprova fra poco.'
          : 'Pagamento non disponibile. Nessun addebito effettuato. Riprova tra poco.';
        return;
      }
    }
    // A lost response might have created a valid session. Recover it before
    // permitting another checkout attempt.
    setBusy(false);
    dialog.close();
    checkOrder(id,false);
  };
  function present(title,description) {
    form.hidden=true;
    result.hidden=false;
    $('download-info').textContent='';
    $('download').onclick=null;
    for (const id of ['receipt','download','print','check-again','resume','edit']) $(id).hidden=true;
    $('result-title').textContent=title;
    $('result-text').textContent=description;
  }
  function restoreForm() {
    orderId=null;
    remember(null);
    history.replaceState(null,'','#ordina');
    result.hidden=true;
    $('download').onclick=null;
    for (const id of ['receipt-name','receipt-date','receipt-code','receipt-qty','receipt-venue','receipt-status']) $(id).textContent='';
    form.hidden=false;
    refresh();
    form.querySelector('input:checked')?.focus({preventScroll:true});
  }
  async function checkOrder(id,cancel) {
    orderId=id;
    present('Verifica in corso',cancel ? 'Controlliamo se il pagamento è stato annullato.' : 'Controlliamo lo stato del pagamento con Stripe.');
    result.focus({preventScroll:true});
    $('ordina').scrollIntoView({behavior:'instant',block:'start'});
    try {
      const data=await api(cancel ? 'cancel':'status',{id});
      const locationNode=venue(data.pickup);
      if (locationNode) form.elements.pickup.value=data.pickup;
      if (data.quantity) qty.value=data.quantity;
      if (data.status==='paid') {
        remember(null);
        history.replaceState(null,'','#ordine/'+id);
        const when=ts=>new Date(ts*1000).toLocaleString('it-IT',{timeZone:'Europe/Rome',day:'2-digit',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'});
        present(data.testing ? 'Pagamento di prova' : data.collectedAt ? 'Ordine ritirato' : 'Preordine confermato',
          data.testing ? 'Questa conferma di prova non è valida per il ritiro.'
          : data.collectedAt ? 'Il ristorante ha registrato il ritiro del tuo ordine.'
          : 'Scarica la ricevuta e presentala al ristorante, sul telefono o stampata. Conserva questa pagina per scaricarla di nuovo.');
        $('receipt-code').textContent=data.code;
        $('receipt-name').textContent=data.name || 'Nome in verifica';
        $('receipt-date').textContent='Pagamento del '+when(data.paidAt);
        $('receipt-status').textContent=data.collectedAt?'Ritirato il '+when(data.collectedAt):'Ritiro dal '+data.from;
        $('receipt-qty').textContent=pieces(data.quantity)+' · '+price(data.amount);
        $('receipt-venue').textContent=locationNode.querySelector('strong').textContent+' · '+locationNode.querySelector('small').textContent;
        $('print').hidden=$('receipt').hidden=false;
        if (!data.name) {
          $('download-info').textContent='Stiamo recuperando il nome da Stripe. Riprova tra poco o conserva il codice.';
          $('check-again').hidden=false;
        } else if (typeof window.downloadReceipt==='function') {
          const download=$('download');
          download.hidden=false;
          download.onclick=async()=>{
            download.disabled=true;
            $('download-info').textContent='Preparazione del PDF…';
            try {
              await window.downloadReceipt(data);
              $('download-info').textContent='Se il PDF si apre sul telefono, salvalo nei tuoi file.';
            } catch {
              $('download-info').textContent='Usa “Stampa ricevuta” e scegli il salvataggio in PDF.';
            } finally {download.disabled=false;}
          };
        } else {
          $('print').textContent='Stampa o salva la ricevuta in PDF';
        }
        $('edit').hidden=false;
        $('edit').textContent='Nuovo preordine';
      } else if (data.status==='expired') {
        remember(null);
        history.replaceState(null,'','#ordina');
        present(cancel ? 'Pagamento annullato':'Pagamento scaduto','Il preordine non è stato concluso. Puoi controllare la disponibilità e riprovare.');
        $('edit').textContent='Torna al preordine';
        $('edit').hidden=false;
      } else if (data.status==='open' && data.url) {
        present('Pagamento da completare',pieces(data.quantity)+' · '+price(data.amount)+' · '+locationNode.querySelector('strong').textContent);
        $('resume').href=data.url;
        $('resume').hidden=false;
        $('edit').textContent='Annulla il pagamento';
        $('edit').hidden=false;
      } else {
        present('Pagamento in verifica','Attendi qualche istante prima di ricontrollare. Non avviare un nuovo pagamento.');
        $('check-again').hidden=false;
      }
    } catch (error) {
      if (error.message==='missing') {
        remember(null);
        present('Ordine non trovato','Non risulta un preordine associato a questo codice.');
        $('edit').hidden=false;
        $('edit').textContent='Torna al preordine';
      } else {
        present('Verifica non riuscita','Controlla di nuovo prima di effettuare un altro pagamento.');
        $('check-again').hidden=false;
      }
    }
    refresh();
  }
  $('edit').onclick=()=>!$('resume').hidden ? checkOrder(orderId,true) : restoreForm();
  $('print').onclick=()=>window.print();
  $('check-again').onclick=()=>checkOrder(orderId,false);
  function init() {
    if (insecure) return refresh();
    setBusy(false);
    dialog.close();
    const returned=/^#(ordine|annulla)\/([a-f0-9-]{36})$/i.exec(location.hash);
    let id=returned?.[2];
    try {id ||= sessionStorage.getItem(stored);} catch {}
    if (id) checkOrder(id,returned?.[1]==='annulla');
    else refresh();
  }
  init();
  addEventListener('pageshow',event=>{if (event.persisted) init();});
  document.addEventListener('visibilitychange',()=>{if (!document.hidden&&!busy) refresh();});
  setInterval(()=>{if (!document.hidden&&!busy) refresh();},20000);
})();
