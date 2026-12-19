const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const compactViewport = matchMedia('(max-height: 640px)');
const canAnimateOnScroll = () => !motionPreference.matches && !compactViewport.matches;

const opening = document.querySelector('.opening');
const hero = document.querySelector('.hero');
const boxFrame = document.querySelector('#box-frame');
const boxControl = document.querySelector('#box-control');
const boxAction = document.querySelector('#box-action');
const unboxProgress = document.querySelector('.unbox-progress span');
const lastFrame = 35;
const clamp = (value) => Math.min(1, Math.max(0, value));
const frameSource = (index) => `media/apertura/${index}.webp`;

const frames = new Map([[0, boxFrame]]);
let unboxingLoaded = false;
let currentFrame = 0;
let clickProgress = null;
let pendingScroll = false;
let animationId = 0;

function prepareFrames() {
  if (unboxingLoaded || motionPreference.matches) return;
  unboxingLoaded = true;
  // Load the endpoint and coarse steps first so fast scrolling stays responsive.
  const keyframes = [35, 7, 14, 21, 28];
  const remaining = Array.from({length: lastFrame}, (_, index) => index + 1)
    .filter((index) => !keyframes.includes(index));
  for (const index of [...keyframes, ...remaining]) {
    const frame = new Image();
    frame.src = frameSource(index);
    frames.set(index, frame);
  }
}

function paintBox(progress) {
  const target = Math.round(progress * lastFrame);
  // Use the nearest available step as the sequence loads.
  let visibleFrame = target;
  if (target > 0 && target < lastFrame && !frames.get(target)?.naturalWidth) {
    const loadedSteps = [...frames].filter(([index, image]) => index === 0 || image.naturalWidth);
    visibleFrame = loadedSteps.reduce((closest, [index]) =>
      Math.abs(index - target) < Math.abs(closest - target) ? index : closest, 0);
  }
  if (visibleFrame !== currentFrame) {
    currentFrame = visibleFrame;
    boxFrame.src = frameSource(visibleFrame);
  }
  unboxProgress.style.transform = `scaleX(${progress})`;
  const isOpen = target >= lastFrame / 2;
  const label = isOpen ? 'Chiudi il cofanetto' : 'Apri il cofanetto';
  boxControl.setAttribute('aria-label', label);
  boxControl.setAttribute('aria-pressed', String(isOpen));
  boxAction.firstChild.nodeValue = `${label} `;
  boxAction.lastElementChild.textContent = isOpen ? '−' : '＋';
}

function syncScroll() {
  pendingScroll = false;
  if (!canAnimateOnScroll() || clickProgress !== null) return;
  const range = opening.offsetHeight - hero.offsetHeight;
  const progress = range > 0 ? clamp(-opening.getBoundingClientRect().top / range) : 0;
  paintBox(progress);
}

function queueScroll() {
  if (pendingScroll) return;
  pendingScroll = true;
  requestAnimationFrame(syncScroll);
}

function handleScroll() {
  if (clickProgress !== null && Math.abs(window.scrollY - clickScrollY) > 24) {
    clickProgress = null;
    cancelAnimationFrame(animationId);
  }
  queueScroll();
}

let clickScrollY = 0;
function toggleBox() {
  cancelAnimationFrame(animationId);
  prepareFrames();
  const start = currentFrame / lastFrame;
  const end = boxControl.getAttribute('aria-pressed') === 'true' ? 0 : 1;
  clickScrollY = window.scrollY;
  clickProgress = end;
  if (motionPreference.matches) {
    paintBox(end);
    return;
  }
  const time = performance.now();
  function animate(now) {
    const progress = clamp((now - time) / 650);
    const eased = 1 - (1 - progress) ** 3;
    paintBox(start + (end - start) * eased);
    if (progress < 1) animationId = requestAnimationFrame(animate);
  }
  animationId = requestAnimationFrame(animate);
}

function updateMotion() {
  document.documentElement.classList.toggle('motion', canAnimateOnScroll());
  cancelAnimationFrame(animationId);
  clickProgress = null;
  if (canAnimateOnScroll()) {
    prepareFrames();
    syncScroll();
  } else {
    paintBox(0);
  }
}

window.addEventListener('scroll', handleScroll, {passive: true});
window.addEventListener('resize', queueScroll, {passive: true});
motionPreference.addEventListener('change', updateMotion);
compactViewport.addEventListener('change', updateMotion);
boxControl.addEventListener('click', toggleBox);
boxAction.addEventListener('click', toggleBox);
document.querySelector('#scroll-open').addEventListener('click', (event) => {
  if (!canAnimateOnScroll()) return;
  event.preventDefault();
  cancelAnimationFrame(animationId);
  clickProgress = null;
  window.scrollTo({
    top: opening.offsetTop + opening.offsetHeight - hero.offsetHeight,
    behavior: 'smooth',
  });
});
updateMotion();

const cards = [
  {
    id: 8, title: 'Hachikō', japanese: 'ハチ公',
    clue: 'Ogni sera alla stessa uscita di Shibuya. Tutti guardano l’orologio, lui riconosce i passi.',
    note: 'Hachikō continuò a tornare alla stazione di Shibuya dopo la morte del suo padrone. Oggi, a Tokyo, ci si dà appuntamento davanti alla statua dell’Akita che continuò ad aspettare.',
  },
  {
    id: 23, title: 'Il Monte Fuji', japanese: '富士山',
    clue: 'Alle cinque del mattino il lago è ancora buio. È la montagna a prendere la luce per prima.',
    note: 'Il profilo del Fuji ritorna in un’altra carta del mazzo, La Grande Onda. Nella stampa di Hokusai è quella piccola cima che spunta all’orizzonte tra le barche e la schiuma.',
  },
  {
    id: 40, title: 'Hagakure Roll', japanese: '葉隠',
    clue: 'Sul piatto ce ne sono otto e al tavolo siamo in nove. Il nome scritto sul menu è lo stesso che c’è sulla porta.',
    note: 'La carta 40 porta nel mazzo la cucina di Hagakure. È dedicata al roll che porta il nome del brand.',
  },
  {
    id: 36, title: 'Il Nigiri', japanese: '握り',
    clue: 'Lo chef stringe un boccone di riso nel palmo, poi gli posa sopra una fettina di pesce.',
    note: 'Il nome rimanda al gesto di stringere il riso con la mano. È da quel piccolo boccone modellato nel palmo che prende forma il nigiri.',
  },
  {
    id: 2, title: 'Il Daruma', japanese: '達磨',
    clue: 'Quando esprimi un desiderio mi dipingi un occhio. L’altro aspetta che tu mantenga la promessa.',
    note: 'Al Daruma si dipinge un occhio quando si fissa un obiettivo e l’altro quando lo si raggiunge. Per chi lo tiene in casa è un promemoria da guardare ogni giorno.',
  },
  {
    id: 37, title: 'Il Ramen', japanese: '拉麺',
    clue: 'L’ultima serranda è ancora alzata. Da dietro la tenda arriva il profumo del brodo, poi il rumore di qualcuno che tira su i noodles.',
    note: 'Brodo, noodles di grano e guarnizioni cambiano da una regione all’altra. Una ciotola può raccontare una città, anche prima del primo assaggio.',
  },
  {
    id: 1, title: 'Il Gatto', japanese: '猫',
    clue: 'Il pescivendolo chiude e il suo cliente più puntuale arriva in silenzio. Ha i baffi e paga facendo le fusa.',
    note: 'In giapponese, gatto si dice neko. La figura porta nel mazzo un incontro familiare, facile da fare anche in un vicolo di Tokyo.',
  },
  {
    id: 17, title: 'Il Riccio', japanese: '海胆',
    clue: 'Per aprirmi bisogna fare attenzione alle spine. Dentro, il cuoco trova un boccone color arancio che sa di mare.',
    note: 'Al bancone del sushi lo chiamano uni. Dentro il guscio spinoso del riccio di mare si nasconde il boccone morbido che arriva nel piatto.',
  },
  {
    id: 24, title: 'La Grande Onda', japanese: '大波',
    clue: 'In una stampa di Hokusai, tre barche sembrano minuscole sotto un arco di schiuma. Il Fuji si vede appena.',
    note: 'Nella celebre stampa di Hokusai la schiuma sovrasta tre barche. Guarda oltre la cresta dell’onda e ritroverai il Monte Fuji, anche lui nel mazzo.',
  },
  {
    id: 12, title: 'La Lanterna', japanese: '提灯',
    clue: 'Appesa davanti alla porta, di giorno sembro fatta solo di carta. Di sera la mia luce dice ai passanti che il locale è aperto.',
    note: 'La chōchin è una lanterna tradizionale di carta. Di sera la sua luce segnala l’ingresso di botteghe e ristoranti.',
  },
  {
    id: 18, title: 'Il Mercato del Pesce', japanese: '築地',
    clue: 'A Tsukiji la cuoca esce con una cassetta di ghiaccio, due pesci per il servizio e il nome di un venditore da ricordare.',
    note: 'Tsukiji è il quartiere di Tokyo legato allo storico mercato del pesce. Le bancarelle e i locali del mercato esterno fanno ancora parte della vita del quartiere.',
  },
  {
    id: 4, title: 'Il Giardino Zen', japanese: '枯山水',
    clue: 'Qui le onde si fanno con un rastrello. Sulla ghiaia, poche pietre bastano a disegnare un paesaggio.',
    note: 'Nel giardino secco, pietre e ghiaia evocano un paesaggio. I solchi del rastrello possono suggerire il movimento dell’acqua.',
  },
  {
    id: 29, title: 'Il Tempio d’Oro', japanese: '金閣寺',
    clue: 'A Kyoto, quando il vento si ferma, nello stagno compare un secondo edificio. Brilla quanto il primo.',
    note: 'A Kyoto, il Padiglione d’Oro prende il nome dalla foglia d’oro che lo riveste. Il riflesso nello stagno è parte della sua immagine più nota.',
  },
  {
    id: 31, title: 'L’Origami', japanese: '折り紙',
    clue: 'Per fare una gru bastano un quadrato e due mani. Le ali nascono piega dopo piega.',
    note: 'Da un quadrato di carta si può far emergere una figura piega dopo piega. La gru è una delle forme classiche dell’origami.',
  },
  {
    id: 34, title: 'Lo Shinkansen', japanese: '新幹線',
    clue: 'Il bentō è ancora chiuso quando lasciamo Tokyo. Il paesaggio corre così in fretta che il Fuji sembra l’unica cosa ferma.',
    note: 'Lo Shinkansen è la rete ferroviaria giapponese ad alta velocità. Il profilo affusolato dei treni porta nel mazzo un’immagine del Giappone contemporaneo.',
  },
];
const cardDialog = document.querySelector('#card-dialog');
const cardImage = cardDialog.querySelector('img');
const caption = document.querySelector('#card-caption');
const cardJapanese = document.querySelector('#card-japanese');
const cardIndex = document.querySelector('#card-index');
const cardNote = document.querySelector('#card-note');
let activeCard = null;

const cardNumber = (card) => String(card.id).padStart(2, '0');
const cardSource = (card, width = 650) => `media/carte/${cardNumber(card)}-${width}.webp`;

const deckScroll = document.querySelector('#deck-scroll');
const deckReel = document.querySelector('#deck-reel');
const deckTarget = document.querySelector('#deck-target');
const deckName = document.querySelector('#deck-name');
const deckCount = document.querySelector('#deck-count');
const deckProgress = document.querySelector('.deck-progress span');
const previousCards = document.querySelector('#previous');
const nextCards = document.querySelector('#next');
const openingFace = document.querySelector('#deck-opening-face');
const invitationFace = document.querySelector('#deck-invitation');
const invitationAction = document.querySelector('#deck-invitation-action');

const previewFaces = cards.map((card) => {
  const image = new Image(650, 900);
  image.className = 'deck-face';
  image.alt = '';
  image.draggable = false;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.sizes = '(max-width: 800px) min(51vw, 240px), clamp(170px, 17.5vw, 270px)';
  image.srcset = `${cardSource(card, 260)} 260w, ${cardSource(card)} 650w`;
  image.src = cardSource(card);
  return image;
});
invitationFace.before(...previewFaces);

const deckFaces = [openingFace, ...previewFaces, invitationFace];
const lastDeckSlide = deckFaces.length - 1;
deckReel.style.setProperty('--deck-slides', deckFaces.length);
document.querySelector('#deck-stops').append(...deckFaces.map(() => document.createElement('span')));

if ('IntersectionObserver' in window) {
  const preloadDeck = new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    for (const face of [openingFace, ...previewFaces]) face.loading = 'eager';
    observer.disconnect();
  }, {rootMargin: '650px 0px'});
  preloadDeck.observe(deckScroll);
}

let deckWidth = 0;
let deckIndex = -1;
let deckDestination = null;
let deckFrame = 0;
let topFace = openingFace;
let underFace = null;

const faceAngle = (face) => face === openingFace ? -7 : -2;

function renderDeckLabel(index) {
  const card = cards[index - 1];
  const atEnd = index === lastDeckSlide;
  deckName.textContent = card?.title ?? (atEnd ? 'Anteprima completa' : 'Mazzo coperto');
  deckCount.textContent = `${Math.min(index, cards.length)} di ${cards.length}`;
  previousCards.setAttribute('aria-disabled', String(index === 0));
  nextCards.setAttribute('aria-disabled', String(atEnd));
  deckTarget.classList.toggle('deck-at-end', atEnd);
  if (card) {
    deckTarget.setAttribute('aria-label', `Guarda ${card.title}, carta ${cardNumber(card)}`);
    deckTarget.setAttribute('aria-haspopup', 'dialog');
  } else {
    deckTarget.setAttribute('aria-label', atEnd
      ? `Scopri le altre 25 carte. ${invitationAction.textContent}` : 'Svela la prima carta');
    deckTarget.removeAttribute('aria-haspopup');
  }
  nextCards.setAttribute('aria-label', index === 0 ? 'Svela la prima carta'
    : index >= cards.length ? 'Scopri le altre 25 carte' : 'Carta successiva');
}

function paintDeck() {
  const position = clamp(deckScroll.scrollLeft / (deckWidth * lastDeckSlide)) * lastDeckSlide;
  const nearest = Math.round(position);
  const fraction = Math.abs(position - nearest);
  const animating = !motionPreference.matches && fraction > .005;
  const first = animating ? Math.floor(position) : nearest;
  const progress = animating ? position - first : 0;
  const top = deckFaces[first];
  const under = animating ? deckFaces[first + 1] : null;

  if (top !== topFace || under !== underFace) {
    topFace.classList.remove('deck-top');
    underFace?.classList.remove('deck-under');
    top.classList.add('deck-top');
    under?.classList.add('deck-under');
    topFace = top;
    underFace = under;
  }
  top.style.transform = `translate3d(${-.9 * deckWidth * progress}px, ${-12 * Math.sin(Math.PI * progress)}px, 0) rotate(${faceAngle(top) - 15 * progress}deg)`;
  top.style.opacity = String(1 - clamp((progress - .57) / .43));
  if (under) {
    under.style.transform = `translate3d(${8 * (1 - progress)}px, ${5 * (1 - progress)}px, 0) rotate(${faceAngle(under) + 4 * (1 - progress)}deg) scale(${.92 + .08 * progress})`;
    under.style.opacity = '1';
  }
  deckProgress.style.transform = `scaleX(${Math.min(position / cards.length, 1)})`;

  if (deckDestination === nearest && fraction < .015) deckDestination = null;
  if (deckIndex !== nearest) {
    deckIndex = nearest;
    renderDeckLabel(nearest);
  }
}

function queueDeckPaint() {
  if (deckFrame) return;
  deckFrame = requestAnimationFrame(() => {
    deckFrame = 0;
    paintDeck();
  });
}

function resizeDeck() {
  const width = deckScroll.getBoundingClientRect().width;
  if (!width || width === deckWidth) return;
  deckWidth = width;
  deckDestination = null;
  deckScroll.scrollTo({left: Math.max(0, deckIndex) * deckWidth, behavior: 'instant'});
  paintDeck();
}

function goToDeckSlide(index) {
  deckDestination = index;
  deckScroll.scrollTo({
    left: index * deckWidth,
    behavior: motionPreference.matches ? 'instant' : 'smooth',
  });
  queueDeckPaint();
}

function stepDeck(direction) {
  const from = deckDestination ?? deckIndex;
  const to = Math.max(0, Math.min(lastDeckSlide, from + direction));
  if (to !== from) goToDeckSlide(to);
}

deckScroll.addEventListener('scroll', queueDeckPaint, {passive: true});
deckScroll.addEventListener('wheel', () => { deckDestination = null; }, {passive: true});
window.addEventListener('resize', resizeDeck, {passive: true});
motionPreference.addEventListener('change', queueDeckPaint);

previousCards.addEventListener('click', () => stepDeck(-1));
nextCards.addEventListener('click', () => stepDeck(1));
deckTarget.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  stepDeck(event.key === 'ArrowLeft' ? -1 : 1);
});

let mouseDrag = null;
let suppressDeckClick = false;
deckScroll.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary) return;
  deckDestination = null;
  suppressDeckClick = false;
  if (event.pointerType === 'mouse' && event.button === 0) {
    mouseDrag = {id: event.pointerId, x: event.clientX, start: deckIndex, left: deckScroll.scrollLeft};
  }
});
deckScroll.addEventListener('pointermove', (event) => {
  if (mouseDrag?.id !== event.pointerId) return;
  const displacement = mouseDrag.x - event.clientX;
  if (!suppressDeckClick && Math.abs(displacement) < 7) return;
  if (!suppressDeckClick) {
    suppressDeckClick = true;
    deckScroll.classList.add('deck-dragging');
    deckScroll.setPointerCapture(event.pointerId);
  }
  const left = Math.max(0, mouseDrag.start - 1) * deckWidth;
  const right = Math.min(lastDeckSlide, mouseDrag.start + 1) * deckWidth;
  deckScroll.scrollLeft = Math.min(right, Math.max(left, mouseDrag.left + displacement));
});

function finishMouseDrag(event) {
  if (mouseDrag?.id !== event.pointerId) return;
  const drag = mouseDrag;
  mouseDrag = null;
  if (!suppressDeckClick) return;
  const displacement = drag.x - event.clientX;
  const direction = event.type === 'pointerup' && Math.abs(displacement) >= deckWidth * .17
    ? Math.sign(displacement) : 0;
  deckScroll.classList.remove('deck-dragging');
  goToDeckSlide(Math.max(0, Math.min(lastDeckSlide, drag.start + direction)));
}
deckScroll.addEventListener('pointerup', finishMouseDrag);
deckScroll.addEventListener('pointercancel', finishMouseDrag);
deckScroll.addEventListener('lostpointercapture', finishMouseDrag);
deckScroll.addEventListener('pointerleave', () => {
  if (!suppressDeckClick) mouseDrag = null;
});

deckTarget.addEventListener('click', (event) => {
  if ((suppressDeckClick && event.detail !== 0) || deckDestination !== null) return;
  if (deckIndex === 0) stepDeck(1);
  else if (deckIndex !== lastDeckSlide) showCard(cards[deckIndex - 1]);
  else if (location.hash === '#ordina') document.querySelector('#ordina').scrollIntoView();
  else location.hash = 'ordina';
});
resizeDeck();

function showCard(card) {
  activeCard = card;
  cardImage.src = cardSource(card);
  cardImage.alt = `Carta ${cardNumber(card)}, ${card.title}`;
  caption.textContent = card.title;
  cardJapanese.textContent = card.japanese;
  cardIndex.textContent = `Carta ${cardNumber(card)}`;
  cardNote.textContent = card.note;
  if (!cardDialog.open) cardDialog.showModal();
  else if (!motionPreference.matches) {
    cardImage.animate([{opacity: .3, transform: 'scale(.965)'}, {opacity: 1, transform: 'scale(1)'}], {duration: 280});
  }
}

function drawCard() {
  const pool = cards.filter((card) => card !== activeCard);
  showCard(pool[Math.floor(Math.random() * pool.length)]);
}

document.querySelector('#draw').addEventListener('click', drawCard);
document.querySelector('#draw-again').addEventListener('click', drawCard);

const lotCard = document.querySelector('#lot-card');
const lotLine = document.querySelector('#lot-line');
const lotCount = document.querySelector('#lot-count');
const lotResult = document.querySelector('#lot-result');
const lotAction = document.querySelector('#lot-action');
let lotIndex = 0;
let lotRevealed = false;

function renderLot() {
  const card = cards[lotIndex];
  lotCount.textContent = `${String(lotIndex + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
  lotLine.textContent = `«${card.clue}»`;
  lotCard.src = lotRevealed ? cardSource(card, 260) : 'media/carte/vermiglio-520.webp';
  lotCard.alt = lotRevealed ? card.title : 'Carta coperta, dorso vermiglio';
  lotResult.textContent = lotRevealed
    ? `Con 2 fiches ti aggiudichi la carta: ${card.title}.`
    : 'Un altro giocatore offre 1 fiche.';
  if (lotRevealed) {
    lotAction.firstChild.nodeValue = lotIndex === cards.length - 1 ? 'Ricomincia ' : 'Prossima carta ';
  } else {
    lotAction.firstChild.nodeValue = 'Offri 2 fiches e gira ';
  }

  if (!motionPreference.matches && Element.prototype.animate) {
    lotCard.animate(
      [{opacity: .3, transform: 'rotate(-8deg) scale(.93)'}, {opacity: 1, transform: 'rotate(-5deg) scale(1)'}],
      {duration: 300},
    );
  }
}

lotAction.addEventListener('click', () => {
  if (lotRevealed) lotIndex = (lotIndex + 1) % cards.length;
  lotRevealed = !lotRevealed;
  renderLot();
});

const filmDialog = document.querySelector('#film-dialog');
const film = filmDialog.querySelector('video');
document.querySelector('#watch').addEventListener('click', () => filmDialog.showModal());
filmDialog.addEventListener('close', () => film.pause());

for (const dialog of [cardDialog, filmDialog]) {
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const outside = event.clientX < rect.left || event.clientX > rect.right
      || event.clientY < rect.top || event.clientY > rect.bottom;
    if (outside) dialog.close();
  });
}

function configurePurchase({prezzoCentesimi, disponibile} = {}) {
  if (disponibile === false) {
    document.querySelector('#purchase-link').hidden = true;
    document.querySelector('#order-now').hidden = true;
    document.querySelector('#purchase-status').hidden = false;
    document.querySelector('#order-stock').hidden = false;
    return;
  }
  if (Number.isSafeInteger(prezzoCentesimi) && prezzoCentesimi > 0) {
    const formattedPrice = new Intl.NumberFormat('it-IT', {style: 'currency', currency: 'EUR'}).format(prezzoCentesimi / 100);
    const price = document.querySelector('#purchase-price');
    const orderPrice = document.querySelector('#order-price');
    price.textContent = formattedPrice;
    orderPrice.firstElementChild.textContent = formattedPrice;
    price.hidden = false;
    orderPrice.hidden = false;
  }
}

configurePurchase(window.shop);
