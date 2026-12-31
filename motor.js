// Şirket motoru: saf hesap, ekran ve ağ yok. Claude'daki şirket sayfasıyla aynı kurallar.
// Buluttaki farklar: fiyat başına süre (q.ttl) ve onaycı olmadığı için set.solo.
(function (root) {
  const H = 3600e3, DAY = 24 * H, MONTH = 30.4 * DAY, FEE = 0.001, MAKAS = 0.002, RESERVE = 0.10, THINK = 30 * 60e3;

  const DESKS = {
    kripto: { n: 'Kripto', off: 'sgp' },
    abd: { n: 'ABD hisseleri', off: 'nyc' },
    doviz: { n: 'Döviz ve emtia', off: 'ldn' },
    bist: { n: 'BIST', off: 'izm' },
    l4b: { n: 'L4KSU BIST', lim: 15 },
    l4k: { n: 'L4KSU Kripto', lim: 15 }
  };
  const ASSETS = [
    ['BTC', 'Bitcoin', 'kripto', 'bitcoin'], ['ETH', 'Ethereum', 'kripto', 'ethereum'], ['SOL', 'Solana', 'kripto', 'solana'],
    ['BNB', 'BNB', 'kripto', 'binancecoin'], ['XRP', 'XRP', 'kripto', 'ripple'],
    ['NVDA', 'NVIDIA', 'abd', 'nvidia-xstock'], ['AAPL', 'Apple', 'abd', 'apple-xstock'], ['TSLA', 'Tesla', 'abd', 'tesla-xstock'],
    ['MSFT', 'Microsoft', 'abd', 'microsoft-xstock'], ['GOOGL', 'Alphabet', 'abd', 'alphabet-xstock'], ['AMZN', 'Amazon', 'abd', 'amazon-xstock'],
    ['META', 'Meta', 'abd', 'meta-xstock'], ['SPY', 'S&P 500 fonu', 'abd', 'sp500-xstock'], ['QQQ', 'Nasdaq 100 fonu', 'abd', 'nasdaq-xstock'],
    ['EUR', 'Euro', 'doviz', 'euro-coin'], ['ALTIN', 'Altın, ons', 'doviz', 'tether-gold'], ['GUMUS', 'Gümüş, ons', 'doviz', 'kinesis-silver'],
    ['THYAO', 'Türk Hava Yolları', 'bist'], ['ASELS', 'Aselsan', 'bist'], ['GARAN', 'Garanti BBVA', 'bist'], ['AKBNK', 'Akbank', 'bist'],
    ['KCHOL', 'Koç Holding', 'bist'], ['TUPRS', 'Tüpraş', 'bist'], ['BIMAS', 'BİM', 'bist'], ['EREGL', 'Ereğli Demir Çelik', 'bist'],
    ['SISE', 'Şişecam', 'bist'], ['FROTO', 'Ford Otosan', 'bist']
  ].map(([s, n, d, id]) => ({ s, n, d, id }));
  const A = Object.fromEntries(ASSETS.map(a => [a.s, a]));
  const tlMi = s => A[s].d === 'bist' || A[s].d === 'l4b';
  // L4KSU çalışanlarının varlıkları ("SASA.L4") ayrı anahtar taşır; aynı hisse Ece'de de olabilir. S.ek ile saklanır.
  function ekle(ek) { for (const s in ek || {}) if (!A[s] && DESKS[ek[s].d]) { A[s] = { s, n: String(ek[s].n), d: ek[s].d, sen: s.endsWith('.SEN') }; ASSETS.push(A[s]); } }
  const IDS = ASSETS.filter(a => a.id).map(a => a.id).concat('bilira');

  const STRATS = {
    trend: { n: 'Trend takibi', t: 'Yükselişi yakalar, trend bozulunca çıkar' },
    tepki: { n: 'Ortalamaya dönüş', t: 'Aşırı düşeni alır, ortalamaya gelince satar' },
    kirilim: { n: 'Kırılım', t: 'Haftalık zirve aşılınca alır, dip kırılınca satar' },
    goreli: { n: 'Göreli güç', t: 'Endeksten güçlü hisseyi alır, zayıflayınca satar' },
    l4: { n: 'L4KSU kararları', t: 'L4KSU ne derse onu yapar' }
  };
  const PEOPLE = [
    ['deniz', 'Deniz Arman', 'kripto', 'trend', 140, 1], ['selin', 'Selin Koray', 'abd', 'kirilim', 140, 1],
    ['mert', 'Mert Olcay', 'doviz', 'tepki', 120, 1], ['ece', 'Ece Tunalı', 'bist', 'goreli', 120, 1],
    ['kaan', 'Kaan Bilgiç', 'kripto', 'tepki', 130], ['lara', 'Lara Winslow', 'abd', 'trend', 170], ['omer', 'Ömer Saygın', 'abd', 'tepki', 130],
    ['nora', 'Nora Feld', 'doviz', 'trend', 150], ['wei', 'Wei Lin Tan', 'kripto', 'kirilim', 160], ['theo', 'Theo Marsh', 'doviz', 'kirilim', 140]
  ].map(([id, n, desk, strat, wage, first]) => ({ id, n, desk, strat, wage, first: !!first })).concat([
    { id: 'l4b', n: 'L4KSU BIST', desk: 'l4b', strat: 'l4', wage: 0, yazilim: true },
    { id: 'l4k', n: 'L4KSU Kripto', desk: 'l4k', strat: 'l4', wage: 0, yazilim: true } ]);
  const OFFICES = [
    { id: 'ist', n: 'İstanbul', role: 'Genel merkez', at: 0, setup: 0, rent: 80, slots: 5, t: 'Şirketin kurulduğu ofis' },
    { id: 'izm', n: 'İzmir', role: 'BIST şubesi', at: 103000, setup: 800, rent: 60, slots: 1, desk: 'bist', t: 'BIST masasının limiti %25 yerine %35 olur' },
    { id: 'ldn', n: 'Londra', role: 'Döviz ve emtia ofisi', at: 106000, setup: 1500, rent: 120, slots: 2, desk: 'doviz', t: 'Döviz masasının limiti %25 yerine %35 olur' },
    { id: 'nyc', n: 'New York', role: 'ABD hisseleri ofisi', at: 112000, setup: 2500, rent: 160, slots: 2, desk: 'abd', t: 'ABD masasının limiti %25 yerine %35 olur' },
    { id: 'sgp', n: 'Singapur', role: 'Kripto ofisi', at: 120000, setup: 2500, rent: 150, slots: 2, desk: 'kripto', t: 'Kripto masasının limiti %25 yerine %35 olur' },
    { id: 'dxb', n: 'Dubai', role: 'Bölge merkezi', at: 150000, setup: 5000, rent: 250, slots: 3, t: 'Bütün masaların limiti 5 puan artar' }
  ];
  const STAGES = [[0, 'Kuruluş'], [110000, 'Büyüyen şirket'], [150000, 'Bölgesel şirket'], [250000, 'Uluslararası grup'], [500000, 'Küresel holding']];

  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const med = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
  // Az işlem gören varlıklarda tek noktalık sahte sıçramaları temizler.
  const clean = h => h.map((v, i) => { const m = med(h.slice(Math.max(0, i - 2), i + 3)); return Math.abs(v / m - 1) > 0.12 ? m : v; });

  function quotes(coins, coinAt, bist) {
    const Q = {}, by = Object.fromEntries((coins || []).map(c => [c.id, c]));
    const tryb = by.bilira && by.bilira.currentPrice, res = bist && bist.usdtry;
    // Piyasa kuru esastır; TRYB token'ı az işlem gördüğü için yalnızca kur 5 günden eskiyse kullanılır.
    const fx = res > 0 && (!(tryb > 0) || coinAt - (bist.fxAt || bist.at) < 5 * DAY) ? res : tryb > 0 ? 1 / tryb : null;
    for (const a of ASSETS) {
      if (a.id) {
        const c = by[a.id]; if (!c || !(c.currentPrice > 0)) continue;
        const h = clean((c.sparkline7d || []).filter(v => v > 0)), last = h.slice(-5);
        Q[a.s] = { p: c.currentPrice, ch: +c.priceChangePercentage24h || 0, h, at: coinAt, odd: last.length > 2 && Math.abs(c.currentPrice / med(last) - 1) > 0.2 };
      } else if (bist && bist.q && bist.q[a.s] && fx) {
        const b = bist.q[a.s];
        Q[a.s] = { p: b.p / fx, tl: b.p, ch: +b.c || 0, rel: (+b.c || 0) - ((bist.idx && bist.idx.c) || 0), h: [], at: bist.at };
      }
    }
    Q._fx = fx; return Q;
  }
  // BIST: dolar alış anındaki kurdan TL'ye çevrilir, hisse TL ile alınır (o.ctl = komisyon dahil TL maliyet),
  // satışta TL o günkü kurdan dolara döner. Her çevirmede döviz makası (MAKAS) kesilir; o.mk alışta ödenen makastır.
  // Dolar kârı = hisse kârı + kur farkı - makas.
  const tlEkle = (o, Q) => { if (o.ctl === undefined && Q._fx) o.ctl = o.basis * Q._fx; };
  function bistKar(S, s, Q) {
    const o = S.pos[s], fx = Q._fx || S.fx, tl = Q[s] && Q[s].tl || o.tl; if (!fx || !tl || o.ctl === undefined) return null;
    const deger = o.q * tl; return { adet: o.q, maliyet: o.ctl, deger, karTL: deger - o.ctl, hisse: (deger - o.ctl) / fx, kur: o.ctl / fx - (o.basis - (o.mk || 0)), makas: o.mk || 0, kurAlis: o.ctl / (o.basis - (o.mk || 0)), kurSimdi: fx };
  }
  const live = (s, Q, now) => { const q = Q[s]; return !!q && !q.odd && now - q.at < (q.ttl || (tlMi(s) ? DAY : 10 * 60e3)); };

  function found(name, Q, now) {
    return {
      v: 1, rev: 1, name, start: 100000, cash: 100000, foundedAt: now, lastCost: now, lastThink: 0, peak: 100000, realized: 0, fees: 0, opex: 0,
      offices: ['ist'], staff: PEOPLE.filter(p => p.first).map(p => ({ id: p.id, at: now, n: 0, w: 0, pnl: 0 })),
      pos: {}, pending: [], cool: {}, set: { auto: 5000, maxPos: 10, stop: 6, take: 12, run: true },
      base: { BTC: Q.BTC ? Q.BTC.p : null, SPY: Q.SPY ? Q.SPY.p : null }, eq: [[now, 100000]],
      log: [{ t: now, k: 'sirket', x: name + ' 100.000 $ sermayeyle kuruldu.' }]
    };
  }
  const price = (S, s, Q) => Q[s] ? Q[s].p : S.pos[s] ? S.pos[s].last || S.pos[s].basis / S.pos[s].q : 0;
  const value = (S, s, Q) => S.pos[s] ? S.pos[s].q * price(S, s, Q) : 0;
  const equity = (S, Q) => S.cash + Object.keys(S.pos).reduce((t, s) => t + value(S, s, Q), 0);
  const deskValue = (S, d, Q) => Object.keys(S.pos).reduce((t, s) => t + (A[s].d === d ? value(S, s, Q) : 0), 0);
  const deskLimit = (S, d) => DESKS[d].lim || 25 + (S.offices.includes(DESKS[d].off) ? 10 : 0) + (S.offices.includes('dxb') ? 5 : 0);
  const slots = S => OFFICES.filter(o => S.offices.includes(o.id)).reduce((t, o) => t + o.slots, 0);
  const monthly = S => S.staff.reduce((t, x) => t + person(x.id).wage, 0) + OFFICES.filter(o => S.offices.includes(o.id)).reduce((t, o) => t + o.rent, 0);
  const person = id => PEOPLE.find(p => p.id === id) || { id, n: id === 'sen' ? 'Sen' : id === 'risk' ? 'Risk kuralı' : 'Merkez', wage: 0 };
  const stage = S => STAGES.filter(x => S.peak >= x[0]).pop()[1];
  const note = (S, e) => { S.log.unshift(e); if (S.log.length > 300) S.log.length = 300; };

  function check(S, s, side, usd, Q, now) {
    if (!A[s]) return 'Bu varlık listede yok.';
    if (!live(s, Q, now)) return tlMi(s) ? 'BIST kapalı ya da fiyatı eski.' : 'Bu varlığın canlı fiyatı şu an yok.';
    if (!(usd >= 50)) return 'En küçük işlem 50 $.';
    if (side === 'sat') return S.pos[s] ? null : 'Şirkette bu varlık yok.';
    if (tlMi(s) && usd < Q[s].p) return 'Bu tutar bir hisse almaya yetmiyor.';
    const E = equity(S, Q), room = x => Math.max(0, Math.floor(x)).toLocaleString('tr-TR') + ' $';
    const cash = (S.cash - E * RESERVE) / (1 + FEE), pos = E * S.set.maxPos / 100 - value(S, s, Q), desk = E * deskLimit(S, A[s].d) / 100 - deskValue(S, A[s].d, Q);
    if (usd > cash + 0.01) return 'Kasada %10 nakit kalmalı. En fazla ' + room(cash) + ' alınabilir.';
    if (usd > pos + 0.01) return 'Tek varlık limiti %' + S.set.maxPos + '. En fazla ' + room(pos) + ' alınabilir.';
    if (usd > desk + 0.01) return DESKS[A[s].d].n + ' masasının limiti %' + deskLimit(S, A[s].d) + '. En fazla ' + room(desk) + ' alınabilir.';
    return null;
  }
  function exec(S, s, side, usd, by, why, Q, now) {
    const p = Q[s].p, bist = tlMi(s), fx = Q._fx;
    if (bist && S.pos[s]) tlEkle(S.pos[s], Q);
    if (side === 'al') {
      let q = usd / p; if (bist) { q = Math.floor(q + 1e-9); if (q < 1) return; usd = q * p; } // BIST'te tam adet
      const mk = bist ? usd * (1 + FEE) * MAKAS : 0, cost = usd * (1 + FEE) + mk, o = S.pos[s];
      S.cash -= cost; S.fees += usd * FEE;
      if (o) { o.q += q; o.basis += cost; o.last = p; } else S.pos[s] = { q, basis: cost, by, at: now, last: p };
      const e = { t: now, k: 'al', s, usd, p, by, x: why };
      if (bist) { S.pos[s].ctl = (S.pos[s].ctl || 0) + (cost - mk) * fx; S.pos[s].mk = (S.pos[s].mk || 0) + mk; S.makas = (S.makas || 0) + mk; S.pos[s].tl = Q[s].tl; Object.assign(e, { q, tl: usd * fx, ptl: Q[s].tl, fx, makas: mk }); }
      note(S, e); return;
    }
    const o = S.pos[s]; let q = Math.min(o.q, usd / p); if (q > o.q * 0.98) q = o.q;
    const gross = q * p, brut = gross * (1 - FEE), smk = bist ? brut * MAKAS : 0, net = brut - smk, part = o.basis * q / o.q, pnl = net - part;
    S.cash += net; S.fees += gross * FEE; S.realized += pnl;
    const w = o.by === 'sen' ? (S.sen = S.sen || { n: 0, w: 0, pnl: 0 }) : S.staff.find(x => x.id === o.by); if (w) { w.n++; w.pnl += pnl; if (pnl > 0) w.w++; }
    const e = { t: now, k: 'sat', s, usd: gross, p, by, pnl, x: why };
    if (bist) {
      const c = o.ctl * q / o.q, amk = (o.mk || 0) * q / o.q, kur = c / fx - (part - amk), makas = amk + smk; S.kur = (S.kur || 0) + kur; S.makas = (S.makas || 0) + smk;
      Object.assign(e, { q, tl: gross * fx, ptl: Q[s].tl, fx, karTL: brut * fx - c, hisse: brut - c / fx, kur, makas }); o.ctl -= c; o.mk = (o.mk || 0) - amk;
    }
    if (q === o.q) { delete S.pos[s]; S.cool[s] = now + 6 * H; } else { o.q -= q; o.basis -= part; }
    note(S, e);
  }

  function signal(strat, q) {
    const n2 = x => x.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
    if (strat === 'l4') return q.l4 || {};
    if (strat === 'goreli') return { buy: q.rel > 0.4 && q.ch > -1.5, sell: q.rel < -1, k: Math.min(1, 0.35 + q.rel / 4), x: 'Endeksten ' + n2(Math.abs(q.rel)) + ' puan ' + (q.rel >= 0 ? 'güçlü' : 'zayıf') };
    const h = q.h; if (h.length < 40) return { k: 0 };
    const m = mean(h), sd = Math.sqrt(mean(h.map(v => (v - m) ** 2))) || 1e-9;
    if (strat === 'trend') { const a = mean(h.slice(-8)), b = mean(h.slice(-24)), g = (a - b) / sd; return { buy: g > 0.45 && q.p > a, sell: q.p < b, k: Math.min(1, 0.3 + g / 3), x: q.p < b ? 'Fiyat 3,5 günlük ortalamanın altına indi' : 'Kısa ortalama uzun ortalamanın üstünde' }; }
    if (strat === 'tepki') { const z = (q.p - m) / sd; return { buy: z < -1.2, sell: z > 0.4, k: Math.min(1, 0.3 + (-z - 1.2) / 2.5), x: 'Fiyat haftalık ortalamadan ' + n2(Math.abs(z)) + ' standart sapma ' + (z < 0 ? 'aşağıda' : 'yukarıda') }; }
    const hi = Math.max(...h.slice(4, -3)), lo = Math.min(...h.slice(-13, -1)); return { buy: q.p > hi, sell: q.p < lo, k: Math.min(1, 0.4 + (q.p / hi - 1) * 25), x: q.p < lo ? 'Son iki günün dibi kırıldı' : 'Haftanın zirvesi aşıldı' };
  }

  // Sürekli çalışan şirkette (set.canli) tek bir hatalı ya da anlık fiyat işlem açtırmaz: koşul 'sure' boyunca sürmeli.
  function surdu(S, k, var_, sure, now) {
    if (!S.set.canli) return var_; S.on = S.on || {};
    if (!var_) { delete S.on[k]; return false; }
    if (!S.on[k]) S.on[k] = now; return now - S.on[k] >= sure;
  }
  // Zarar kes / kâr al: her fiyat güncellemesinde, onay beklemeden.
  function guard(S, Q, now) {
    let n = 0;
    for (const s of Object.keys(S.pos)) {
      if (!live(s, Q, now)) continue;
      const o = S.pos[s]; if (tlMi(s)) tlEkle(o, Q);
      // BIST'te sınırlar hissenin TL fiyatına bakar, kur hareketi satış tetiklemez.
      const r = ((tlMi(s) ? o.q * Q[s].tl / o.ctl : value(S, s, Q) / o.basis) - 1) * 100;
      const x = o.stop && (tlMi(s) ? Q[s].tl : Q[s].p) <= o.stop ? 'Maliyet stopu: L4KSU tablosundan düşen hisse alış maliyetine indi' : r <= -S.set.stop ? 'Zarar kes: %' + S.set.stop + ' sınırı aşıldı' : r >= S.set.take ? 'Kâr al: %' + S.set.take + ' hedefine ulaşıldı' : null;
      if (surdu(S, 'g' + s, !!x, 50e3, now)) { exec(S, s, 'sat', Infinity, 'risk', x, Q, now); S.pending = S.pending.filter(p => p.s !== s); n++; }
    }
    return n;
  }
  function costs(S, now) {
    const c = monthly(S) * Math.max(0, now - S.lastCost) / MONTH; S.lastCost = now; S.cash -= c; S.opex += c;
  }
  function mark(S, Q, now) {
    for (const s in S.pos) if (Q[s]) S.pos[s].last = Q[s].p;
    if (Q._fx) S.fx = Q._fx;
    for (const s in S.pos) if (tlMi(s)) { tlEkle(S.pos[s], Q); if (Q[s] && Q[s].tl) S.pos[s].tl = Q[s].tl; }
    const E = equity(S, Q); S.peak = Math.max(S.peak, E); const nokta = [now, Math.round(E * 100) / 100];
    if (S.set.canli) {
      // 10 dakikada bir nokta; 2 günden eskiler saatte, 7 günden eskiler 6 saatte bire seyrelir.
      const son = S.eq[S.eq.length - 1], dil = t => { const y = now - t, a = y > 7 * DAY ? 6 * H : y > 2 * DAY ? H : 10 * 60e3; return a + ':' + Math.floor(t / a); };
      if (S.eq.length > 1 && dil(son[0]) === dil(now)) S.eq[S.eq.length - 1] = nokta; else { S.eq.push(nokta); S.eq = S.eq.filter((p, i, d) => i === 0 || i === d.length - 1 || dil(p[0]) !== dil(d[i + 1][0])); }
      return;
    }
    S.eq.push(nokta);
    if (S.eq.length > 400) S.eq = S.eq.filter((_, i) => i === 0 || i > 200 || i % 2);
  }
  const ready = (S, Q) => Object.keys(S.pos).every(s => Q[s]) && !!Q.BTC;

  function think(S, Q, now) {
    costs(S, now); S.lastThink = now;
    S.pending = S.pending.filter(p => { if (p.exp > now) return true; note(S, { t: now, k: 'iptal', s: p.s, by: p.by, x: 'Öneri 24 saatte onaylanmadı, düştü' }); return false; });
    for (const s in S.cool) if (S.cool[s] < now) delete S.cool[s];
    if (S.set.run) for (const w of S.staff) {
      const P = person(w.id), busy = s => S.pending.some(p => p.s === s);
      const go = (s, side, usd, x) => {
        // Bulutta onaylayacak kimse yok: alış onaysız sınıra küçültülür, satış risk azalttığı için tam yapılır.
        if (S.set.solo) exec(S, s, side, side === 'al' ? Math.min(usd, S.set.auto) : usd, w.id, x, Q, now);
        else if (usd <= S.set.auto) exec(S, s, side, usd, w.id, x, Q, now);
        else S.pending.push({ id: w.id + '-' + s + '-' + now, s, side, usd: Math.round(usd), by: w.id, x, at: now, exp: now + DAY });
      };
      for (const s of Object.keys(S.pos)) {
        if (S.pos[s].by !== w.id || busy(s) || !live(s, Q, now) || now - S.pos[s].at < 4 * H) continue;
        const g = signal(P.strat, Q[s]); if (surdu(S, 's' + s, !!g.sell, 110e3, now)) go(s, 'sat', value(S, s, Q), g.x);
      }
      if (S.dur && (S.dur.hepsi || S.dur[w.id])) continue; // sahibi "yeni alım yapma" dedi; satışlar sürer
      const c = ASSETS.filter(a => a.d === P.desk && !a.sen && !S.pos[a.s] && !busy(a.s) && !S.cool[a.s] && live(a.s, Q, now))
        .map(a => ({ s: a.s, g: signal(P.strat, Q[a.s]) })).filter(z => surdu(S, 'a' + z.s, !!z.g.buy, 110e3, now)).sort((a, b) => (b.g.sira ?? b.g.k) - (a.g.sira ?? a.g.k))[0];
      if (!c || S.set.canli && now - (w.son || 0) < 10 * 60e3) continue; // çalışan başına 10 dakikada en çok bir alış
      const usd = Math.round(equity(S, Q) * S.set.maxPos / 100 * Math.max(0.3, c.g.k) / 100) * 100;
      const waiting = S.pending.filter(p => p.side === 'al'), ghost = waiting.reduce((t, p) => t + p.usd, 0), gd = waiting.filter(p => A[p.s].d === P.desk).reduce((t, p) => t + p.usd, 0);
      const E = equity(S, Q);
      if (S.cash - ghost - usd < E * RESERVE || deskValue(S, P.desk, Q) + gd + usd > E * deskLimit(S, P.desk) / 100) continue;
      if (!check(S, c.s, 'al', usd, Q, now)) { go(c.s, 'al', usd, c.g.x); if (S.set.canli) w.son = now; }
    }
    mark(S, Q, now);
  }
  // ---- Sahibin talimatları. Alışlar "THYAO.SEN" gibi ayrı anahtarla tutulur; ekibin başarısına karışmaz, stratejiler onu satmaz.
  // tur: al (s, usd, kosul) | sat (s, oran, kosul) | bosalt | dur | devam.   kosul: { yon: 'alti'|'ustu', p } BIST'te TL, diğerlerinde $.
  const KRIPTO = [['NEAR', 'NEAR'], ['ADA', 'Cardano'], ['DOGE', 'Dogecoin'], ['AVAX', 'Avalanche'], ['LINK', 'Chainlink'], ['DOT', 'Polkadot'], ['TRX', 'TRON']];
  function evren(S, desk) { // çalışanın masasında talimatla alınabilecekler
    const v = ASSETS.filter(a => a.d === desk && !a.sen).map(a => [a.s, a.n]), ek = desk === 'kripto' ? KRIPTO : desk === 'bist' ? (S.hisseler || []).map(s => [s, s]) : [];
    return v.concat(ek.filter(x => !v.some(y => y[0] === x[0])));
  }
  const onun = (S, id) => Object.keys(S.pos).filter(s => id === 'hepsi' || S.pos[s].by === id || S.pos[s].ta === id);
  const senKar = (S, Q) => (S.sen ? S.sen.pnl : 0) + Object.keys(S.pos).filter(s => S.pos[s].by === 'sen').reduce((t, s) => t + value(S, s, Q) - S.pos[s].basis, 0);
  function talimatEkle(S, g, now) {
    S.talimat = S.talimat || []; if (!g || typeof g !== 'object' || !/^[\w-]{8,64}$/.test(g.id || '')) return 'Talimat okunamadı.';
    if (S.talimat.some(x => x.id === g.id)) return null; // aynı talimat iki kez gelirse bir kez işlenir
    if (S.talimat.filter(x => x.durum === 'bekliyor').length >= 20) return 'En fazla 20 bekleyen talimat olabilir.';
    const w = S.staff.find(x => x.id === g.kim), toplu = ['bosalt', 'dur', 'devam'].includes(g.tur); if (!w && !(toplu && g.kim === 'hepsi')) return 'Çalışan bulunamadı.';
    const y = { id: g.id, t: now, kim: g.kim, tur: g.tur, durum: 'bekliyor', not: 'Sırada', bitis: now + 30 * DAY };
    if (g.tur === 'al') {
      const P = person(g.kim); if (P.yazilim) return P.n + ' yalnızca L4KSU kararıyla alır. Alış talimatını başka bir çalışana ver.';
      const v = evren(S, P.desk).find(x => x[0] === g.s); if (!v) return 'Bu varlık ' + P.n + ' adlı çalışanın masasında yok.';
      if (!(g.usd >= 50) || !(g.usd <= 1e6)) return 'Tutar en az 50 $ olmalı.';
      y.s = g.s + '.SEN'; y.usd = +g.usd; S.ek = { ...S.ek, [y.s]: { n: v[1] + ' (talimat)', d: P.desk } }; ekle(S.ek);
    } else if (g.tur === 'sat') {
      if (!onun(S, g.kim).includes(g.s)) return 'Bu çalışanda böyle bir pozisyon yok.';
      if (!(g.oran > 0 && g.oran <= 1)) return 'Satış oranı okunamadı.'; y.s = g.s; y.oran = +g.oran;
    } else if (!toplu) return 'Talimat türü bilinmiyor.';
    if (g.kosul && !toplu) { if (!['alti', 'ustu'].includes(g.kosul.yon) || !(g.kosul.p > 0)) return 'Fiyat koşulu okunamadı.'; y.kosul = { yon: g.kosul.yon, p: +g.kosul.p }; }
    S.talimat.unshift(y); const biten = S.talimat.filter(x => x.durum !== 'bekliyor').slice(40); S.talimat = S.talimat.filter(x => !biten.includes(x)); return null;
  }
  function talimatIptal(S, id) { const g = (S.talimat || []).find(x => x.id === id && x.durum === 'bekliyor'); if (!g) return 'Bu talimat artık beklemiyor.'; g.durum = 'iptal'; g.not = 'İptal ettin'; return null; }
  function talimatlar(S, Q, now) {
    for (const g of (S.talimat || []).filter(x => x.durum === 'bekliyor').reverse()) {
      const bitti = (d, n) => { g.durum = d; g.not = n; g.bitti = now; }, ad = id => id === 'hepsi' ? 'Bütün ekip' : person(id).n;
      if (now > g.bitis) { bitti('olmadi', '30 günde gerçekleşmedi, düştü'); continue; }
      const kapali = s => tlMi(s) ? 'BIST kapalı ya da fiyatı eski' : A[s] && A[s].d === 'abd' ? 'ABD borsası kapalı ya da fiyatı eski' : 'Güncel fiyat bekleniyor';
      const sat = (s, oran, x) => { exec(S, s, 'sat', oran >= 1 ? Infinity : value(S, s, Q) * oran, 'sen', x, Q, now); S.log[0].ta = g.kim; };
      if (g.tur === 'dur' || g.tur === 'devam') {
        S.dur = S.dur || {}; if (g.tur === 'dur') S.dur[g.kim] = now; else if (g.kim === 'hepsi') S.dur = {}; else delete S.dur[g.kim];
        const x = ad(g.kim) + (g.tur === 'dur' ? ' yeni alımı durdurdu.' : ' yeniden alım yapabilir.'); note(S, { t: now, k: 'sirket', x: 'Talimatın: ' + x });
        bitti('yapildi', g.tur === 'devam' && g.kim !== 'hepsi' && S.dur.hepsi ? 'Bütün ekip durdurulmuş, önce onu kaldır' : x); continue;
      }
      if (g.tur === 'bosalt') {
        S.dur = S.dur || {}; if (!S.dur[g.kim]) S.dur[g.kim] = now; // satıp hemen geri almasın
        const L = onun(S, g.kim), acik = L.filter(s => live(s, Q, now)); for (const s of acik) sat(s, 1, 'Talimatın: her şeyi sat');
        g.n = (g.n || 0) + acik.length; if (L.length === acik.length) bitti('yapildi', g.n + ' pozisyon satıldı, yeni alım durduruldu'); else g.not = L.filter(s => !acik.includes(s)).map(s => A[s].n).join(', ') + ': piyasa açılınca satılacak'; continue;
      }
      if (g.tur === 'sat' && !S.pos[g.s]) { bitti('olmadi', 'Bu pozisyon artık yok'); continue; }
      if (!live(g.s, Q, now)) { g.not = kapali(g.s) + ', bekliyor'; continue; }
      const f = tlMi(g.s) ? Q[g.s].tl : Q[g.s].p;
      if (g.kosul && !(g.kosul.yon === 'alti' ? f <= g.kosul.p : f >= g.kosul.p)) { g.not = 'Fiyat koşulu bekleniyor'; continue; }
      if (g.tur === 'sat') { sat(g.s, g.oran, 'Talimatın' + (g.oran < 1 ? ': %' + Math.round(g.oran * 100) + ' sat' : ': sat')); bitti('yapildi', 'Satıldı'); continue; }
      const e = check(S, g.s, 'al', g.usd, Q, now); if (e) { bitti('olmadi', e); continue; }
      exec(S, g.s, 'al', g.usd, 'sen', 'Talimatın', Q, now); S.log[0].ta = g.kim; S.pos[g.s].ta = g.kim; bitti('yapildi', 'Alındı');
    }
  }
  function decide(S, id, ok, Q, now) {
    const p = S.pending.find(x => x.id === id); if (!p) return 'Bu öneri artık yok.';
    if (ok) { const usd = p.side === 'sat' ? value(S, p.s, Q) : p.usd, e = check(S, p.s, p.side, usd, Q, now); if (e) return e; exec(S, p.s, p.side, usd, p.by, p.x + ' (onayladın)', Q, now); }
    else { S.cool[p.s] = now + 12 * H; note(S, { t: now, k: 'iptal', s: p.s, by: p.by, x: 'Öneriyi reddettin' }); }
    S.pending = S.pending.filter(x => x.id !== id); return null;
  }
  function hire(S, id, now) {
    if (S.staff.some(x => x.id === id)) return 'Zaten çalışıyor.'; if (S.staff.filter(x => !person(x.id).yazilim).length >= slots(S)) return 'Boş masa yok. Yeni şube aç.';
    costs(S, now); S.staff.push({ id, at: now, n: 0, w: 0, pnl: 0 }); note(S, { t: now, k: 'sirket', x: person(id).n + ' işe alındı.' }); return null;
  }
  function fire(S, id, now) {
    costs(S, now); S.staff = S.staff.filter(x => x.id !== id); S.pending = S.pending.filter(p => p.by !== id);
    for (const s in S.pos) if (S.pos[s].by === id) S.pos[s].by = 'merkez'; note(S, { t: now, k: 'sirket', x: person(id).n + ' işten ayrıldı.' });
  }
  function open(S, id, now) {
    const o = OFFICES.find(x => x.id === id); if (S.offices.includes(id)) return 'Bu ofis açık.';
    if (S.peak < o.at) return 'Şirket değeri henüz yeterli değil.'; if (S.cash < o.setup * 2) return 'Kasadaki nakit yetersiz.';
    costs(S, now); S.cash -= o.setup; S.opex += o.setup; S.offices.push(id); note(S, { t: now, k: 'sirket', x: o.n + ' ofisi açıldı.' }); return null;
  }
  // Satır başına "THYAO 337,25 -0,88". Yüzde yazılmazsa önceki fiyata göre hesaplanır.
  function parseBist(text, old, now) {
    const num = t => { t = t.replace(/[%₺]/g, ''); return parseFloat(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); };
    const q = { ...(old && old.q) }; let kur = (old && old.usdtry) || null, fxAt = (old && (old.fxAt || old.at)) || 0, idx = (old && old.idx) || { p: 0, c: 0 }; const got = [];
    for (const l of text.split('\n')) {
      const t = l.trim().split(/[\s;]+/); if (t.length < 2) continue; const s = t[0].toUpperCase(), p = num(t[1]); if (!(p > 0)) continue;
      if (s === 'USDTRY') { kur = p; fxAt = now; continue; }
      const prev = s === 'XU100' ? idx.p : q[s] && q[s].p, c = t[2] !== undefined && !isNaN(num(t[2])) ? num(t[2]) : prev ? (p / prev - 1) * 100 : 0;
      if (s === 'XU100') { idx = { p, c }; got.push(s); } else if (A[s] && tlMi(s)) { q[s] = { p, c }; got.push(s); }
    }
    // Eksik satırlar eski fiyatla kalmasın: yalnızca girilenler geçerli.
    const only = Object.fromEntries(Object.entries(q).filter(([s]) => got.includes(s)));
    return got.length ? { got, doc: { at: now, src: 'Elle girildi', usdtry: kur, fxAt, idx, q: only } } : { got };
  }
  root.Engine = { DESKS, ASSETS, A, IDS, STRATS, PEOPLE, OFFICES, STAGES, THINK, ekle, tlMi, quotes, live, bistKar, found, price, value, equity, deskValue, deskLimit, slots, monthly, person, stage, check, exec, signal, evren, onun, senKar, talimatEkle, talimatIptal, talimatlar, guard, think, mark, ready, decide, hire, fire, open, parseBist };
})(typeof window === 'undefined' ? globalThis : window);
