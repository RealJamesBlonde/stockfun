// ===== STOCKFUN – aplikacja na telefon =====
// Dane pochodzą z Twojego Apps Script (projekt Stockfun). Klucz NIE jest w kodzie –
// aplikacja pyta o niego raz i zapamiętuje go na tym urządzeniu.
const ADRES = 'https://script.google.com/macros/s/AKfycbyiEcqc6mxdwqQnTkbEOZEwCuvWt_BVhMD29wzXwB2iE32rMTFiwo4fwNjHZ48MMGK-/exec';
const KK = 'stockfun-klucz', KOPIA = 'stockfun-kopia';

const $ = s => document.querySelector(s);
const widok = $('#widok');
let dane = null, zakladka = 'akcje', otwarty = null;

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

// ---------- dane ----------
async function wczytaj() {
  const k = localStorage.getItem(KK);
  if (!k) return ekranKlucza();
  try {
    const r = await fetch(`${ADRES}?k=${encodeURIComponent(k)}&t=${Date.now()}`);
    const d = await r.json();
    if (!d.ok) { if (d.blad === 'zly klucz') { localStorage.removeItem(KK); return ekranKlucza('Zły klucz – spróbuj jeszcze raz.'); } throw new Error(d.blad); }
    dane = d; localStorage.setItem(KOPIA, JSON.stringify(d));
  } catch (e) {
    dane = JSON.parse(localStorage.getItem(KOPIA) || 'null');
    if (!dane) { widok.innerHTML = '<p class="info">Brak połączenia z danymi.<br>Sprawdź internet i kliknij ↻.</p>'; return; }
  }
  rysuj();
}

function ekranKlucza(blad) {
  $('#zakladki').hidden = true;
  widok.innerHTML = `<div class="karta"><div class="nazwa">Witaj w Stockfun 🦖</div>
    <p class="pod">Wklej tajny klucz (zaczyna się od „sf_”). Podajesz go tylko raz na tym urządzeniu.</p>
    ${blad ? `<p class="pod" style="color:var(--czerwony)">${blad}</p>` : ''}
    <input id="klucz" placeholder="sf_…" autocomplete="off">
    <button class="przycisk" id="zapisz">Zapisz</button></div>`;
  $('#zapisz').onclick = () => { const v = $('#klucz').value.trim(); if (v) { localStorage.setItem(KK, v); $('#zakladki').hidden = false; widok.innerHTML = '<p class="info">Wczytuję…</p>'; wczytaj(); } };
}

// ---------- pomocnicze ----------
const num = v => v === '' || v == null ? null : Number(String(v).replace(',', '.'));
const kolor = p => p == null ? 'var(--linia)' : p >= 70 ? 'var(--zielony)' : p <= 30 ? 'var(--czerwony)' : 'var(--zolty)';
const klasa = o => o === 'mocna' ? 'mocna' : o === 'słaba' ? 'slaba' : 'neutralna';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function kolo(wartosc) {
  const p = num(wartosc);
  return `<div class="kolo" style="--p:${p ?? 0};--k:${kolor(p)}"><span>${p ?? '–'}</span></div>`;
}
function paski(o) {
  return `<div class="paski">${['momentum', 'value', 'jakosc', 'ryzyko'].map(t => {
    const p = num(o[t]); const nazwa = { momentum: 'Momentum', value: 'Wycena', jakosc: 'Jakość', ryzyko: 'Niskie ryzyko' }[t];
    return `<div class="pasek">${nazwa}<div class="tor"><i style="width:${p ?? 0}%;background:${kolor(p)}"></i></div><b>${p ?? '–'}</b></div>`;
  }).join('')}</div>`;
}
function wykres(h) {
  if (!h || h.length < 2) return '<p class="pod">Wykres pojawi się po kilku dniach – każdego dnia roboczego dochodzi nowy punkt.</p>';
  const W = 600, H = 120, xs = i => 10 + i * (W - 20) / (h.length - 1), ys = v => H - 10 - v / 100 * (H - 20);
  const linia = h.map((p, i) => `${xs(i)},${ys(p.wynik)}`).join(' ');
  return `<svg class="wykres" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <line x1="0" x2="${W}" y1="${ys(70)}" y2="${ys(70)}" stroke="#2bb67355" stroke-dasharray="6 6"/>
    <line x1="0" x2="${W}" y1="${ys(30)}" y2="${ys(30)}" stroke="#e5383b55" stroke-dasharray="6 6"/>
    <polyline points="${linia}" fill="none" stroke="#e5383b" stroke-width="4" stroke-linejoin="round"/></svg>
    <p class="pod">Wynik łączny dzień po dniu (${esc(h[0].data)} – ${esc(h[h.length - 1].data)}). Linie: 70 = mocna, 30 = słaba.</p>`;
}

// ---------- wydarzenia i kontekst ----------
const wyd = kod => (dane.wydarzenia || []).filter(w => w.kod === kod);
const flaga = kod => wyd(kod).some(w => Number(w.waga) >= 4 && (Date.now() - new Date(w.data.replace(' ', 'T'))) < 7 * 864e5);
const strzalka = k => k === '+' ? '<span style="color:var(--zielony)">▲</span>' : k === '-' ? '<span style="color:var(--czerwony)">▼</span>' : '<span style="color:var(--szary)">●</span>';
const kropki = w => '●'.repeat(Number(w) || 1) + '<span style="opacity:.25">' + '●'.repeat(5 - (Number(w) || 1)) + '</span>';
function ostatnie(kod) {
  const w = wyd(kod).find(x => Number(x.waga) >= 2) || wyd(kod)[0];
  return w ? `<div class="pod" style="margin-top:8px">${strzalka(w.kierunek)} ${esc(w.opis || w['tytuł'])}</div>` : '';
}
function kontekstLinia(kod) {
  const k = (dane.kontekst || {})[kod];
  return k && k.zdanie ? `<div class="pod" style="margin-top:6px">🌍 ${esc(k.zdanie)}</div>` : '';
}
function listaWydarzen(kod) {
  const l = wyd(kod);
  if (!l.length) return '<p class="pod">Brak komunikatów z ostatnich 90 dni (zbieranie trwa od dziś).</p>';
  return l.slice(0, 30).map(w => `<div style="padding:9px 0;border-bottom:1px solid var(--linia)">
    <div style="font-size:14px">${strzalka(w.kierunek)} <a href="${esc(w.link)}" target="_blank" rel="noopener" style="color:var(--tekst)">${esc(w['tytuł'])}</a></div>
    <div class="pod">${esc(w.data.slice(0, 10))} · ${esc(w['źródło'])} · ${esc(w.typ)} · waga <span style="color:var(--czerwony)">${kropki(w.waga)}</span></div>
    <div class="pod">${esc(w.opis)}</div></div>`).join('');
}

// ---------- Łowca okazji ----------
let lowcaNr = -1;
function lowca() {
  const l = dane.okazje || [];
  const ile = l[0] ? l[0]['ile spełniło'] : 0;
  const btn = `<button id="szukaj" class="wielki" aria-label="Pokaż okazję"><span>${lowcaNr < 0 ? 'Szukaj' : 'Dalej'}</span></button>`;
  if (!l.length) return `<div class="srodek">${btn}<p class="pod">Łowca jeszcze nie szukał albo dziś żadna spółka nie spełniła wszystkich warunków.<br>Szuka w dni robocze ok. 21:00.</p></div>`;
  if (lowcaNr < 0) return `<div class="srodek">${btn}
    <p class="pod">Dziś wszystkie warunki spełniło <b>${esc(ile)}</b> z ${dane.ileSpolek} spółek. Kliknij, a pokażę je po kolei – od największego potencjału.</p></div>
    <div class="karta"><div class="nazwa" style="font-size:15px">Warunki (wszystkie naraz)</div><div class="pod" style="line-height:1.7">
    • wynik łączny w górnej połowie rynku<br>• kurs rośnie (momentum ≥ 55, zwrot 12-1 mies. &gt; 0), ale bez „pionowego wystrzału” (maks. +200% w rok i +50% w 3 mies.)<br>• jakość ≥ 50 (rentowność)<br>
    • przychody r/r ≥ 5% lub zysk operacyjny r/r ≥ 10% (ostatnie 4 kwartały)<br>• dług finansowy netto / EBITDA &lt; 3<br>• średni obrót ≥ 1 mln zł dziennie<br>
    <b>Potencjał</b> = wycena 30% + wzrost 25% + momentum 25% + jakość 20%; −10 pkt, gdy zysk wygląda na jednorazowy.</div></div>`;
  const k = l[lowcaNr % l.length];
  const pasek = (n, v) => { const p = num(v); return `<div class="pasek">${n}<div class="tor"><i style="width:${p ?? 0}%;background:${kolor(p)}"></i></div><b>${p ?? '–'}</b></div>`; };
  const m = (n, v, j) => `<div>${n}<b>${v === '' || v == null ? 'bd.' : esc(v) + (j || '')}</b></div>`;
  const ryz = String(k.ryzyka || '').split('\n').filter(Boolean);
  return `<div class="srodek">${btn}<p class="pod">${lowcaNr % l.length + 1} z ${l.length} · dane z ${esc(k.data)}</p></div>
    <div class="karta"><div class="wiersz" style="cursor:default">${kolo(k['potencjał'])}
      <div><div class="nazwa">${esc(k.nazwa)}</div><div class="pod">${esc(k.kod)} · kurs ${esc(k.kurs)} zł · wynik łączny ${esc(k.wynik)}/100</div></div></div>
      <div class="paski">${pasek('Wycena', k.value)}${pasek('Wzrost', k.wzrost)}${pasek('Momentum', k.momentum)}${pasek('Jakość', k.jakosc)}</div>${String(k.uwagi || '').split('\n').filter(Boolean).map(u => `<div class="pod" style="color:var(--zolty);margin-top:8px">⚠️ ${esc(u)} (potencjał obniżony o 10 pkt)</div>`).join('')}</div>
    ${k.teza ? `<h2>Teza</h2><div class="karta"><div style="font-size:15px;line-height:1.5">${esc(k.teza)}</div></div>` : ''}
    ${ryz.length ? `<h2>Ryzyka</h2><div class="karta">${ryz.map(r => `<div class="pod" style="font-size:14px;margin:4px 0">⚠️ ${esc(r)}</div>`).join('')}</div>` : ''}
    <h2>Liczby</h2><div class="karta metryki">${m('Zwrot 3 mies.', k['zwrot 3m %'], '%')}${m('Zwrot 12 mies.', k['zwrot 12m %'], '%')}${m('Zwrot 12-1 mies.', k['mom 12-1 %'], '%')}${m('Przychody r/r', k['przychody r/r %'], '%')}${m('Zysk operacyjny r/r', k['EBIT r/r %'], '%')}${m('C/Z', k['C/Z'])}${m('EV/EBITDA', k['EV/EBITDA'])}${m('ROE', k.ROE, '%')}${m('Dług fin./EBITDA', k['dług fin./EBITDA'])}${m('Średni obrót', k['średni obrót mln zł'], ' mln zł')}</div>
    <p class="pod" style="text-align:center"><a href="https://www.biznesradar.pl/notowania/${esc(k.kod)}" target="_blank" rel="noopener" style="color:var(--czerwony)">Zobacz spółkę na BiznesRadar →</a></p>
    <p class="pod" style="text-align:center">To kandydat do własnej analizy, nie rekomendacja zakupu.</p>`;
}

// ---------- ekrany ----------
function rysuj() {
  $('#wstecz').hidden = !otwarty;
  $('#zakladki').hidden = !!otwarty;
  if (otwarty) return karta(otwarty);
  $('#tytul').textContent = 'Stockfun';
  const obs = dane.obserwowane || [];
  const akt = obs[0] ? obs[0]['aktualizacja'] : '';

  if (zakladka === 'akcje') {
    const akcje = obs.filter(o => o.typ === 'akcja').sort((a, b) => num(b['średnia 10 dni']) - num(a['średnia 10 dni']));
    widok.innerHTML = akcje.map(o => `<div class="karta"><div class="wiersz" data-kod="${esc(o.kod)}">
        ${kolo(o['średnia 10 dni'])}
        <div><div class="nazwa">${flaga(o.kod) ? '🚩 ' : ''}${esc(o.nazwa)}<span class="ocena ${klasa(o.ocena)}">${esc(o.ocena)}</span></div>
        <div class="pod">${esc(o.kod)} · kurs ${esc(o.kurs)} zł · miejsce na rynku: ${esc(o['miejsce na rynku'])}/100 · trend ${esc(o['trend (vs 20 sesji temu)'])}</div></div>
      </div>${paski(o)}${ostatnie(o.kod)}${kontekstLinia(o.kod)}</div>`).join('') +
      `<p class="pod" style="text-align:center">Wynik = średnia z 10 dni, względem ${dane.ileSpolek} spółek z WIG20, mWIG40 i sWIG80.<br>Aktualizacja: ${esc(akt)}</p>`;
  } else if (zakladka === 'etf') {
    const etf = obs.filter(o => o.typ === 'ETF');
    widok.innerHTML = etf.map(o => {
      const syg = o.ocena.startsWith('mocny') ? 'mocna' : o.ocena.startsWith('słaby') ? 'słaba' : 'neutralna';
      return `<div class="karta"><div class="nazwa">${esc(o.nazwa)}<span class="ocena ${klasa(syg)}">${esc(o.ocena)}</span></div>
        <div class="pod">${esc(o.kod)}</div>
        <div class="metryki" style="margin-top:10px">
          ${[o.momentum, o.value, o.jakosc].map(t => { const [a, b] = String(t).split(' | '); return `<div>${esc(a)}<b>${esc(b || '')}</b></div>`; }).join('')}
        </div>${kontekstLinia(o.kod)}</div>`;
    }).join('') + `<p class="pod" style="text-align:center">„vs WIG” = o ile punktów procentowych lepiej (+) lub gorzej (–) od WIG.<br>Aktualizacja: ${esc(akt)}</p>`;
  } else if (zakladka === 'lowca') {
    widok.innerHTML = lowca();
    const b = $('#szukaj'); if (b) b.onclick = () => { lowcaNr++; widok.innerHTML = lowca(); rysujLowcaPonownie(); };
  } else {
    widok.innerHTML = `<div class="karta"><table>${(dane.top || []).map((r, i) => `<tr><td class="n">${i + 1}</td>
      <td><b>${esc(r.kod)}</b> <span class="pod">${esc(r.nazwa)}</span></td><td>${esc(r.wynik)}</td></tr>`).join('')}</table></div>
      <p class="pod" style="text-align:center">20 najwyżej ocenianych spółek dziś (wynik 0–100).<br>To nie jest rekomendacja zakupu.</p>`;
  }
  widok.querySelectorAll('[data-kod]').forEach(el => el.onclick = () => { otwarty = el.dataset.kod; history.pushState({ k: otwarty }, ''); rysuj(); scrollTo(0, 0); });
}

function rysujLowcaPonownie() {
  const b = $('#szukaj'); if (b) b.onclick = () => { lowcaNr++; widok.innerHTML = lowca(); rysujLowcaPonownie(); b.blur(); };
}

function karta(kod) {
  const o = dane.obserwowane.find(x => x.kod === kod) || {};
  const s = (dane.szczegoly || []).find(x => x.kod === kod) || {};
  $('#tytul').textContent = o.nazwa || kod;
  const m = (n, v, opis) => `<div>${n}<b>${v === '' || v == null ? 'bd.' : esc(v)}</b>${opis ? `<span class="pod">${opis}</span>` : ''}</div>`;
  widok.innerHTML = `<div class="karta"><div class="wiersz">${kolo(o['średnia 10 dni'])}
      <div><div class="nazwa">${esc(o.nazwa)}<span class="ocena ${klasa(o.ocena)}">${esc(o.ocena)}</span></div>
      <div class="pod">Dziś: ${esc(o['wynik dziś'])} · średnia 10 dni: ${esc(o['średnia 10 dni'])} · miejsce na rynku: ${esc(o['miejsce na rynku'])}/100</div></div></div>
      ${paski(o)}</div>
    <h2>Historia wyniku</h2><div class="karta">${wykres(dane.historia && dane.historia[kod])}</div>
    <h2>Momentum</h2><div class="karta metryki">${m('Zwrot 12-1 mies.', s['mom 12-1 %'] && s['mom 12-1 %'] + '%')}${m('Zwrot 6-1 mies.', s['mom 6-1 %'] && s['mom 6-1 %'] + '%')}</div>
    <h2>Wycena</h2><div class="karta metryki">${m('Zysk / cena', s['E/P %'] && s['E/P %'] + '%')}${m('Wartość księgowa / cena', s['B/P'])}${m('EV / EBITDA', s['EV/EBITDA'])}${m('Kurs', s.kurs && s.kurs + ' zł')}</div>
    <h2>Jakość</h2><div class="karta metryki">${m('ROE', s.ROE && s.ROE + '%')}${m('ROA', s.ROA && s.ROA + '%')}${m('Marża operacyjna', s['marża op.'] && s['marża op.'] + '%')}</div>
    <h2>Ryzyko</h2><div class="karta metryki">${m('Dług fin. netto / EBITDA', s['dług fin./EBITDA'])}${m('Zmienność roczna', s['zmienność'] && s['zmienność'] + '%')}</div>
    ${s['brakujące dane'] ? `<p class="pod">Niepełne dane: ${esc(s['brakujące dane'])} (zmienność liczy się od 20 sesji historii).</p>` : ''}
    <h2>Kontekst: sektor i polityka</h2><div class="karta">${kontekstLinia(kod) || '<p class="pod">Pojawi się po pierwszym zbieraniu (dni robocze ok. 18:00).</p>'}</div>
    <h2>Komunikaty i newsy (90 dni)</h2><div class="karta">${listaWydarzen(kod)}</div>
    <p class="pod">▲ dobre dla spółki · ▼ złe · ● neutralne. Waga ●●●●● = może istotnie zmienić wycenę. 🚩 = ważne wydarzenie z ostatnich 7 dni.</p>`;
}

// ---------- nawigacja ----------
document.querySelectorAll('#zakladki button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#zakladki button').forEach(x => x.classList.toggle('aktywna', x === b));
  zakladka = b.dataset.z; rysuj();
});
$('#wstecz').onclick = () => history.back();
addEventListener('popstate', () => { otwarty = null; if (dane) rysuj(); });
$('#odswiez').onclick = () => { widok.innerHTML = '<p class="info">Odświeżam…</p>'; wczytaj(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && dane) wczytaj(); });

wczytaj();
