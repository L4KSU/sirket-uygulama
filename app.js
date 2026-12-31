// İki kaynak: window.CANLI doluysa sürekli çalışan şirket (Cloudflare, şifreyle), boşsa GitHub'daki saatlik kayıtlar.
// GitHub kipi yalnızca okur: durum.json, RAPOR.md (sirket-veri dalı) ve panel.html (main). Anahtar bu cihazda kalır, yalnızca api.github.com'a gider.
(() => {
  const E = window.Engine, $ = i => document.getElementById(i), API = 'https://api.github.com/repos/L4KSU/trader-bot/contents/';
  const al = k => { try { return localStorage.getItem(k); } catch { return null; } }, koy = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const nf = (x, d = 0) => (+x || 0).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }), usd = x => nf(x) + ' $';
  const isr = x => x > 0 ? '+' : x < 0 ? '−' : '', fark = x => isr(Math.round(x)) + nf(Math.abs(x)) + '\u00a0$', yuz = (x, d = 2) => isr(+x.toFixed(d)) + '%' + nf(Math.abs(x), d), renk = x => Math.round(x) > 0 ? 'up' : Math.round(x) < 0 ? 'dn' : '';
  const saat = t => new Date(t).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const ad = s => esc(E.A[s] ? E.A[s].n : s);
  const CANLI = window.CANLI || ''; let C = null; // C: sürekli şirketin son yanıtı
  let anahtar = al(CANLI ? 'oturum' : 'anahtar'), S = null, sart = [], sekme = 'genel', mesgul = false, botZaman = 0, hata = '';
  try { const o = JSON.parse(al('son') || 'null'); if (o && !!o.canli === !!CANLI) { E.ekle(o.S.ek); S = o.S; sart = o.sart; } } catch {}

  async function oku(dosya, dal) {
    const y = await fetch(API + dosya + '?ref=' + dal, { headers: { Authorization: 'Bearer ' + anahtar, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store', signal: AbortSignal.timeout(20000) });
    if (!y.ok) throw Object.assign(new Error('HTTP ' + y.status), { kod: y.status }); return y.text();
  }
  const neden = e => e.kod === 401 ? 'Anahtar geçersiz ya da süresi dolmuş. Yeni anahtar oluşturup yeniden bağla.' : e.kod === 404 || e.kod === 403 ? 'Anahtar bu depoyu okuyamıyor. trader-bot seçili ve Contents izni Read-only olmalı.' : 'GitHub’a ulaşılamadı. Son bilinen durum gösteriliyor.';
  // RAPOR.md içindeki "| şart | Evet/Hayır | şu an |" satırları
  const sartOku = m => m.split('\n').map(l => l.match(/^\| (.+?) \| (Evet|Hayır) \| (.+?) \|$/)).filter(Boolean).map(x => [x[1], x[2] === 'Evet', x[3]]);

  async function sor(yol, govde) {
    let y; try { y = await fetch(CANLI + yol, { method: govde ? 'POST' : 'GET', headers: { ...(anahtar ? { Authorization: 'Bearer ' + anahtar } : {}), ...(govde ? { 'Content-Type': 'application/json' } : {}) }, body: govde ? JSON.stringify(govde) : undefined, cache: 'no-store', signal: AbortSignal.timeout(40000) }); } catch { throw new Error('Şirkete ulaşılamadı. İnternetini kontrol et.'); }
    const j = await y.json().catch(() => ({})); if (y.status === 401 && yol !== '/giris') { anahtar = null; koy('oturum', null); throw new Error('Giriş süresi doldu ya da şifre değişti. Yeniden gir.'); }
    if (!y.ok) throw new Error(j.hata || 'Beklenmeyen hata (' + y.status + ').'); return j;
  }
  function yerlestir(j) { C = j; if (!j.S) { hata = 'Şirket henüz buraya taşınmadı.'; return; } E.ekle(j.S.ek); S = j.S; sart = j.sart; hata = ''; koy('son', JSON.stringify({ S, sart, canli: true })); }
  async function cek() {
    if (CANLI) { if (!anahtar || mesgul) return false; mesgul = true; try { yerlestir(await sor('/durum')); } catch (e) { hata = e.message; } mesgul = false; ciz(); if (sekme === 'bot') bot(); return !hata; }
    if (!anahtar || mesgul) return false; mesgul = true; $('yenile').disabled = true; let tamam = false;
    try {
      const [d, r] = await Promise.all([oku('durum.json', 'sirket-veri'), oku('RAPOR.md', 'sirket-veri')]);
      const yeni = JSON.parse(d); E.ekle(yeni.ek); S = yeni; sart = sartOku(r); koy('son', JSON.stringify({ S, sart })); hata = ''; tamam = true;
    } catch (e) { hata = neden(e); }
    mesgul = false; $('yenile').disabled = false; ciz(); if (sekme === 'bot') bot(); return tamam;
  }
  async function bot() {
    if (!anahtar || Date.now() - botZaman < 5 * 60e3) return; botZaman = Date.now();
    try { $('botpanel').srcdoc = CANLI ? (await sor('/panel')).html : await oku('panel.html', 'main'); $('botpanel').hidden = false; $('botbilgi').hidden = true; }
    catch (e) { botZaman = 0; $('botbilgi').hidden = false; $('botbilgi').textContent = CANLI ? e.message : neden(e); }
  }

  const tlSatir = s => { const b = E.A[s] && E.tlMi(s) && E.bistKar(S, s, {}); return b ? `<span class="soft tam">${nf(b.adet)} adet, ${nf(b.maliyet)} TL → ${nf(b.deger)} TL. Hisse ${fark(b.hisse)}, kur farkı ${fark(b.kur)}, makas ${fark(-b.makas)}</span>` : ''; };
  function ciz() {
    const v = !!S && !!anahtar; $('giris').hidden = !!anahtar || !!CANLI; $('sgiris').hidden = !!anahtar || !CANLI; $('ttab').hidden = !CANLI; $('app').hidden = $('nav').hidden = $('hero').hidden = !v; $('yenile').hidden = !anahtar;
    const eski = v ? Date.now() - S.lastThink : 0, u = hata || (CANLI ? (v && C && eski > 5 * 60e3 ? 'Şirket ' + Math.floor(eski / 60e3) + ' dakikadır çalışmıyor.' : C && C.deneme ? 'Bu bir deneme kopyası. Asıl şirket henüz taşınmadı, buradaki işlemler sayılmaz.' : '') : eski > 2.5 * 3600e3 ? 'Son turun üstünden ' + Math.floor(eski / 3600e3) + ' saat geçti. Zamanlayıcı durmuş olabilir.' : '');
    $('uyari').textContent = u; $('uyari').hidden = !u; $('durum').textContent = v ? (CANLI ? 'Piyasaya son bakış ' : 'Son tur ') + saat(S.lastThink) : anahtar ? (hata ? '' : 'Yükleniyor…') : '';
    if (!v) return;
    const D = E.equity(S, {}), k = D - S.start; $('ad').textContent = S.name; $('deger').textContent = usd(D);
    $('fark').innerHTML = `<span class="${renk(k)}">${fark(k)} (${yuz(k / S.start * 100)})</span> <span class="soft">başlangıçtan beri</span>`;
    for (const b of document.querySelectorAll('nav [data-t]')) { b.setAttribute('aria-selected', b.dataset.t === sekme); $('t-' + b.dataset.t).hidden = b.dataset.t !== sekme; }
    $('poz').innerHTML = Object.keys(S.pos).sort((a, b) => E.value(S, b, {}) - E.value(S, a, {})).map(s => { const o = S.pos[s], x = E.value(S, s, {}), g = x - o.basis; return `<div class="row"><div><h3>${ad(s)}</h3><span class="soft">${esc(E.person(o.by).n)}, ${saat(o.at)}</span></div><div class="r"><b>${usd(x)}</b><div class="soft ${renk(g)}">${fark(g)} (${yuz(g / o.basis * 100, 1)})</div></div>${tlSatir(s)}</div>`; }).join('') + `<div class="row"><h3>Nakit</h3><b>${usd(S.cash)}</b></div>`;
    $('sart').innerHTML = `<p style="font-size:30px;font-weight:800;margin-top:6px">${sart.filter(x => x[1]).length} / ${sart.length}</p>` + sart.map(x => `<div class="row"><b>${esc(x[0])}</b><b class="${x[1] ? 'up' : 'dn'}">${x[1] ? 'Evet' : 'Hayır'}</b><span class="soft tam">${esc(x[2])}</span></div>`).join('');
    $('masa').innerHTML = Object.entries(E.DESKS).map(([i, m]) => { const x = E.deskValue(S, i, {}), l = E.deskLimit(S, i); return `<div class="row"><b>${m.n}</b><span>${usd(x)}</span><div class="bar tam"><i style="width:${Math.min(100, x / D * 100 / l * 100)}%"></i></div><span class="soft tam">Limit %${l}</span></div>`; }).join('');
    ekipCiz();
    $('ofis').innerHTML = E.OFFICES.map(o => `<div class="row"><div><h3>${o.n}</h3><span class="soft">${o.role}</span></div><span class="soft r">${S.offices.includes(o.id) ? 'Açık' : usd(o.at) + ' olunca'}</span></div>`).join('');
    $('kayit').innerHTML = S.log.slice(0, 80).map(e => `<div class="row"><div><h3>${e.s ? ad(e.s) + (e.k === 'al' ? ' alındı' : e.k === 'sat' ? ' satıldı' : '') : esc(e.x)}</h3><span class="soft">${e.s ? esc(E.person(e.by).n) + ', ' + esc(e.x) + '. ' : ''}${saat(e.t)}${e.tl ? `<br>${nf(e.q)} adet, ${nf(e.tl)} TL, kur ${nf(e.fx, 2)}` + (e.kur !== undefined ? `. Hisse ${fark(e.hisse)}, kur farkı ${fark(e.kur)}, makas ${fark(-(e.makas || 0))}` : '') : ''}</span></div><div class="r">${e.usd ? '<b>' + usd(e.usd) + '</b>' : ''}${e.pnl !== undefined ? `<div class="soft ${renk(e.pnl)}">${fark(e.pnl)}</div>` : ''}</div></div>`).join('');
    grafik(); talimatCiz();
  }
  // ---- Ekip: çalışana dokununca bütün pozisyonları ve kapanmış işlemleri açılır
  let acikKisi = null, defter = [];
  // Satır alanları: zaman;islem;varlik;tutar;fiyat;kar;kim;neden;adet;tutar_tl;fiyat_tl;usdtry;kar_tl;hisse;kur;makas
  // Zarar kes satışını "risk" yapar; satış yine de pozisyonu açan kişinin hanesine yazılır.
  function defterKur(R) {
    const el = {}, L = []; for (const x of R) { const r = x.split(';'), s = r[2], t = Date.parse(r[0]); if (r[1] !== 'al' && r[1] !== 'sat') continue;
      const e = { t, tur: r[1], s, usd: +r[3], p: +r[4], neden: r[7], kim: r[6], tlp: r[10] ? +r[10] : null, q: r[8] ? +r[8] : +r[3] / +r[4] };
      if (e.tur === 'al') { const o = el[s] = el[s] || { kim: r[6], t, q: 0, top: 0, tl: 0, neden: [] }; o.q += e.q; o.top += e.q * e.p; o.tl += e.q * (e.tlp || 0); o.tlVar = (o.tlVar ?? true) && !!e.tlp; o.neden.push(e.neden); }
      else { const o = el[s]; e.sahip = o ? o.kim : r[6]; e.kar = +r[5]; e.alis = o && { t: o.t, p: o.top / o.q, tlp: o.tlVar ? o.tl / o.q : null }; if (r[12]) Object.assign(e, { karTL: +r[12], hisse: +r[13], kur: +r[14], makas: +r[15] }); if (o) { const f = 1 - e.q / o.q; if (f < .001) delete el[s]; else { o.q *= f; o.top *= f; o.tl *= f; } } }
      L.push(e); }
    return { L, el };
  }
  async function defterCek() { if (!CANLI) return; try { defter = (await sor('/islemler')).satirlar; ekipCiz(); } catch {} }
  const sureYaz = ms => { const d = Math.floor(ms / 60e3); return d < 60 ? d + ' dakika' : d < 2880 ? Math.floor(d / 60) + ' saat' : Math.floor(d / 1440) + ' gün'; };
  const alan = (a, b, c = '') => `<div><span class="soft">${a}</span><b class="${c}">${b}</b></div>`;
  function pozisyonKart(s, el) {
    const o = S.pos[s], tl = E.tlMi(s), x = E.value(S, s, {}), g = x - o.basis, br = tl ? ' TL' : ' $', son = tl ? o.tl : o.last, top = tl ? o.ctl / o.q : o.basis / o.q, a = el[s], alis = a && a.q && (!tl || a.tlVar) ? (tl ? a.tl / a.q : a.top / a.q) : top, b = tl && E.bistKar(S, s, {});
    const zk = Math.max(o.stop || 0, top * (1 - S.set.stop / 100)), ka = top * (1 + S.set.take / 100), yer = Math.max(0, Math.min(100, (son - zk) / (ka - zk) * 100));
    return `<div class="kart"><div class="row"><h3>${ad(s)}</h3><b class="${renk(g)}">${fark(g)} (${yuz(g / o.basis * 100)})</b></div><div class="alanlar">
${alan('Alış', fnf(alis) + br)}${alan('Şimdi', fnf(son) + br)}${alan('Adet', (+o.q).toLocaleString('tr-TR', { maximumFractionDigits: o.q < 1 ? 6 : 2 }))}${alan('Süre', sureYaz(Date.now() - o.at))}${alan('Yatırılan', usd(o.basis))}${alan('Değeri', usd(x))}${b ? alan('Yatırılan, TL', nf(b.maliyet) + ' TL') + alan('Değeri, TL', nf(b.deger) + ' TL') + alan('Hisseden', fark(b.hisse), renk(b.hisse)) + alan('Kur farkı', fark(b.kur), renk(b.kur)) + alan('Makas', fark(-b.makas)) : ''}</div>
<div class="olcek" role="img" aria-label="Fiyat, zarar kes ile kâr al arasında yüzde ${nf(yer)} noktasında"><i style="left:${yer}%"></i></div><div class="row uc"><span class="soft">${o.stop ? 'Stop (maliyet)' : 'Zarar kes'}<br><b class="dn">${fnf(zk)}${br}</b></span><span class="soft r">Kâr al<br><b class="up">${fnf(ka)}${br}</b></span></div>
<p class="soft">${saat(o.at)}’de alındı. ${esc(a ? [...new Set(a.neden)].join(', ') : '')}${o.ta ? ' (' + esc(E.person(o.ta).n) + ' uyguladı)' : ''}</p></div>`;
  }
  function kapananSatir(e) {
    const tl = !!e.tlp, br = tl ? ' TL' : ' $', al = e.alis && (tl ? e.alis.tlp : e.alis.p); return `<div class="row"><div><h3>${ad(e.s)}</h3><span class="soft">${e.alis ? saat(e.alis.t) + ' → ' : ''}${saat(e.t)}<br>${al ? fnf(al) + br + ' → ' : 'Satış '}${fnf(tl ? e.tlp : e.p)}${br}, ${usd(e.usd)}${e.hisse !== undefined ? '<br>Hisse ' + fark(e.hisse) + ', kur ' + fark(e.kur) + ', makas ' + fark(-e.makas) : ''}<br>${esc(e.neden)}</span></div><b class="r ${renk(e.kar)}">${fark(e.kar)}</b></div>`;
  }
  function ekipCiz() {
    if (!S) return; const { L, el } = defterKur(defter), kisi = S.staff.map(w => { const p = E.person(w.id); return { id: w.id, n: p.n, alt: E.DESKS[p.desk]?.n + ', ' + E.STRATS[p.strat]?.n, w }; });
    if (S.sen || Object.keys(S.pos).some(s => S.pos[s].by === 'sen')) kisi.push({ id: 'sen', n: 'Senin talimatların', alt: 'Ekibin başarısına sayılmaz', w: S.sen || { n: 0, w: 0, pnl: 0 } });
    const h = kisi.map(k => {
      const P = Object.keys(S.pos).filter(s => S.pos[s].by === k.id).sort((a, b) => E.value(S, b, {}) - E.value(S, a, {})), ac = P.reduce((a, s) => a + E.value(S, s, {}) - S.pos[s].basis, 0), t = k.w.pnl + ac, acik = acikKisi === k.id, K = acik ? L.filter(e => e.tur === 'sat' && e.sahip === k.id).reverse() : [];
      return `<div class="kisi"><button class="row kbas" data-kisi="${k.id}" aria-expanded="${acik}"><span><b>${esc(k.n)}</b><br><span class="soft">${esc(k.alt)}</span></span><b class="${renk(t)}">${fark(t)}</b><span class="soft tam">${P.length} açık pozisyon, ${k.w.n ? k.w.n + ' kapanan işlemin ' + k.w.w + ' tanesi kazançlı' : 'kapanan işlem yok'}</span><span class="ayr tam">${acik ? 'Kapat' : 'Ayrıntıları göster'}</span></button>` + (acik ? `<div class="detay"><div class="alanlar">${alan('Açık pozisyonlardan', fark(ac), renk(ac))}${alan('Kapananlardan', fark(k.w.pnl), renk(k.w.pnl))}${alan('Yatırdığı para', usd(P.reduce((a, s) => a + E.value(S, s, {}), 0)))}${alan('Kazanma oranı', k.w.n ? '%' + nf(k.w.w / k.w.n * 100) : 'Henüz yok')}</div>
<h2>Açık pozisyonlar</h2>${P.map(s => pozisyonKart(s, el)).join('') || '<p class="soft">Şu an açık pozisyonu yok.</p>'}<h2>Kapanan işlemler</h2>${K.map(kapananSatir).join('') || `<p class="soft">${k.w.n && !defter.length ? 'Yükleniyor…' : 'Henüz kapanan işlemi yok.'}</p>`}</div>` : '') + '</div>'; }).join('');
    if ($('ekip').dataset.h !== h) { const od = document.activeElement?.dataset?.kisi; $('ekip').dataset.h = h; $('ekip').innerHTML = h; if (od) $('ekip').querySelector(`[data-kisi="${od}"]`)?.focus(); }
  }
  $('ekip').addEventListener('click', e => { const b = e.target.closest('[data-kisi]'); if (!b) return; acikKisi = acikKisi === b.dataset.kisi ? null : b.dataset.kisi; ekipCiz(); if (acikKisi) defterCek(); });
  // ---- Talimat
  const sayi = x => { x = String(x).trim().replace(/\s/g, ''); return parseFloat(x.includes(',') ? x.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(x) ? x.replace(/\./g, '') : x); }; // "3.000", "3000", "343,50"
  const fnf = x => (+x).toLocaleString('tr-TR', { maximumSignificantDigits: 6 }), taban = s => s.replace(/\.(L4|SEN)$/, ''), birim = s => E.A[s] ? (E.tlMi(s) ? 'TL' : '$') : 'TL';
  const doldur = (id, L) => { const el = $(id), o = el.value, h = L.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join(''); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; if (L.some(x => x[0] === o)) el.value = o; } };
  const turAd = { al: 'Al', sat: 'Sat', dur: 'Yeni alım yapma', devam: 'Yeniden alım yapabilirsin', bosalt: 'Her şeyi sat, yeni alım yapma' }, durumAd = { bekliyor: 'Bekliyor', yapildi: 'Yapıldı', olmadi: 'Yapılamadı', iptal: 'İptal' };
  function talimatCiz() {
    if (!CANLI || !S || !C || !C.S) return; const tur = $('tur').value, toplu = ['dur', 'devam', 'bosalt'].includes(tur), P = S.staff.map(w => E.person(w.id));
    doldur('kim', (toplu ? [['hepsi', 'Bütün ekip']] : []).concat(P.filter(p => tur !== 'al' || !p.yazilim).map(p => [p.id, p.n + ', ' + E.DESKS[p.desk].n + (S.dur && (S.dur.hepsi || S.dur[p.id]) ? ' (alım durduruldu)' : '')])));
    const kim = $('kim').value; doldur('varlik', tur === 'al' ? (C.evren[kim] || []).map(([s, n]) => [s, n === s ? s : n + ' (' + s + ')']) : tur === 'sat' ? E.onun(S, kim).map(s => [s, (E.A[s] ? E.A[s].n : s) + ', ' + usd(E.value(S, s, {}))]) : []);
    const s = $('varlik').value, f = s && C.fiyat[taban(s)], b = s ? (tur === 'al' && !E.A[s] ? (E.person(kim).desk === 'bist' ? 'TL' : '$') : birim(s)) : ''; $('l-s').hidden = toplu; $('l-usd').hidden = tur !== 'al'; $('l-oran').hidden = tur !== 'sat'; $('l-kos').hidden = toplu; $('l-kp').hidden = toplu || !$('kos').value;
    $('fiyat').hidden = toplu; $('fiyat').textContent = !s ? (tur === 'sat' ? 'Bu çalışanın açık pozisyonu yok.' : '') : f ? 'Son fiyat ' + fnf(f) + ' ' + b : 'Fiyat, talimat verilince alınacak.'; $('kpad').textContent = 'Fiyat, ' + b; $('tgit').disabled = !toplu && !s;
    $('tliste').innerHTML = (S.talimat || []).map(g => `<div class="row"><div><h3>${esc(turAd[g.tur])}${g.s ? ': ' + ad(g.s).replace(' (talimat)', '') : ''}</h3><span class="soft">${g.kim === 'hepsi' ? 'Bütün ekip' : esc(E.person(g.kim).n)}${g.usd ? ', ' + usd(g.usd) : ''}${g.oran && g.oran < 1 ? ', %' + nf(g.oran * 100) : ''}${g.kosul ? ', fiyat ' + fnf(g.kosul.p) + ' ' + birim(g.s) + (g.kosul.yon === 'alti' ? ' ya da altı' : ' ya da üstü') : ''}. ${saat(g.t)}</span></div><b class="${g.durum === 'yapildi' ? 'up' : g.durum === 'olmadi' ? 'dn' : ''}">${durumAd[g.durum]}</b><span class="soft tam">${esc(g.not)}</span>${g.durum === 'bekliyor' ? `<button data-iptal="${esc(g.id)}">İptal et</button>` : ''}</div>`).join('') || '<p class="soft" style="margin-top:8px">Henüz talimat vermedin.</p>';
  }
  for (const i of ['kim', 'tur', 'varlik', 'kos']) $(i).addEventListener('change', talimatCiz);
  let gidiyor = false, bekle = null, onayT = 0;
  const gonder = async (yol, g) => { if (gidiyor) return; gidiyor = true; $('tgit').disabled = true; $('tsonuc').textContent = 'Gönderiliyor…'; try { const j = await sor(yol, g); yerlestir(j); const x = j.S.talimat.find(t => t.id === g.id); $('tsonuc').textContent = x ? durumAd[x.durum] + '. ' + x.not.replace(/\.$/, '') + '.' : ''; if (yol === '/talimat') { bekle = null; $('usd').value = $('kp').value = ''; } } catch (e) { $('tsonuc').textContent = e.message; } gidiyor = false; ciz(); $('tgit').disabled = false; talimatCiz(); };
  $('tform').addEventListener('submit', e => {
    e.preventDefault(); const tur = $('tur').value, g = { kim: $('kim').value, tur }; if (tur === 'al' || tur === 'sat') { g.s = $('varlik').value; if (tur === 'al') { g.usd = sayi($('usd').value); if (!(g.usd >= 50)) return void ($('tsonuc').textContent = 'Tutar en az 50 $ olmalı.'); } else g.oran = +$('oran').value; if ($('kos').value) { g.kosul = { yon: $('kos').value, p: sayi($('kp').value) }; if (!(g.kosul.p > 0)) return void ($('tsonuc').textContent = 'Fiyatı yaz.'); } }
    if (tur === 'bosalt' && !onayT) { $('tgit').textContent = 'Emin misin? Yeniden bas'; onayT = setTimeout(() => { onayT = 0; $('tgit').textContent = 'Talimatı ver'; }, 5000); return; } clearTimeout(onayT); onayT = 0; $('tgit').textContent = 'Talimatı ver';
    // Bağlantı koparsa aynı talimat aynı numarayla yeniden gider, iki kez işlenmez.
    const k = JSON.stringify(g); if (!bekle || bekle.k !== k) bekle = { k, id: crypto.randomUUID() }; gonder('/talimat', { ...g, id: bekle.id });
  });
  $('tliste').addEventListener('click', e => { const b = e.target.closest('[data-iptal]'); if (b) gonder('/iptal', { id: b.dataset.iptal }); });
  $('sform').addEventListener('submit', async e => { e.preventDefault(); hata = ''; const b = $('sform').querySelector('button'); b.disabled = true; try { anahtar = (await sor('/giris', { sifre: $('sifre').value })).oturum; koy('oturum', anahtar); koy('anahtar', null); $('sifre').value = ''; } catch (x) { hata = x.message; } b.disabled = false; ciz(); cek(); });
  function grafik() {
    const el = $('grafik'), W = el.clientWidth, H = 190; if (!S || !W) return; const P = S.eq, n = P.map(p => p[1]).concat(S.start), pay = Math.max((Math.max(...n) - Math.min(...n)) * .12, 60), lo = Math.min(...n) - pay, hi = Math.max(...n) + pay, a = P[0][0], z = Math.max(P[P.length - 1][0], a + 1), son = P[P.length - 1];
    const x = t => 4 + (t - a) / (z - a) * (W - 14), y = v => 8 + (hi - v) / (hi - lo) * (H - 36), b = y(S.start); el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    el.innerHTML = `<line x1="0" x2="${W}" y1="${b}" y2="${b}" stroke="var(--soft)" stroke-dasharray="3 4"/><path d="M${P.map(p => x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join('L')}" fill="none" stroke="var(--red)" stroke-width="3" stroke-linejoin="round"/><circle cx="${x(son[0])}" cy="${y(son[1])}" r="5" fill="var(--red)"/><text x="0" y="${H - 4}" font-size="13" fill="var(--soft)">${saat(a)}</text><text x="${W}" y="${H - 4}" text-anchor="end" font-size="13" fill="var(--soft)">${saat(z)}</text>`;
  }
  $('gform').addEventListener('submit', async e => { e.preventDefault(); anahtar = $('anahtar').value.trim(); if (!anahtar) return; hata = ''; if (await cek()) { koy('anahtar', anahtar); $('anahtar').value = ''; try { navigator.storage?.persist?.(); } catch {} } else { anahtar = null; ciz(); } });
  document.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { sekme = b.dataset.t; ciz(); if (sekme === 'bot') bot(); if (sekme === 'ekip') defterCek(); } });
  $('yenile').addEventListener('click', () => { botZaman = 0; cek(); });
  let emin = 0; $('cik').addEventListener('click', () => { if (!emin) { $('cik').textContent = 'Emin misin?'; emin = setTimeout(() => { emin = 0; $('cik').textContent = 'Bu cihazın bağlantısını kaldır'; }, 4000); return; } if (CANLI) sor('/cikis', {}).catch(() => {}); koy('anahtar', null); koy('oturum', null); koy('son', null); setTimeout(() => location.reload(), CANLI ? 600 : 0); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cek(); }); setInterval(() => { if (!document.hidden) cek(); }, CANLI ? 20e3 : 5 * 60e3);
  new ResizeObserver(grafik).observe($('grafik')); if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  ciz(); cek();
})();
