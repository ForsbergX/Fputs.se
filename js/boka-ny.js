/* Ny bokning (boka-ny.html), byggd från noll 2026-11-18.
 * Priserna är exakt samma som i js/boka.js (TIDER.md) och bokningen skickas till samma
 * /.netlify/functions/send-email med samma fält som gamla bokningen.
 */
(function () {
  // ---- Priser (samma som js/boka.js) ----
  var MIN_PRIS = 750, TIMPRIS_15 = 699, INGAR_FONSTER = 14, HOGA_MIN = 10, KARM_ANDEL = 0.15, FRAMKORNING = 30;
  var BALKONG = {
    helt: { namn: 'Helt inglasad', text: 'Golv till tak', kr: 40, bild: 'balkong-golv-tak.webp' },
    racke: { namn: 'Endast glasräcke', text: 'Räcke till tak', kr: 20, bild: 'balkong-racke.webp' },
    altan: { namn: 'Altanräcke i glas', text: 'Altanräcke', kr: 30, bild: 'altan-racke.webp' } // 30 kr/glas: Tommy 2026-11-19
  };
  // 4 rutor = 8 min (TIDER.md), +4/3 min per ruta; 6 och 8 rutor godkända av Tommy 2026-11-19
  var SPROJS_MIN = { 2: 16 / 3, 3: 20 / 3, 4: 8, 6: 32 / 3, 8: 40 / 3 };
  var SPROJS_BILD = { 2: "sprojs-2.webp", 3: "sprojs-3.webp", 4: "sprojs-4.webp", 6: "sprojs-6.webp", 8: "sprojs-8.webp" };
  // Panorama: tre storlekar (4 och 8 min från gamla priskalkylatorn, 12 min för större enligt Tommy)
  // Uterum: pris per glas efter RUT (Tommy 2026-11-19). x/y = siffrans plats på bilden i %.
  var UTERUM = [
    { k: 'tak', namn: 'Takglas', kr: 80, x: 52, y: 22 },
    { k: 'golv', namn: 'Golv till tak', kr: 40, x: 55, y: 60 },
    { k: 'tri', namn: 'Små fönster och trianglar', kr: 20, x: 11, y: 24 }
  ];
  // Växthus: samma som uterum men +10 kr per glas, tuffare jobb (Tommy 2026-11-19)
  var VAXTHUS = [
    { k: 'tak', namn: 'Takglas', kr: 90, x: 42, y: 24 },
    { k: 'golv', namn: 'Golv till tak', kr: 50, x: 38, y: 62 },
    { k: 'tri', namn: 'Små fönster och trianglar', kr: 30, x: 79, y: 20 }
  ];
  // Takfönster och balkongdörr: fast pris per st efter RUT, 2 eller 4 sidor (Tommy 2026-11-27)
  var FASTPRIS = { T: { s2: 60, s4: 80 }, D: { s2: 40, s4: 60 } };
  var PANORAMA = { liten: { text: 'ca 1 × 2 m', min: 4 }, mellan: { text: 'ca 2 × 2,5 m', min: 8 }, stor: { text: 'Större än 2 × 2,5 m', min: 12 } }; // 12 min: Tommy 2026-11-19
  var FOTO = { L1: "fonster-1-luft.jpg", L2: "fonster-2-luft.jpg", P: "panorama-helt.webp", O: "fonster-overliggande.webp", B: "altan-racke.webp", U: "fonster-underliggande.webp", S: "sprojs-4.webp" }; // riktiga bilder i korten (ikoner tills bild finns)
  var ALLA_TYPER = [
    { id: 'L1', namn: '1-luft utan spröjs', min: [2, 4] }, // tider från TIDER.md (Tommy 2026-11-19: bild på 1-luft)
    { id: 'L2', namn: '2-luft utan spröjs', min: [4, 8] },
    { id: 'P', namn: 'Panoramafönster', visa: 'Panorama­fönster', min: [8, 8], tvaSidor: true, storlekar: true }, // 8 min per glas (TIDER.md), alltid 2 sidor, räknas styckvis (Tommy 2026-11-19)
    { id: 'S', namn: 'Med spröjs', sprojs: true },
    { id: 'O', namn: 'Överliggande fönster', visa: 'Över­liggande fönster', min: [4.5, 10] },
    { id: 'U', namn: 'Underliggande fönster', visa: 'Under­liggande fönster', min: [3, 10] }, // tider från TIDER.md (Tommy 2026-11-19: bild)
    { id: 'T', namn: 'Takfönster', fast: true },
    { id: 'D', namn: 'Balkongdörr', fast: true },
    { id: 'B', namn: 'Altanräcke eller balkong', balkong: true }
    // Uterum och växthus borttagna (Tommy 2026-12-18)
  ];
  // Fönsterräknaren borttagen 2026-12-18: villa väljer storlek S/M/L, bara de här tre korten är kvar
  var TYPER = ALLA_TYPER.filter(function (t) { return t.id === 'B' || t.id === 'UT' || t.id === 'VH'; });
  var STORLEK = {
    S: { namn: 'Liten villa', text: 'Upp till 12 fönster', lo: 750, hi: 750 }, // fast 750 kr (Tommy 2026-12-18)
    M: { namn: 'Mellanvilla', text: '13–21 fönster', lo: 750, hi: 1100 },
    L: { namn: 'Stor villa', text: '22 fönster eller fler', lo: 1100, hi: 2400, plus: true }
  };
  var villa = { storlek: '', sprojs: '' };
  var val = {};
  // Spröjs, panorama och altan/balkong: eget antal per sort, kunden trycker + direkt på sin sort (Tommy 2026-11-26)
  var VAR = {
    S: Object.keys(SPROJS_MIN).map(function (n) { return { k: 'r' + n, text: n + ' rutor', bild: SPROJS_BILD[n] }; }),
    P: Object.keys(PANORAMA).map(function (k) { return { k: 'p' + k, text: PANORAMA[k].text, bild: FOTO.P }; }),
    B: Object.keys(BALKONG).map(function (k) { return { k: k, text: BALKONG[k].text, bild: BALKONG[k].bild }; })
  };
  // Vanliga fönster: plus direkt på "2 sidor" eller "4 sidor" (Tommy 2026-11-26)
  var SIDVAL = [{ k: 's2', text: '2 sidor', under: 'enkelsidiga' }, { k: 's4', text: '4 sidor', under: 'dubbelsidiga' }];
  ['L1', 'L2', 'O', 'U', 'T', 'D'].forEach(function (id) { VAR[id] = SIDVAL; });
  TYPER.forEach(function (t) {
    var v = { antal: 0, sidor: 2, rutor: 4, balkong: 'helt', storlek: 'mellan', tak: 0, golv: 0, tri: 0 };
    Object.keys(VAR).forEach(function (id) { VAR[id].forEach(function (x) { v[x.k] = 0; }); });
    val[t.id] = v;
  });
  function vSum(id, v) { v = v || val[id]; return VAR[id].reduce(function (s, x) { return s + v[x.k]; }, 0); }
  function bSum(v) { return vSum('B', v); }
  var st = { special: '', utat: false, hoga: false, fasta: false, karm: false };
  // Lägenhet (samma priser som kontaktsidan: storlek + 40/20 kr per balkongruta + 30 kr inställelseavgift)
  var typ = 'villa';
  var lgh = { apt: '', pris: 0, golv: 0, tak: 0 };
  function prisNu() {
    if (typ === 'sol') return { sol: true, antal: 0, balkong: 0, putsning: 0, karm: 0, avgift: 0, total: 0 };
    if (typ !== 'lgh') return rakna();
    var puts = lgh.apt ? lgh.pris + lgh.golv * 40 + lgh.tak * 20 : 0;
    return { lgh: true, antal: 0, balkong: lgh.golv + lgh.tak, putsning: puts, karm: 0, avgift: puts ? 30 : 0, total: puts ? puts + 30 : 0 };
  }
  function lista() {
    if (typ === 'sol') return ['typ', 'extra', 'tid', 'uppgifter', 'oversikt', 'tack'];
    return typ === 'lgh' ? ['typ', 'lagenhet', 'extra', 'tid', 'uppgifter', 'oversikt', 'tack']
      : villa.sprojs === 'Ja' ? ['typ', 'fonster', 'bilder', 'tack']
      : ['typ', 'fonster', 'extra', 'tid', 'uppgifter', 'oversikt', 'tack'];
  }

  var form = document.getElementById('nf');
  function f(n) { return form.querySelector('[name="' + n + '"]'); }
  function kr(n) { return n.toLocaleString('sv-SE') + ' kr'; }
  function tidsPris(minuter) {
    if (minuter <= 0) return 0;
    var m = Math.max(90, Math.ceil(Math.round(minuter) / 5) * 5);
    return Math.ceil(TIMPRIS_15 * m / 90 / 10) * 10 - 1;
  }
  function minPerFonster(t, v, utat) {
    var fyra = !t.tvaSidor && (utat || v.sidor === 4);
    if (t.sprojs) return SPROJS_MIN[v.rutor] * (fyra ? 2 : 1);
    if (t.storlekar) return PANORAMA[v.storlek].min;
    return t.min[fyra ? 1 : 0];
  }
  function rakna() {
    var b = val.B;
    b.antal = bSum(b);
    var utGlas = 0, extra = Object.keys(BALKONG).reduce(function (s, k) { return s + b[k] * BALKONG[k].kr; }, 0);
    TYPER.forEach(function (t) { if (!t.uterum) return; var u = val[t.id]; t.rum.forEach(function (r) { utGlas += u[r.k]; extra += u[r.k] * r.kr; }); });
    var sz = STORLEK[villa.storlek];
    var lo = sz ? sz.lo + extra : 0, hi = sz ? sz.hi + extra : 0;
    var avgift = sz ? FRAMKORNING : 0;
    return { villa: true, antal: 0, balkong: b.antal + utGlas, fast: 0, extra: extra, lo: lo, hi: hi, plus: sz && sz.plus, putsning: lo, karm: 0, avgift: avgift, total: lo };
  }
  function kr(lo, hi, plus) { return lo === hi ? lo.toLocaleString('sv-SE') + ' kr' : lo.toLocaleString('sv-SE') + '–' + hi.toLocaleString('sv-SE') + (plus ? '+' : '') + ' kr'; }
  function spann(p) { return kr(p.lo, p.hi, p.plus); }
  function harValt() { return !!villa.storlek; }
  function beskrivning(p) {
    var sz = STORLEK[villa.storlek];
    var delar = ['En gång'];
    if (sz) delar.push('Storlek: ' + sz.namn + ' (' + sz.text.toLowerCase() + ')');
    if (villa.sprojs) delar.push('Spröjs: ' + villa.sprojs.toLowerCase());
    TYPER.forEach(function (t) {
      var v = val[t.id];
      if (t.uterum) { if (v.tak + v.golv + v.tri) delar.push(t.namn + ': ' + t.rum.filter(function (r) { return v[r.k]; }).map(function (r) { return r.namn.toLowerCase() + ' ' + v[r.k] + ' st'; }).join(', ')); return; }
      if (!v.antal) return;
      if (t.balkong) delar.push('Altan/balkong: ' + Object.keys(BALKONG).filter(function (k) { return v[k]; }).map(function (k) { return BALKONG[k].namn.toLowerCase() + ' ' + v[k] + ' rutor'; }).join(', '));
      else if (VAR[t.id]) delar.push(t.namn + ': ' + VAR[t.id].filter(function (x) { return v[x.k]; }).map(function (x) { return x.text + ' ' + v[x.k] + ' st'; }).join(', ') + (t.sprojs ? ', ' + v.sidor + ' sidor' : ''));
      else delar.push(t.namn + ', ' + v.sidor + ' sidor: ' + v.antal + ' st');
    });
    if (st.special === 'Ja') {
      var s = [];
      if (st.utat) s.push('öppnas utåt');
      if (st.hoga) s.push('svåra att nå');
      if (st.fasta) s.push('går inte att öppna');
      delar.push('Specialfönster: ' + (s.join(', ') || 'ja'));
    } else if (st.special) delar.push('Specialfönster: nej');
    if (p.karm) delar.push('Karmtvätt: ja (+' + kr(p.karm) + ')');
    if (p.avgift) delar.push('Inställelseavgift: ' + kr(p.avgift) + ' (ej RUT-berättigad)');
    return delar.join(' · ');
  }

  // ---- Fönstertyperna ----
  var IKON = {"L2":"<rect x=\"8\" y=\"5\" width=\"32\" height=\"38\" rx=\"2\"/><path d=\"M24 5v38\"/>","S":"<rect x=\"8\" y=\"5\" width=\"32\" height=\"38\" rx=\"2\"/><path d=\"M24 5v38M8 18h32M8 30h32\"/>","O":"<rect x=\"8\" y=\"5\" width=\"32\" height=\"18\" rx=\"2\"/><path d=\"M8 23l5 18h22l5-18\"/>","T":"<path d=\"M4 40L24 8l20 32\"/><rect x=\"17\" y=\"20\" width=\"14\" height=\"12\" rx=\"1\"/>","D":"<rect x=\"13\" y=\"4\" width=\"22\" height=\"40\" rx=\"2\"/><rect x=\"17\" y=\"8\" width=\"14\" height=\"22\" rx=\"1\"/><path d=\"M30 36h2\"/>","B":"<rect x=\"10\" y=\"4\" width=\"28\" height=\"16\" rx=\"2\"/><path d=\"M4 24h40M8 24v18M18 24v18M28 24v18M38 24v18M4 42h40\"/>"};
  var typerEl = document.getElementById('nfTyper');
  function chip(grupp, varde, text, vald) {
    return '<button type="button" class="nf-chip' + (vald ? ' vald' : '') + '" data-grupp="' + grupp + '" data-varde="' + varde + '">' + text + '</button>';
  }
  function rutval(n, vald) {
    var bild = SPROJS_BILD[n] ? '<img src="images/kalk/' + SPROJS_BILD[n] + '" alt="" width="300" height="200" />' : '<span class="nf-rutval-tom">' + n + '</span>';
    return '<button type="button" class="nf-rutval' + (vald ? ' vald' : '') + '" data-grupp="rutor" data-varde="' + n + '" aria-pressed="' + vald + '">' + bild + '<span>' + n + ' rutor</span></button>';
  }
  function ritaUterum(t, v) {
    var n = v.tak + v.golv + v.tri;
    if (!v.oppen && !n) return '<div class="nf-typ nf-uterum-stangd" data-typ="' + t.id + '"><button type="button" class="nf-typ-topp nf-ut-oppna" data-utoppna="1" aria-expanded="false"><span class="nf-kortbild foto nf-ut-tumme" aria-hidden="true"><img src="images/kalk/' + t.bild + '" alt="" width="144" height="144" /></span><span class="nf-typ-namn">' + t.namn + '<small>Tryck för att räkna glasen</small></span><span class="nf-ut-pil" aria-hidden="true"></span></button></div>';
    return '<div class="nf-typ nf-uterum' + (n ? ' aktiv' : '') + '" data-typ="' + t.id + '"><div class="nf-ut-bild"><img src="images/kalk/' + t.bild + '" alt="' + t.alt + '" width="' + t.w + '" height="' + t.h + '" />' +
      t.rum.map(function (r, i) { return '<span class="nf-ut-pin" style="left:' + r.x + '%;top:' + r.y + '%" aria-hidden="true">' + (i + 1) + '</span>'; }).join('') +
      '</div><button type="button" class="nf-ut-namn-knapp" data-utoppna="0" aria-expanded="true"><span class="nf-typ-namn nf-ut-namn">' + t.namn + '<small>Räkna glasen – siffrorna visar var de sitter</small></span>' + (n ? '' : '<span class="nf-ut-pil upp" aria-hidden="true"></span>') + '</button>' +
      t.rum.map(function (r, i) { var a = v[r.k];
        return '<div class="nf-ut-rad"><span class="nf-ut-nr">' + (i + 1) + '</span><span class="nf-ut-text">' + r.namn + '</span>' +
          '<div class="nf-raknare"><button type="button" data-utsteg="-1" data-ut="' + r.k + '" aria-label="Minska ' + r.namn + '"' + (a ? '' : ' disabled') + '>−</button><output>' + a + '</output><button type="button" data-utsteg="1" data-ut="' + r.k + '" aria-label="Öka ' + r.namn + '">+</button></div></div>'; }).join('') + '</div>';
  }
  // Kort med sorter (spröjs, panorama, altan/balkong): plus och minus direkt på varje sort
  function ritaVarianter(t, v) {
    var n = vSum(t.id, v);
    var sidval = VAR[t.id] === SIDVAL;
    var stangdText = t.sprojs ? 'Tryck för att välja antal rutor' : t.storlekar ? 'Tryck för att välja storlek' : sidval ? 'Tryck för att välja 2 eller 4 sidor' : 'Tryck för att välja sort';
    var topp = function (oppna, text, pil) {
      return '<button type="button" class="nf-typ-topp nf-ut-oppna" data-utoppna="' + oppna + '" aria-expanded="' + (oppna === '0') + '">' + (FOTO[t.id] ? '<span class="nf-kortbild foto nf-ut-tumme" aria-hidden="true"><img src="images/kalk/' + FOTO[t.id] + '" alt="" width="144" height="144" /></span>' : '<span class="nf-kortbild nf-ut-tumme" aria-hidden="true"><svg viewBox="0 0 48 48">' + IKON[t.id] + '</svg></span>') + '<span class="nf-typ-namn">' + (t.visa || t.namn) + '<small>' + text + '</small></span>' + (pil ? '<span class="nf-ut-pil' + (oppna === '0' ? ' upp' : '') + '" aria-hidden="true"></span>' : '') + '</button>';
    };
    if (!v.oppen && !n) return '<div class="nf-typ nf-uterum-stangd" data-typ="' + t.id + '">' + topp('1', stangdText, true) + '</div>';
    var extra = '';
    if (t.sprojs) extra = '<p class="nf-notis">Spröjsade fönster räknar vi gärna på innan du får ett fast pris.</p>' +
      '<p class="nf-chips-rubrik">Hur många sidor ska putsas?</p><div class="nf-chips">' + chip('sidor', '2', '2 sidor (enkelsidiga)', v.sidor === 2) + chip('sidor', '4', '4 sidor (dubbelsidiga)', v.sidor === 4) + '</div>' +
      '<p class="nf-chips-rubrik">Hur många rutor per båge?</p>';
    if (t.storlekar) extra = '<p class="nf-chips-rubrik">Ungefär hur stora är glasen?</p>';
    if (sidval) extra = '<p class="nf-chips-rubrik">Hur många sidor ska putsas?</p>';
    return '<div class="nf-typ nf-balkong' + (n ? ' aktiv' : '') + '" data-typ="' + t.id + '">' + topp('0', 'Tryck + på det du har', !n) + extra +
      '<div class="nf-rutval-lista nf-balkval' + (t.storlekar ? ' nf-panoval' : '') + '">' + VAR[t.id].map(function (x) {
        var a = v[x.k];
        return '<div class="nf-rutval nf-bsort' + (x.bild ? '' : ' nf-bsort-text') + (a ? ' vald' : '') + '">' + (x.bild ? '<img src="images/kalk/' + x.bild + '" alt="" width="300" height="200" />' : '') + '<span>' + x.text + (x.under ? '<small>' + x.under + '</small>' : '') + '</span>' +
          '<div class="nf-raknare"><button type="button" data-bsteg="-1" data-bk="' + x.k + '" aria-label="Minska ' + x.text + '"' + (a ? '' : ' disabled') + '>−</button><output>' + a + '</output><button type="button" data-bsteg="1" data-bk="' + x.k + '" aria-label="Öka ' + x.text + '">+</button></div></div>';
      }).join('') + '</div></div>';
  }
  function ritaTyper() {
    typerEl.innerHTML = TYPER.map(function (t) {
      var v = val[t.id], html = '';
      if (t.uterum) return ritaUterum(t, v);
      if (VAR[t.id]) return ritaVarianter(t, v);
      if (v.antal) {
        {
          if (t.sprojs) html += '<p class="nf-notis">Spröjsade fönster räknar vi gärna på innan du får ett fast pris.</p>';
          if (t.storlekar) html += '<img class="nf-stor-bild" src="images/kalk/' + FOTO[t.id] + '" alt="" width="600" height="370" />' +
            '<p class="nf-chips-rubrik">Ungefär hur stora är glasen?</p><div class="nf-chips">' +
            Object.keys(PANORAMA).map(function (k) { return chip('storlek', k, PANORAMA[k].text, v.storlek === k); }).join('') + '</div>';
          if (!t.tvaSidor) html += '<p class="nf-chips-rubrik">Hur många sidor ska putsas?</p><div class="nf-chips">' +
            chip('sidor', '2', '2 sidor (enkelsidiga)', v.sidor === 2) + chip('sidor', '4', '4 sidor (dubbelsidiga)', v.sidor === 4) + '</div>';
          if (t.sprojs) html += '<p class="nf-chips-rubrik">Hur många rutor per båge?</p><div class="nf-rutval-lista">' +
            [2, 3, 4, 6, 8].map(function (n) { return rutval(n, v.rutor === n); }).join('') + '</div>';
        }
      }
      return '<div class="nf-typ' + (v.antal ? ' aktiv' : '') + '" data-typ="' + t.id + '"><div class="nf-typ-topp">' + (FOTO[t.id] ? '<span class="nf-kortbild foto" aria-hidden="true"><img src="images/kalk/' + FOTO[t.id] + '" alt="" width="300" height="200" /></span>' : '<span class="nf-kortbild" aria-hidden="true"><svg viewBox="0 0 48 48">' + IKON[t.id] + '</svg></span>') + '<span class="nf-typ-namn">' + (t.visa || t.namn) + '</span>' +
        '<div class="nf-raknare"><button type="button" data-steg="-1" aria-label="Minska ' + t.namn + '"' + (v.antal ? '' : ' disabled') + '>−</button>' +
        '<output>' + v.antal + '</output><button type="button" data-steg="1" aria-label="Öka ' + t.namn + '">+</button></div></div>' + html + '</div>';
    }).join('');
  }
  typerEl.addEventListener('click', function (e) {
    var rad = e.target.closest('[data-typ]');
    if (!rad) return;
    var v = val[rad.getAttribute('data-typ')];
    var op = e.target.closest('[data-utoppna]');
    var tid = rad.getAttribute('data-typ');
    if (op) { var n0 = VAR[tid] ? vSum(tid, v) : v.tak + v.golv + v.tri; if (op.getAttribute('data-utoppna') === '1') v.oppen = true; else if (!n0) v.oppen = false; ritaTyper(); return; }
    var bs = e.target.closest('[data-bsteg]');
    if (bs) { var bk = bs.getAttribute('data-bk'); v[bk] = Math.max(0, Math.min(99, v[bk] + Number(bs.getAttribute('data-bsteg')))); v.antal = vSum(tid, v); ritaTyper(); uppdatera(); if (harValt()) document.getElementById('nfFelFonster').hidden = true; return; }
    var us = e.target.closest('[data-utsteg]');
    if (us) { var k = us.getAttribute('data-ut'); v[k] = Math.max(0, Math.min(99, v[k] + Number(us.getAttribute('data-utsteg')))); ritaTyper(); uppdatera(); if (harValt()) document.getElementById('nfFelFonster').hidden = true; return; }
    var steg = e.target.closest('[data-steg]');
    var c = e.target.closest('[data-grupp]');
    if (steg) v.antal = Math.max(0, Math.min(99, v.antal + Number(steg.getAttribute('data-steg'))));
    else if (c) {
      var g = c.getAttribute('data-grupp'), x = c.getAttribute('data-varde');
      if (g === 'balkong' || g === 'storlek') v[g] = x; else v[g] = Number(x);
    } else return;
    ritaTyper(); uppdatera();
    if (harValt()) document.getElementById('nfFelFonster').hidden = true;
  });

  // ---- Storlek och spröjs (villa) ----
  document.querySelectorAll('[data-villa-storlek]').forEach(function (k) {
    k.addEventListener('click', function () {
      villa.storlek = k.getAttribute('data-villa-storlek');
      document.querySelectorAll('[data-villa-storlek]').forEach(function (x) { x.classList.toggle('vald', x === k); });
      document.getElementById('nfFelFonster').hidden = true;
      uppdatera();
    });
  });
  document.querySelectorAll('[data-sprojs]').forEach(function (k) {
    k.addEventListener('click', function () {
      villa.sprojs = k.getAttribute('data-sprojs');
      document.querySelectorAll('[data-sprojs]').forEach(function (x) { x.classList.toggle('vald', x === k); });
      document.getElementById('nfFelSprojs').hidden = true;
      uppdatera();
    });
  });

  // ---- Specialfönster och tillval (borttagna från sidan 2026-12-18) ----
  document.querySelectorAll('[data-special]').forEach(function (k) {
    k.addEventListener('click', function () {
      st.special = k.getAttribute('data-special');
      document.querySelectorAll('[data-special]').forEach(function (x) { x.classList.toggle('vald', x === k); });
      document.getElementById('nfSpecialLista').hidden = st.special !== 'Ja';
      document.getElementById('nfFelSpecial').hidden = true;
      uppdatera();
    });
  });
  document.querySelectorAll('[data-check]').forEach(function (k) {
    k.addEventListener('click', function () {
      var n = k.getAttribute('data-check');
      st[n] = !st[n];
      k.classList.toggle('vald', st[n]);
      k.setAttribute('aria-pressed', st[n] ? 'true' : 'false');
      document.getElementById('nfFelSpecial').hidden = true;
      uppdatera();
    });
  });

  // ---- Pris i bottenraden ----
  var prisEl = document.getElementById('nfPris');
  var prisEtikett = document.querySelector('#nfDetaljKnapp small').firstChild;
  // ---- Visa detaljer i nedre raden (Tommy 2026-11-19) ----
  var detaljOppen = false;
  var storSkarm = window.matchMedia('(min-width: 1000px)'); // dator: sammanställningen syns alltid till höger
  function drad(t, v, cls) { return '<div class="nf-d-rad' + (cls ? ' ' + cls : '') + '"><span>' + t + '</span><b>' + v + '</b></div>'; }
  function ritaDetaljer(p) {
    var el = document.getElementById('nfDetaljer'), html = '<p class="nf-d-rubrik">' + (storSkarm.matches ? 'Sammanställning' : 'Det här har du valt') + '</p>';
    if (!p.total) { el.innerHTML = html + '<p class="nf-d-liten">Välj det du vill ha putsat, så räknas priset ut direkt.</p>'; return; }
    if (typ === 'lgh') {
      if (lgh.apt) html += drad('Lägenhet ' + lgh.apt, kr(lgh.pris));
      if (lgh.golv) html += drad('Balkong golv till tak, ' + lgh.golv + ' glas', kr(lgh.golv * 40));
      if (lgh.tak) html += drad('Balkong räcke till tak, ' + lgh.tak + ' glas', kr(lgh.tak * 20));
    } else {
      var sz = STORLEK[villa.storlek];
      if (sz) html += drad(sz.namn + ' (' + sz.text.toLowerCase() + ')', kr(sz.lo, sz.hi, sz.plus));
      TYPER.forEach(function (t) {
        var v = val[t.id];
        if (t.uterum) { t.rum.forEach(function (r) { if (v[r.k]) html += drad(t.namn + ': ' + r.namn.toLowerCase() + ', ' + v[r.k] + ' glas', kr(v[r.k] * r.kr)); }); return; }
        if (!v.antal) return;
        if (t.balkong) { Object.keys(BALKONG).forEach(function (k) { if (v[k]) html += drad(BALKONG[k].text + ', ' + v[k] + ' glas', kr(v[k] * BALKONG[k].kr)); }); return; }
        if (t.fast) { VAR[t.id].forEach(function (x) { if (v[x.k]) html += drad(t.namn + ', ' + x.text + ', ' + v[x.k] + ' st', kr(v[x.k] * FASTPRIS[t.id][x.k])); }); return; }
        if (VAR[t.id]) { VAR[t.id].forEach(function (x) { if (v[x.k]) html += drad(t.namn + (t.sprojs ? ' (' + x.text + '), ' + v.sidor + ' sidor' : x.under ? ', ' + x.text : ' (' + x.text + ')'), v[x.k] + ' st'); }); return; }
        html += drad(t.namn + (t.tvaSidor ? '' : ', ' + v.sidor + ' sidor'), v.antal + ' st');
      });
    }
    if (p.villa) {
      html += '<hr />' + drad('Inställelseavgift (ej RUT)', kr(p.avgift));
      html += drad('Uppskattat efter RUT', spann(p), 'nf-d-total');
      html += '<p class="nf-d-liten">Du får alltid ett fast pris innan vi börjar.</p>';
      el.innerHTML = html; return;
    }
    html += '<hr />' + drad('Fönsterputs (före RUT)', kr(p.putsning * 2));
    if (p.karm) html += drad('Karmtvätt (före RUT)', kr(p.karm * 2));
    html += drad('RUT-avdrag 50 %', '−' + kr(p.putsning + p.karm));
    if (p.avgift) html += drad('Inställelseavgift (ej RUT)', kr(p.avgift));
    html += drad('Totalt efter RUT', kr(p.total), 'nf-d-total');
    if (typ !== 'lgh' && p.putsning === MIN_PRIS) html += '<p class="nf-d-liten">Lägsta pris för villa är ' + kr(MIN_PRIS) + ' efter RUT.</p>';
    el.innerHTML = html;
  }
  function visaDetaljer(oppen) {
    var p = prisNu();
    detaljOppen = oppen && !p.sol && p.total > 0;
    var syns = detaljOppen || (storSkarm.matches && !p.sol);
    if (syns) ritaDetaljer(p);
    document.getElementById('nfDetaljer').hidden = !syns;
    document.getElementById('nfBotten').classList.toggle('oppen', detaljOppen);
    document.getElementById('nfDetaljKnapp').setAttribute('aria-expanded', detaljOppen ? 'true' : 'false');
    document.getElementById('nfDetaljText').textContent = detaljOppen ? 'Dölj detaljer' : 'Visa detaljer';
  }
  document.getElementById('nfDetaljKnapp').addEventListener('click', function () { if (!storSkarm.matches) visaDetaljer(!detaljOppen); });
  if (storSkarm.addEventListener) storSkarm.addEventListener('change', function () { visaDetaljer(false); });

  function uppdatera() {
    var p = prisNu();
    document.getElementById('nfBotten').classList.toggle('har-pris', !p.sol && p.total > 0);
    visaDetaljer(detaljOppen);
    prisEl.textContent = p.sol ? 'Fast pris innan vi kommer' : p.villa && p.total ? spann(p) : p.total ? kr(p.total) : 'Välj för att se pris';
    prisEtikett.nodeValue = p.villa ? 'Uppskattat pris efter RUT ' : 'Totalt efter RUT ';
    prisEl.classList.toggle('tom', !p.total);
    return p;
  }

  // Postnummer fyller i orten
  f('postnummer').addEventListener('change', function () {
    var o = window.fpOmrade(f('postnummer').value);
    if (o.giltigt) f('postnummer').value = o.postnr;
    if (o.ort && !f('ort').value.trim()) f('ort').value = o.ort;
  });

  // ---- Översikten ----
  function rad(a, b, klass) { return '<div class="nf-o-rad' + (klass ? ' ' + klass : '') + '"><span>' + a + '</span><b>' + b + '</b></div>'; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ritaOversikt() {
    var p = prisNu();
    var tid = f('onskad_tid').value;
    if (p.sol) {
      document.getElementById('nfOversikt').innerHTML = rad('Tjänst', 'Solcellstvätt') + rad('Om jobbet', esc(f('meddelande').value.trim())) +
        rad('Önskade tider', esc(tid.trim()) || '–') +
        rad('Adress', f('gata').value.trim() + ', ' + f('postnummer').value.trim() + ' ' + f('ort').value.trim()) +
        rad('Pris', 'Fast pris innan vi kommer', 'nf-o-total');
      return;
    }
    if (p.villa) {
      var sz = STORLEK[villa.storlek];
      document.getElementById('nfOversikt').innerHTML = rad('Hus', sz.namn + ' (' + sz.text.toLowerCase() + ')') +
        (p.extra ? rad('Altan', kr(p.extra)) : '') +
        rad('Inställelseavgift (ej RUT)', kr(p.avgift)) +
        rad('Önskade tider', esc(tid.trim()) || '–') +
        rad('Adress', f('gata').value.trim() + ', ' + f('postnummer').value.trim() + ' ' + f('ort').value.trim()) +
        rad('Uppskattat efter RUT', spann(p), 'nf-o-total');
      return;
    }
    var html = rad('Fönsterputs (utan RUT-avdrag)', kr(p.putsning * 2));
    if (p.karm) html += rad('Karmtvätt (utan RUT-avdrag)', kr(p.karm * 2));
    html += rad('RUT-avdrag 50 %', '−' + kr(p.putsning + p.karm));
    html += rad('Inställelseavgift (ej RUT)', kr(p.avgift));
    html += rad('Önskade tider', esc(tid.trim()) || '–');
    html += rad('Adress', f('gata').value.trim() + ', ' + f('postnummer').value.trim() + ' ' + f('ort').value.trim());
    html += rad('Totalt efter RUT', kr(p.total), 'nf-o-total');
    document.getElementById('nfOversikt').innerHTML = html;
  }

  // ---- Skärmarna ----
  var nu = 'typ';
  function visa(id) {
    if (id === 'sol') { location.replace('/kontakta-mig?typ=Solcellstv%C3%A4tt#formular'); return; }
    if (id === 'sol') { typ = 'sol'; id = 'extra'; }
    if (id === 'lagenhet') typ = 'lgh'; else if (id === 'fonster') typ = 'villa';
    var exH = document.querySelector('[data-skarm="extra"] h1'), exP = document.querySelector('[data-skarm="extra"] .nf-under');
    exH.textContent = typ === 'sol' ? 'Berätta om panelerna' : 'Något mer?';
    exP.textContent = typ === 'sol' ? 'Ungefär hur många paneler, och var sitter de? Du får ett fast pris innan vi kommer.' : 'Valfritt. Tryck Fortsätt om inget behövs.';
    var SKARMAR = lista();
    if (SKARMAR.indexOf(id) < 0) id = 'typ';
    nu = id;
    document.querySelectorAll('[data-skarm]').forEach(function (s) { s.hidden = s.getAttribute('data-skarm') !== id; });
    var i = SKARMAR.indexOf(id);
    var antalSteg = (typ === 'villa' ? 7 : SKARMAR.length) - 2; // villa räknar alltid 6 steg, även spröjsvägen
    document.getElementById('nfProgress').style.width = Math.min(100, (i + 1) / (SKARMAR.length - 1) * 100) + '%';
    var stegEl = document.querySelector('[data-skarm="' + id + '"] .nf-steg');
    if (stegEl && id !== 'bilder' && i < antalSteg) stegEl.textContent = 'Steg ' + (i + 1) + ' av ' + antalSteg;
    document.getElementById('nfBotten').hidden = id === 'typ' || id === 'tack' || id === 'bilder';
    document.getElementById('nfTillbaka').style.visibility = id === 'tack' ? 'hidden' : 'visible';
    var knapp = document.getElementById('nfNasta');
    // Villa är en offertförfrågan, inte en bokning – lägenhet har fast pris och bokas (Tommy 2026-12-06)
    var offert = typ === 'villa';
    knapp.textContent = id === 'oversikt' ? (offert ? 'Skicka förfrågan' : 'Boka') : 'Fortsätt';
    document.querySelector('[data-skarm="oversikt"] .nf-steg').textContent = offert ? 'Klart att skicka' : 'Klart att boka';
    document.querySelector('[data-skarm="oversikt"] .nf-liten').textContent = offert
      ? 'Priset är uppskattat. Vi hör av oss med ett fast pris och bestämmer tiden med dig. Inställelseavgiften är ej RUT-berättigad.'
      : 'Vi hör av oss via SMS och bekräftar en tid som passar dig. Inställelseavgiften är ej RUT-berättigad.';
    document.querySelector('[data-skarm="tack"] h1').textContent = offert ? 'Tack för din förfrågan!' : 'Tack för din bokning!';
    document.querySelector('[data-skarm="tack"] .nf-under').textContent = offert
      ? (villa.sprojs === 'Ja' ? 'Vi tittar på bilderna och hör av oss med ett fast pris samma dag.' : 'Vi hör av oss med ett fast pris och bestämmer tiden med dig, oftast samma dag.')
      : 'Vi har fått dina önskade tider och hör av oss via SMS för att bekräfta en tid, oftast samma dag.';
    if (id === 'oversikt') ritaOversikt();
    visaDetaljer(false);
    uppdatera();
    window.scrollTo(0, 0);
  }
  function ga(id) { if (location.hash !== '#' + id) location.hash = id; else visa(id); }
  window.addEventListener('hashchange', function () { visa(location.hash.slice(1)); });

  document.querySelector('[data-villa]').addEventListener('click', function () { typ = 'villa'; ga('fonster'); });
  // Solcellstvätt går till vanliga offertformuläret (Tommy 2026-11-19)
  document.querySelector('[data-lgh]').addEventListener('click', function () { typ = 'lgh'; ga('lagenhet'); });
  document.querySelectorAll('[data-apt]').forEach(function (k) {
    k.addEventListener('click', function () {
      lgh.apt = k.getAttribute('data-apt'); lgh.pris = Number(k.getAttribute('data-price'));
      document.querySelectorAll('[data-apt]').forEach(function (x) { x.classList.toggle('vald', x === k); });
      document.getElementById('nfFelLgh').hidden = true;
      uppdatera();
    });
  });
  document.getElementById('nfLghBalkong').addEventListener('click', function (e) {
    var steg = e.target.closest('[data-steg]'), rad = e.target.closest('[data-lghb]');
    if (!steg || !rad) return;
    var k = rad.getAttribute('data-lghb');
    lgh[k] = Math.max(0, Math.min(80, lgh[k] + Number(steg.getAttribute('data-steg'))));
    rad.querySelector('output').textContent = lgh[k];
    rad.querySelector('[data-steg="-1"]').disabled = !lgh[k];
    rad.classList.toggle('aktiv', lgh[k] > 0);
    uppdatera();
  });
  document.getElementById('nfTillbaka').addEventListener('click', function () {
    var L = lista(), i = L.indexOf(nu);
    if (i <= 0) location.href = '/'; else ga(L[i - 1]);
  });

  function kollaUppgifter() {
    var fel = document.getElementById('nfFelUppgifter');
    var saknas = ['namn', 'telefon', 'gata', 'postnummer', 'ort'].some(function (n) { return !f(n).value.trim(); });
    var o = window.fpOmrade(f('postnummer').value);
    fel.innerHTML = saknas ? 'Fyll i namn, telefon och adress.'
      : !o.giltigt ? 'Skriv ditt postnummer med fem siffror, t.ex. 561 31.'
      : 'Vi kommer tyvärr inte ut till ditt område än. Ring oss gärna på <a href="tel:+46793463964">079-346 39 64</a>.';
    fel.hidden = !saknas && o.ok;
    return fel.hidden;
  }

  document.getElementById('nfNasta').addEventListener('click', function () {
    var p = uppdatera();
    if (nu === 'lagenhet') {
      if (!lgh.apt) { document.getElementById('nfFelLgh').hidden = false; return; }
      ga('extra');
    } else if (nu === 'fonster') {
      if (!villa.storlek) { document.getElementById('nfFelFonster').hidden = false; document.getElementById('nfFelFonster').scrollIntoView({ block: 'center' }); return; }
      if (!villa.sprojs) { document.getElementById('nfFelSprojs').hidden = false; document.getElementById('nfFelSprojs').scrollIntoView({ block: 'center' }); return; }
      ga(villa.sprojs === 'Ja' ? 'bilder' : 'extra');
    } else if (nu === 'extra') {
      var tom = typ === 'sol' && !f('meddelande').value.trim();
      document.getElementById('nfFelExtra').hidden = !tom;
      if (!tom) ga('tid');
    } else if (nu === 'tid') {
      var tidTom = !f('onskad_tid').value.trim();
      document.getElementById('nfFelTid').hidden = !tidTom;
      if (!tidTom) ga('uppgifter');
    } else if (nu === 'uppgifter') {
      if (kollaUppgifter()) ga('oversikt');
    } else if (nu === 'oversikt') {
      skicka(p);
    }
  });

  // ---- Skicka (samma fält och mottagare som gamla bokningen) ----
  function skicka(p) {
    var knapp = document.getElementById('nfNasta');
    var felEl = document.getElementById('nfFelSkicka');
    var lghRader = ['Lägenhet: ' + lgh.apt];
    if (lgh.golv) lghRader.push('Balkong golv till tak: ' + lgh.golv + ' st');
    if (lgh.tak) lghRader.push('Balkong räcke till tak: ' + lgh.tak + ' st');
    var data = p.sol ? {
      kalla: 'Solcellstvätt (bokningssidan)',
      bostadstyp: 'Solcellstvätt'
    } : p.lgh ? {
      kalla: 'Lägenhet (nya bokningssidan)',
      bostadstyp: 'Lägenhet',
      lagenhetsstorlek: lgh.apt,
      antal_balkongrutor: (lgh.golv + lgh.tak) + ' st',
      kalkyl: lghRader.join(' | '),
      uppskattat_pris: kr(p.putsning * 2) + ' − ' + kr(p.putsning) + ' RUT + 30 kr inställelseavgift = ' + kr(p.total),
      pris_fore_rut: kr(p.putsning * 2) + ' före RUT'
    } : {
      kalla: 'Offertförfrågan villa (bokningssidan)',
      bostadstyp: 'Fönsterputs – offert',
      kalkyl: beskrivning(p),
      antal_fonster: p.antal ? String(p.antal) : '',
      antal_balkongrutor: p.balkong ? String(p.balkong) : '',
      sprojs: villa.sprojs,
      uppskattat_pris: spann(p) + ' efter RUT + ' + kr(p.avgift) + ' inställelseavgift'
    };
    var gemensamt = {
      meddelande: f('meddelande').value,
      onskat_datum_1: f('onskat_datum_1').value,
      onskat_datum_2: f('onskat_datum_2') ? f('onskat_datum_2').value : '',
      onskad_tid: f('onskad_tid').value,
      namn: f('namn').value.trim(),
      telefon: f('telefon').value.trim(),
      adress: f('gata').value.trim() + ', ' + f('postnummer').value.trim() + ' ' + f('ort').value.trim(),
      email: f('email').value.trim()
    };
    Object.keys(gemensamt).forEach(function (n) { data[n] = gemensamt[n]; });
    knapp.disabled = true; felEl.hidden = true;
    fetch('/.netlify/functions/send-email', {
      method: 'POST',
      body: JSON.stringify(data),
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }
    }).then(function (r) {
      if (!r.ok) throw new Error('send-email');
      ga('tack');
      if (typeof gtag === 'function') {
        gtag('event', 'generate_lead', { 'event_category': 'contact', 'event_label': p.lgh ? 'Bokning engang' : 'Offert villa' });
        gtag('event', 'conversion', { 'send_to': 'AW-18225187055/j67gCPv6hOscEO-RufJD' });
      }
    }).catch(function () { felEl.hidden = false; }).then(function () { knapp.disabled = false; });
  }

  // ---- Spröjs: skicka bilder (Tommy 2026-12-18) ----
  var bilder = [null, null, null];
  function krymp(fil, kvalitet) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(fil), img = new Image();
      img.onload = function () {
        var skala = Math.min(1, 1600 / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * skala); c.height = Math.round(img.height * skala);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var d = c.toDataURL('image/jpeg', kvalitet);
        resolve({ base64: d.split(',')[1], url: d });
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('bild')); };
      img.src = url;
    });
  }
  document.querySelectorAll('#nfBildrutor input[type="file"]').forEach(function (inp) {
    inp.addEventListener('change', function () {
      var fil = inp.files && inp.files[0], nr = Number(inp.getAttribute('data-nr')), ruta = inp.closest('.nf-bildruta');
      if (!fil) return;
      ruta.classList.add('laddar');
      krymp(fil, 0.6).then(function (b) {
        bilder[nr] = b;
        var gammal = ruta.querySelector('img'); if (gammal) gammal.remove();
        var im = document.createElement('img'); im.src = b.url; im.alt = 'Bild ' + (nr + 1); ruta.appendChild(im);
        ruta.classList.add('har-bild');
        document.getElementById('nfFelBilder').hidden = true;
      }).catch(function () {}).then(function () { ruta.classList.remove('laddar'); inp.value = ''; });
    });
  });
  document.getElementById('nfSkickaBilder').addEventListener('click', function () {
    var knapp = this, fel = document.getElementById('nfFelBilder');
    var namn = f('b_namn').value.trim(), tel = f('b_telefon').value.trim(), adr = f('b_adress').value.trim();
    var valda = bilder.filter(Boolean);
    fel.innerHTML = !namn || !tel || !adr ? 'Fyll i namn, telefon och adress.' : !valda.length ? 'Lägg till minst en bild på fönstren.' : '';
    fel.hidden = !fel.innerHTML;
    if (!fel.hidden) { fel.scrollIntoView({ block: 'center' }); return; }
    var p = rakna();
    var data = {
      kalla: 'Spröjs – bilder (bokningssidan)',
      bostadstyp: 'Fönsterputs – offert',
      kalkyl: beskrivning(p),
      sprojs: 'Ja – bilder bifogade',
      antal_balkongrutor: p.balkong ? String(p.balkong) : '',
      uppskattat_pris: villa.storlek ? spann(p) + ' efter RUT utan spröjs + ' + kr(p.avgift) + ' inställelseavgift' : '',
      namn: namn, telefon: tel, adress: adr,
      meddelande: f('b_meddelande').value,
      bilder: valda.map(function (b, i) { return { filename: 'bild-' + (i + 1) + '.jpg', content: b.base64 }; })
    };
    knapp.disabled = true; fel.hidden = true;
    fetch('/.netlify/functions/send-email', {
      method: 'POST', body: JSON.stringify(data),
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }
    }).then(function (r) {
      if (!r.ok) throw new Error('send-email');
      ga('tack');
      if (typeof gtag === 'function') {
        gtag('event', 'generate_lead', { 'event_category': 'contact', 'event_label': 'Offert villa sprojs' });
        gtag('event', 'conversion', { 'send_to': 'AW-18225187055/j67gCPv6hOscEO-RufJD' });
      }
    }).catch(function () { fel.innerHTML = 'Något gick fel. Prova igen eller ring <a href="tel:+46793463964">079-346 39 64</a>.'; fel.hidden = false; })
      .then(function () { knapp.disabled = false; });
  });

  // Kalendern skriver i dolda fält – inget mer behövs här
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  // Från startsidans priskoll: fönstren följer med i länken, kunden fortsätter här (Tommy 2026-12-06)
  (function () {
    var q = new URLSearchParams(location.search), pk = q.get('pk');
    if (!pk) return;
    function n(k, max) { return Math.max(0, Math.min(max || 99, parseInt(q.get(k), 10) || 0)); }
    if (pk === 'villa') {
      typ = 'villa';
      return; // fönsterräknaren finns inte längre (2026-12-18)
      var s = q.get('s') === '2' ? 's2' : 's4';
      [['l1', 'L1'], ['l2', 'L2'], ['bd', 'D']].forEach(function (x) { var a = n(x[0]); if (a) { val[x[1]][s] = a; val[x[1]].antal = a; val[x[1]].oppen = true; } });
      var sp = n('sp');
      if (sp) { val.S.r4 = sp; val.S.antal = sp; val.S.sidor = s === 's4' ? 4 : 2; val.S.oppen = true; }
    } else if (pk === 'lgh') {
      typ = 'lgh';
      ['golv', 'tak'].forEach(function (k) {
        lgh[k] = n(k, 80);
        var rad = document.querySelector('[data-lghb="' + k + '"]');
        rad.querySelector('output').textContent = lgh[k];
        rad.querySelector('[data-steg="-1"]').disabled = !lgh[k];
        rad.classList.toggle('aktiv', lgh[k] > 0);
      });
      var rum = q.get('rum');
      if (/^[1-5]:a$/.test(rum || '')) document.querySelector('[data-apt="' + rum + '"]').click();
    }
  })();
  ritaTyper();
  visa(location.hash.slice(1) || 'typ');
})();
