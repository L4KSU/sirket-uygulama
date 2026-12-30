// Yalnızca okur: durum.json, RAPOR.md (sirket-veri dalı) ve panel.html (main). Anahtar bu cihazda kalır, yalnızca api.github.com'a gider.
(() => {
  const E = window.Engine, $ = i => document.getElementById(i), API = 'https://api.github.com/repos/L4KSU/trader-bot/contents/';
  const al = k => { try { return localStorage.getItem(k); } catch { return null; } }, koy = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const nf = (x, d = 0) => (+x || 0).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }), usd = x => nf(x) + ' $';
  const isr = x => x > 0 ? '+' : x < 0 ? '−' : '', fark = x => isr(Math.round(x)) + nf(Math.abs(x)) + ' $', yuz = (x, d = 2) => isr(+x.toFixed(d)) + '%' + nf(Math.abs(x), d), renk = x => Math.round(x) > 0 ? 'up' : Math.round(x) < 0 ? 'dn' : '';
  const saat = t => new Date(t).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const ad = s => esc(E.A[s] ? E.A[s].n : s);
  let anahtar = al('anahtar'), S = null, sart = [], sekme = 'genel', mesgul = false, botZaman = 0, hata = '';
  try { const o = JSON.parse(al('son') || 'null'); if (o) { E.ekle(o.S.ek); S = o.S; sart = o.sart; } } catch {}

  async function oku(dosya, dal) {
    const y = await fetch(API + dosya + '?ref=' + dal, { headers: { Authorization: 'Bearer ' + anahtar, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store', signal: AbortSignal.timeout(20000) });
    if (!y.ok) throw Object.assign(new Error('HTTP ' + y.status), { kod: y.status }); return y.text();
  }
  const neden = e => e.kod === 401 ? 'Anahtar geçersiz ya da süresi dolmuş. Yeni anahtar oluşturup yeniden bağla.' : e.kod === 404 || e.kod === 403 ? 'Anahtar bu depoyu okuyamıyor. trader-bot seçili ve Contents izni Read-only olmalı.' : 'GitHub’a ulaşılamadı. Son bilinen durum gösteriliyor.';
  // RAPOR.md içindeki "| şart | Evet/Hayır | şu an |" satırları
  const sartOku = m => m.split('\n').map(l => l.match(/^\| (.+?) \| (Evet|Hayır) \| (.+?) \|$/)).filter(Boolean).map(x => [x[1], x[2] === 'Evet', x[3]]);

  async function cek() {
    if (!anahtar || mesgul) return false; mesgul = true; $('yenile').disabled = true; let tamam = false;
    try {
      const [d, r] = await Promise.all([oku('durum.json', 'sirket-veri'), oku('RAPOR.md', 'sirket-veri')]);
      const yeni = JSON.parse(d); E.ekle(yeni.ek); S = yeni; sart = sartOku(r); koy('son', JSON.stringify({ S, sart })); hata = ''; tamam = true;
    } catch (e) { hata = neden(e); }
    mesgul = false; $('yenile').disabled = false; ciz(); if (sekme === 'bot') bot(); return tamam;
  }
  async function bot() {
    if (!anahtar || Date.now() - botZaman < 5 * 60e3) return; botZaman = Date.now();
    try { $('botpanel').srcdoc = await oku('panel.html', 'main'); $('botpanel').hidden = false; $('botbilgi').hidden = true; }
    catch (e) { botZaman = 0; $('botbilgi').hidden = false; $('botbilgi').textContent = neden(e); }
  }

  const tlSatir = s => { const b = E.A[s] && E.tlMi(s) && E.bistKar(S, s, {}); return b ? `<span class="soft tam">${nf(b.adet)} adet, ${nf(b.maliyet)} TL → ${nf(b.deger)} TL. Hisse ${fark(b.hisse)}, kur farkı ${fark(b.kur)}, makas ${fark(-b.makas)}</span>` : ''; };
  function ciz() {
    const v = !!S && !!anahtar; $('giris').hidden = !!anahtar; $('app').hidden = $('nav').hidden = $('hero').hidden = !v; $('yenile').hidden = !anahtar;
    const eski = v ? Date.now() - S.lastThink : 0, u = hata || (eski > 2.5 * 3600e3 ? 'Son turun üstünden ' + Math.floor(eski / 3600e3) + ' saat geçti. Zamanlayıcı durmuş olabilir.' : '');
    $('uyari').textContent = u; $('uyari').hidden = !u; $('durum').textContent = v ? 'Son tur ' + saat(S.lastThink) : anahtar ? (hata ? '' : 'Yükleniyor…') : '';
    if (!v) return;
    const D = E.equity(S, {}), k = D - S.start; $('ad').textContent = S.name; $('deger').textContent = usd(D);
    $('fark').innerHTML = `<span class="${renk(k)}">${fark(k)} (${yuz(k / S.start * 100)})</span> <span class="soft">başlangıçtan beri</span>`;
    for (const b of document.querySelectorAll('nav [data-t]')) { b.setAttribute('aria-selected', b.dataset.t === sekme); $('t-' + b.dataset.t).hidden = b.dataset.t !== sekme; }
    $('poz').innerHTML = Object.keys(S.pos).sort((a, b) => E.value(S, b, {}) - E.value(S, a, {})).map(s => { const o = S.pos[s], x = E.value(S, s, {}), g = x - o.basis; return `<div class="row"><div><h3>${ad(s)}</h3><span class="soft">${esc(E.person(o.by).n)}, ${saat(o.at)}</span></div><div class="r"><b>${usd(x)}</b><div class="soft ${renk(g)}">${fark(g)} (${yuz(g / o.basis * 100, 1)})</div></div>${tlSatir(s)}</div>`; }).join('') + `<div class="row"><h3>Nakit</h3><b>${usd(S.cash)}</b></div>`;
    $('sart').innerHTML = `<p style="font-size:30px;font-weight:800;margin-top:6px">${sart.filter(x => x[1]).length} / ${sart.length}</p>` + sart.map(x => `<div class="row"><b>${esc(x[0])}</b><b class="${x[1] ? 'up' : 'dn'}">${x[1] ? 'Evet' : 'Hayır'}</b><span class="soft tam">${esc(x[2])}</span></div>`).join('');
    $('masa').innerHTML = Object.entries(E.DESKS).map(([i, m]) => { const x = E.deskValue(S, i, {}), l = E.deskLimit(S, i); return `<div class="row"><b>${m.n}</b><span>${usd(x)}</span><div class="bar tam"><i style="width:${Math.min(100, x / D * 100 / l * 100)}%"></i></div><span class="soft tam">Limit %${l}</span></div>`; }).join('');
    $('ekip').innerHTML = S.staff.map(w => { const p = E.person(w.id), acik = Object.keys(S.pos).filter(s => S.pos[s].by === w.id), t = w.pnl + acik.reduce((a, s) => a + E.value(S, s, {}) - S.pos[s].basis, 0); return `<div class="row"><div><h3>${esc(p.n)}</h3><span class="soft">${esc(E.DESKS[p.desk]?.n)}, ${esc(E.STRATS[p.strat]?.n)}</span></div><b class="${renk(t)}">${fark(t)}</b><span class="soft tam">${acik.length} açık pozisyon, ${w.n ? w.n + ' kapanan işlemin ' + w.w + ' tanesi kazançlı' : 'kapanan işlem yok'}</span></div>`; }).join('');
    $('ofis').innerHTML = E.OFFICES.map(o => `<div class="row"><div><h3>${o.n}</h3><span class="soft">${o.role}</span></div><span class="soft r">${S.offices.includes(o.id) ? 'Açık' : usd(o.at) + ' olunca'}</span></div>`).join('');
    $('kayit').innerHTML = S.log.slice(0, 80).map(e => `<div class="row"><div><h3>${e.s ? ad(e.s) + (e.k === 'al' ? ' alındı' : e.k === 'sat' ? ' satıldı' : '') : esc(e.x)}</h3><span class="soft">${e.s ? esc(E.person(e.by).n) + ', ' + esc(e.x) + '. ' : ''}${saat(e.t)}${e.tl ? `<br>${nf(e.q)} adet, ${nf(e.tl)} TL, kur ${nf(e.fx, 2)}` + (e.kur !== undefined ? `. Hisse ${fark(e.hisse)}, kur farkı ${fark(e.kur)}, makas ${fark(-(e.makas || 0))}` : '') : ''}</span></div><div class="r">${e.usd ? '<b>' + usd(e.usd) + '</b>' : ''}${e.pnl !== undefined ? `<div class="soft ${renk(e.pnl)}">${fark(e.pnl)}</div>` : ''}</div></div>`).join('');
    grafik();
  }
  function grafik() {
    const el = $('grafik'), W = el.clientWidth, H = 190; if (!S || !W) return; const P = S.eq, n = P.map(p => p[1]).concat(S.start), pay = Math.max((Math.max(...n) - Math.min(...n)) * .12, 60), lo = Math.min(...n) - pay, hi = Math.max(...n) + pay, a = P[0][0], z = Math.max(P[P.length - 1][0], a + 1), son = P[P.length - 1];
    const x = t => 4 + (t - a) / (z - a) * (W - 14), y = v => 8 + (hi - v) / (hi - lo) * (H - 36), b = y(S.start); el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    el.innerHTML = `<line x1="0" x2="${W}" y1="${b}" y2="${b}" stroke="var(--soft)" stroke-dasharray="3 4"/><path d="M${P.map(p => x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join('L')}" fill="none" stroke="var(--red)" stroke-width="3" stroke-linejoin="round"/><circle cx="${x(son[0])}" cy="${y(son[1])}" r="5" fill="var(--red)"/><text x="0" y="${H - 4}" font-size="13" fill="var(--soft)">${saat(a)}</text><text x="${W}" y="${H - 4}" text-anchor="end" font-size="13" fill="var(--soft)">${saat(z)}</text>`;
  }
  $('gform').addEventListener('submit', async e => { e.preventDefault(); anahtar = $('anahtar').value.trim(); if (!anahtar) return; hata = ''; if (await cek()) { koy('anahtar', anahtar); $('anahtar').value = ''; try { navigator.storage?.persist?.(); } catch {} } else { anahtar = null; ciz(); } });
  document.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { sekme = b.dataset.t; ciz(); if (sekme === 'bot') bot(); } });
  $('yenile').addEventListener('click', () => { botZaman = 0; cek(); });
  let emin = 0; $('cik').addEventListener('click', () => { if (!emin) { $('cik').textContent = 'Emin misin?'; emin = setTimeout(() => { emin = 0; $('cik').textContent = 'Bu cihazın bağlantısını kaldır'; }, 4000); return; } koy('anahtar', null); koy('son', null); location.reload(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cek(); }); setInterval(() => { if (!document.hidden) cek(); }, 5 * 60e3);
  new ResizeObserver(grafik).observe($('grafik')); if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  ciz(); cek();
})();
