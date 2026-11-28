/* ============================================================
   features.js - fitur v3: pencarian member, batalkan stamp, notifikasi,
   analitik admin, kampanye, audit, ekspor CSV, Google login, PWA.
   Dimuat setelah data.js; membungkus fungsi UI yang sudah ada.
   ============================================================ */
const X = {
  id: {
    navAu: 'Audit', stampN: n => `Stamp ke-${n}!`,
    nfTitle: 'Notifikasi', nfEmpty: 'Belum ada notifikasi.',
    nfStamp: n => `Stamp ke-${n} masuk!`, nfStampB: 'Terima kasih sudah mampir. Terus kumpulkan stamp-nya!',
    nfReward: r => `Reward terbuka: ${r}`, nfRewardB: 'Tunjukkan kartumu ke kasir untuk menukarnya.',
    srchHint: 'atau cari nama / ID member', srchPh: 'Ketik nama atau ID (min. 2 huruf)',
    lastStamps: 'Stamp terakhir', voidBtn: 'Batalkan', voidTitle: 'Batalkan stamp?',
    voidDesc: 'Stamp dikurangi dan tercatat di log audit. Hanya stamp terakhir yang bisa dibatalkan.',
    voidReason: 'Alasan (mis. salah input)', voidOk: 'Stamp dibatalkan',
    scanFirst: 'Scan QR member dulu untuk menukar reward.',
    scanReq: 'Wajib scan QR untuk tukar reward', scanReqSub: 'Mencegah reward ditukar tanpa kartu member.',
    stOverview: 'Ringkasan', inactiveLbl: 'Member tidak aktif (30 hari)', manualLbl: 'Stamp tanpa scan',
    hoursT: 'Jam ramai (stamp per jam)', branchT: 'Stamp per cabang', topRw: 'Reward paling sering ditukar',
    bcT: 'Kirim kampanye', bcTitlePh: 'Judul pesan', bcBodyPh: 'Isi pesan', bcAll: 'Semua member', bcIn: 'Member tidak aktif 30 hari',
    bcSend: 'Kirim', bcSent: n => `Terkirim ke ${n} member ✓`, csvBtn: 'Ekspor transaksi (CSV)', csvDone: 'File CSV diunduh',
    auT: 'Log audit', auEmpty: 'Belum ada catatan.', mbPrev: 'Sebelumnya', mbNext: 'Berikutnya',
    instT: 'Pasang aplikasi', instSub: 'Buka Teazzi langsung dari layar utama.', instBtn: 'Pasang',
    instIos: 'Di iPhone: ketuk tombol Bagikan lalu pilih Tambah ke Layar Utama.',
    gLogin: 'Lanjutkan dengan Google', orLbl: 'atau', bdT: 'Lengkapi profil', bdSub: 'Pilih bulan lahir untuk hadiah ulang tahun (hanya sekali).', bdSave: 'Simpan'
  },
  en: {
    navAu: 'Audit', stampN: n => `Stamp #${n}!`,
    nfTitle: 'Notifications', nfEmpty: 'No notifications yet.',
    nfStamp: n => `Stamp #${n} added!`, nfStampB: 'Thanks for visiting. Keep collecting stamps!',
    nfReward: r => `Reward unlocked: ${r}`, nfRewardB: 'Show your card at the counter to redeem it.',
    srchHint: 'or search member name / ID', srchPh: 'Type name or ID (min. 2 chars)',
    lastStamps: 'Latest stamps', voidBtn: 'Void', voidTitle: 'Void this stamp?',
    voidDesc: 'The stamp is removed and logged in the audit trail. Only the latest stamp can be voided.',
    voidReason: 'Reason (e.g. wrong entry)', voidOk: 'Stamp voided',
    scanFirst: 'Scan the member QR first to redeem rewards.',
    scanReq: 'Require QR scan to redeem', scanReqSub: 'Prevents redeeming without the member card.',
    stOverview: 'Overview', inactiveLbl: 'Inactive members (30 days)', manualLbl: 'Stamps without scan',
    hoursT: 'Peak hours (stamps per hour)', branchT: 'Stamps per branch', topRw: 'Most redeemed rewards',
    bcT: 'Send campaign', bcTitlePh: 'Message title', bcBodyPh: 'Message', bcAll: 'All members', bcIn: 'Members inactive 30 days',
    bcSend: 'Send', bcSent: n => `Sent to ${n} members ✓`, csvBtn: 'Export transactions (CSV)', csvDone: 'CSV downloaded',
    auT: 'Audit log', auEmpty: 'No records yet.', mbPrev: 'Previous', mbNext: 'Next',
    instT: 'Install app', instSub: 'Open Teazzi straight from your home screen.', instBtn: 'Install',
    instIos: 'On iPhone: tap Share, then Add to Home Screen.',
    gLogin: 'Continue with Google', orLbl: 'or', bdT: 'Complete your profile', bdSub: 'Pick your birth month for the birthday reward (one time only).', bdSave: 'Save'
  }
};
Object.keys(X).forEach(l => Object.assign(I18N[l], X[l]));
NAVS.admin.push(['au', ICONS.clock, 'navAu']);

const debounce = (f, ms) => { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => f(...a), ms); }; };
const bellI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';

/* ---------- PWA ---------- */
let _dip = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); _dip = e; if (me() && tab == 'me') { quiet = 1; render(); } });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
async function installApp() { if (!_dip) return; _dip.prompt(); await _dip.userChoice; _dip = null; quiet = 1; render(); }
function installCard() {
  if (isStandalone()) return '';
  const ios = /iphone|ipad/i.test(navigator.userAgent);
  if (!_dip && !ios) return '';
  return `<div class="gl card row"><div><h3>${t('instT')}</h3><p class="m">${_dip ? t('instSub') : t('instIos')}</p></div>${_dip ? `<button class="btn s" onclick="installApp()">${t('instBtn')}</button>` : ''}</div>`;
}

/* ---------- LOGIN: Google ---------- */
async function googleLogin() {
  if (!sb) return fail(t('errCfg'));
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } });
  if (error) toast(errMsg(error));
}
const _login = login;
login = function () {
  _login();
  const f = $('#fm');
  if (f) f.insertAdjacentHTML('afterend', `<p class="m c" style="margin:14px 0 8px">${t('orLbl')}</p><button type="button" class="chip" style="width:100%;justify-content:center;padding:13px" onclick="googleLogin()"><b style="color:#4285f4;margin-right:8px">G</b>${t('gLogin')}</button>`);
};

/* ---------- PELANGGAN: notifikasi, profil, install ---------- */
function nfText(n) {
  if (n.kind == 'stamp') return [t('nfStamp', n.n), t('nfStampB')];
  if (n.kind == 'reward') return [t('nfReward', n.txt), t('nfRewardB')];
  return [esc(n.title), esc(n.body)];
}
function openNotifs() {
  const L = S.notifs || [];
  const o = openModal(`<h3 style="font-size:18px;margin-bottom:10px">${t('nfTitle')}</h3>
    <div style="max-height:55vh;overflow:auto">${L.length ? L.map(n => { const [a, b] = nfText(n); return `<div class="ln" style="align-items:flex-start"><div><b style="font-size:13px">${a}</b><div class="m" style="margin-top:2px">${b}</div><div class="m" style="font-size:11px;margin-top:2px">${fmt(n.t)}</div></div>${n.read ? '' : '<span class="pill rd">•</span>'}</div>`; }).join('') : `<p class="m">${t('nfEmpty')}</p>`}</div>
    <button class="btn" style="margin-top:12px" id="nfX">${t('close')}</button>`);
  $('#nfX').onclick = () => closeModal(o);
  if (L.some(n => !n.read)) { sb.rpc('read_notifications'); L.forEach(n => n.read = true); document.querySelectorAll('.bell .dot').forEach(d => d.remove()); }
}
async function saveBirth() {
  const v = +$('#bmSel').value;
  if (!(v >= 1 && v <= 12)) return toast(t('bmReq'));
  const { error } = await sb.rpc('set_birth_month', { p_m: v });
  if (error) return toast(errMsg(error));
  await load(); quiet = 1; render();
}
const _customer = customer;
customer = function () {
  _customer();
  const u = me();
  if (tab == 'home') {
    const hd = $('.hd'), un = (S.notifs || []).filter(n => !n.read).length;
    if (hd) {
      const b = document.createElement('button');
      b.className = 'bell'; b.setAttribute('aria-label', t('nfTitle')); b.onclick = openNotifs;
      b.innerHTML = bellI + (un ? `<i class="dot">${un > 9 ? '9+' : un}</i>` : '');
      const av = hd.querySelector('.av'); if (av) av.before(b);
      if (!u.bday) hd.insertAdjacentHTML('afterend', `<div class="gl card"><h3>${t('bdT')}</h3><p class="m" style="margin:4px 0 10px">${t('bdSub')}</p><div class="row" style="gap:8px"><select id="bmSel" style="flex:1">${MONTHS[lang].map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}</select><button class="btn s" onclick="saveBirth()">${t('bdSave')}</button></div></div>`);
    }
  }
  if (tab == 'me') { const so = app.lastElementChild; const c = installCard(); if (so && c) so.insertAdjacentHTML('beforebegin', c); }
};

/* ---------- STAFF: cari member, batalkan stamp ---------- */
async function lookup(code) {
  const { data, error } = await sb.rpc('lookup_member', { p_code: code });
  if (error || !data) return null;
  const m = mapP(data.profile, (data.vouchers || []));
  m.scanned = data.scanned;
  m.recent = (data.recent || []).map(x => ({ id: x.id, receipt: x.receipt, t: new Date(x.created_at).getTime() }));
  return m;
}
let _fq = 0;
async function findMembers(q) {
  const my = ++_fq;
  let found = [];
  if (q.length >= 2) { const r = await sb.rpc('search_members', { p_q: q, p_off: 0 }); found = (r.data || []).map(x => ({ id: x.member_code, name: x.name })); }
  const ex = found.find(x => x.id == q.toUpperCase());
  const sel = ex ? await lookup(ex.id) : null;
  if (my !== _fq) return;
  S.found = found; S.sel = sel;
  const el = $('#sid'), pos = el ? el.selectionStart : 0;
  quiet = 1; render();
  const n = $('#sid'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} }
}
const findDebounced = debounce(findMembers, 280);
async function pickMember(code, focusRc) {
  selId = code; S.sel = await lookup(code);
  if (!S.sel) toast(t('notFound'));
  quiet = 1; render();
  if (focusRc) setTimeout(() => { const r = $('#rc'); if (r) r.focus({ preventScroll: true }); }, 350);
}
function clearMember() { selId = ''; S.sel = null; S.found = []; quiet = 1; render(); }
function memberPanel(m) {
  const need = S.scanReq && !m.scanned;
  const btn = (c, a, dis, txt) => `<button class="btn s" ${dis ? 'disabled' : ''} onclick="redeem('${esc(m.id)}',${c})">${txt}</button>`;
  return `<div class="gl card">
    <div class="row"><div><h3>${esc(m.name)}</h3><p class="m">${esc(m.id)} · ${lvl(m.life).join(' – ')}</p></div><b style="font-size:28px;font-family:'Poppins'">${m.stamps}<span class="m">/20</span></b></div>
    <div class="chips" style="margin:8px 0 0"><span class="pill ${m.scanned ? 'ok' : ''}">${m.scanned ? t('scannedOk') : t('scannedNo')}</span><button type="button" class="chip" onclick="clearMember()">${t('doneBtn')}</button></div>
    ${bdayOk(m) ? `<p style="color:var(--o);font-weight:700;margin-top:8px;font-size:13px">${t('bdayMonth')}</p>` : ''}
    <input id="rc" placeholder="${t('rcPh')}" style="margin-top:12px">
    <button class="btn o" ${m.stamps >= 20 ? 'disabled' : ''} onclick="addStamp('${esc(m.id)}')">${ICONS.plus} ${t('addStamp')}</button>
    <div style="margin-top:12px">
      ${S.rw.map(r => { const rd = m.stamps >= r.at && !m.red.includes(r.at); return `<div class="ln"><span>${esc(r.i)} ${esc(r.n)} <span class="m">(${r.at})</span></span>${btn(r.at, 0, !rd || need, m.red.includes(r.at) ? t('redeemed') : t('redeemBtn'))}</div>`; }).join('')}
      ${bdayOk(m) ? `<div class="ln"><span>Birthday Treat</span>${btn("'bd'", 0, need, t('redeemBtn'))}</div>` : ''}
      ${(m.vc || []).map((v, i) => `<div class="ln"><span>${esc(v.i)} ${esc(v.n)}</span><button class="btn s" ${need ? 'disabled' : ''} onclick="useV('${esc(m.id)}',${i})">${t('useBtn')}</button></div>`).join('')}
      ${need ? `<p class="m" style="margin-top:8px">${t('scanFirst')}</p>` : ''}
    </div>
    ${(m.recent || []).length ? `<h3 style="font-size:14px;margin:16px 0 4px">${t('lastStamps')}</h3>` + m.recent.map((r, i) => `<div class="ln"><span class="m">#${esc(r.receipt)} · ${fmt(r.t)}</span>${i == 0 ? `<button class="chip danger" onclick="voidUI(${r.id})">${t('voidBtn')}</button>` : ''}</div>`).join('') : ''}
  </div>`;
}
const _staff = staff;
staff = function () {
  if (tab != 'scan') return _staff();
  const u = me(), m = S.sel && S.sel.id == selId.toUpperCase() ? S.sel : null;
  const todayCnt = S.tx.filter(x => x.type == 'stamp' && new Date(x.t).toDateString() == new Date().toDateString()).length;
  const found = (S.found || []).map(x => `<button class="chip ${x.id == selId.toUpperCase() ? 'on' : ''}" onclick="pickMember('${esc(x.id)}')">${esc((x.name || '').split(' ')[0])} · ${esc(x.id)}</button>`).join('');
  let h = `<div class="hd"><div><p class="m">${esc(u.name)}${u.branch ? ' · ' + esc(u.branch) : ''}</p><h1>${t('cashier')}</h1></div><div class="row" style="gap:8px">${langBtn()}<button class="chip o" onclick="out()">${t('signOut')}</button></div></div>
  <div class="gl card"><div class="row" style="margin-bottom:12px"><span class="m" style="font-weight:600">${esc(u.branch || t('cashier'))}</span><span class="pill ok">${t('todayStamps', todayCnt)}</span></div>
    <button class="btn o" onclick="doScan()">${ICONS.camera} ${t('scanQr')}</button>
    <p class="m c" style="margin-top:12px">${t('srchHint')}</p>
    <input id="sid" placeholder="${t('srchPh')}" value="${esc(selId)}" autocomplete="off">
    <div class="chips">${found}</div></div>`;
  if (m) h += memberPanel(m);
  else if (selId.length >= 2 && S.found && !S.found.length) h += `<p class="m c">${t('notFound')}</p>`;
  app.innerHTML = h;
  const el = $('#sid'); if (el) el.oninput = () => { selId = el.value.trim(); S.sel = null; findDebounced(selId); };
};
function voidUI(id) {
  const o = openModal(`<h3 style="font-size:18px;margin-bottom:6px">${t('voidTitle')}</h3><p class="m" style="margin-bottom:10px;line-height:1.5">${t('voidDesc')}</p>
    <input id="vr" placeholder="${t('voidReason')}"><div class="row" style="gap:8px;margin-top:12px"><button type="button" class="chip" style="flex:1" id="vx">${t('cancel')}</button><button type="button" class="btn o" style="flex:1" id="vo">${t('voidBtn')}</button></div>`);
  $('#vx').onclick = () => closeModal(o);
  $('#vo').onclick = () => withLoad($('#vo'), async () => {
    const r = $('#vr').value.trim(); if (r.length < 3) return toast(t('voidReason'));
    const { error } = await sb.rpc('void_stamp', { p_tx: id, p_reason: r });
    if (error) return toast(errMsg(error));
    closeModal(o); toast(t('voidOk')); await load(); quiet = 1; render();
  });
}
document.addEventListener('keydown', e => { if (e.key == 'Enter' && e.target && e.target.id == 'vr') { e.preventDefault(); $('#vo')?.click(); } });

/* ---------- ADMIN: analitik, anggota, kampanye, audit, CSV ---------- */
async function loadMb(q = '', off = 0) {
  const r = await sb.rpc('search_members', { p_q: q, p_off: off });
  S.mb = { q, off, rows: r.data || [], total: Number(r.data && r.data[0] ? r.data[0].total : 0) };
  quiet = 1; render();
  const el = $('#mbS'); if (el) { el.focus(); el.setSelectionRange(q.length, q.length); }
}
const mbDebounced = debounce(q => loadMb(q, 0), 280);
async function setScanReq(v) {
  const { error } = await sb.rpc('set_setting', { p_key: 'require_scan', p_val: v ? 'true' : 'false' });
  if (error) return toast(errMsg(error));
  await load(); quiet = 1; render();
}
async function bcast() {
  const ti = $('#bcT').value.trim(), bo = $('#bcB').value.trim(), inact = $('#bcD').value == 'in';
  await withLoad($('#bcGo'), async () => {
    const { data, error } = await sb.rpc('broadcast', { p_title: ti, p_body: bo, p_inactive_days: inact ? 30 : null });
    if (error) return toast(errMsg(error));
    toast(t('bcSent', data)); $('#bcT').value = ''; $('#bcB').value = ''; await load();
  });
}
async function exportCSV() {
  await withLoad($('#csvBtn'), async () => {
    const { data, error } = await sb.from('transactions').select('created_at,type,reward,receipt,season,branch,via_scan,voided_at,void_reason,member:profiles!transactions_member_id_fkey(member_code,name),staff:profiles!transactions_staff_id_fkey(name)').order('created_at', { ascending: false }).limit(5000);
    if (error) return toast(errMsg(error));
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['waktu', 'tipe', 'member', 'nama', 'reward', 'struk', 'musiman', 'cabang', 'kasir', 'via_scan', 'dibatalkan', 'alasan']]
      .concat(data.map(r => [r.created_at, r.type, r.member && r.member.member_code, r.member && r.member.name, r.reward, r.receipt, r.season, r.branch, r.staff && r.staff.name, r.via_scan, r.voided_at, r.void_reason]));
    const blob = new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'teazzi-transaksi-' + jkt() + '.csv';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(t('csvDone'));
  });
}
const _admin = admin;
admin = function () {
  _admin();
  const st = S.stats || {};
  if (tab == 'ov' && S.stats) {
    const hr = st.hours || [], mx = Math.max(...hr, 1);
    const pct = st.stamps ? Math.round(st.manual / st.stamps * 100) : 0;
    app.insertAdjacentHTML('beforeend', `
      <div class="chips" style="flex-wrap:nowrap">
        <div class="gl card c" style="flex:1;margin:0;padding:12px 6px"><b style="font-size:20px;font-family:'Poppins'">${st.inactive || 0}</b><div class="m" style="font-size:10px">${t('inactiveLbl')}</div></div>
        <div class="gl card c" style="flex:1;margin:0;padding:12px 6px"><b style="font-size:20px;font-family:'Poppins'">${pct}%</b><div class="m" style="font-size:10px">${t('manualLbl')}</div></div>
      </div>
      <div class="gl card"><h3 style="margin-bottom:12px">${t('hoursT')}</h3>
        <div class="hrs">${hr.map((v, i) => `<i style="--h:${Math.max(5, v / mx * 100)}%;--k:${i}" title="${i}:00 · ${v}"></i>`).join('')}</div>
        <div class="row m" style="font-size:10px;margin-top:4px"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div></div>
      ${(st.branches || []).length ? `<div class="gl card"><h3 style="margin-bottom:6px">${t('branchT')}</h3>${st.branches.map(b => `<div class="ln"><span>📍 ${esc(b.b)}</span><b>${b.n}</b></div>`).join('')}</div>` : ''}
      ${(st.rewards || []).length ? `<div class="gl card"><h3 style="margin-bottom:6px">${t('topRw')}</h3>${st.rewards.map(r => `<div class="ln"><span>${esc(r.r)}</span><b>${r.n}</b></div>`).join('')}</div>` : ''}
      <div class="gl card"><h3 style="margin-bottom:10px">${t('bcT')}</h3>
        <input id="bcT" placeholder="${t('bcTitlePh')}" maxlength="60"><input id="bcB" placeholder="${t('bcBodyPh')}" maxlength="160">
        <select id="bcD" style="margin:6px 0"><option value="all">${t('bcAll')}</option><option value="in">${t('bcIn')}</option></select>
        <button class="btn" id="bcGo" onclick="bcast()">${t('bcSend')}</button></div>
      <button class="btn" id="csvBtn" style="margin-bottom:10px" onclick="exportCSV()">${t('csvBtn')}</button>`);
  }
  if (tab == 'mb') {
    if (!S.mb) { S.mb = { q: '', off: 0, rows: [], total: 0 }; loadMb(); }
    [...app.children].slice(1).forEach(e => e.remove());
    const m = S.mb, pg = Math.floor(m.off / 20) + 1, pages = Math.max(1, Math.ceil(m.total / 20));
    app.insertAdjacentHTML('beforeend', `<div class="gl card" style="padding:12px 16px"><input id="mbS" placeholder="${t('searchMember')}" value="${esc(m.q)}" autocomplete="off"></div>
      <div class="gl card wrap"><table><tr><th>ID</th><th>${t('nameCol')}</th><th>Stamp</th><th>Level</th></tr>
      ${m.rows.map(r => `<tr><td>${esc(r.member_code)}</td><td>${esc(r.name)}</td><td>${r.stamps}/20</td><td>${lvl(r.lifetime)[1]}</td></tr>`).join('')}</table>
      <div class="row" style="margin-top:12px"><button class="chip" ${m.off <= 0 ? 'disabled' : ''} onclick="loadMb(S.mb.q,S.mb.off-20)">${t('mbPrev')}</button><span class="m">${pg}/${pages} · ${m.total}</span><button class="chip" ${m.off + 20 >= m.total ? 'disabled' : ''} onclick="loadMb(S.mb.q,S.mb.off+20)">${t('mbNext')}</button></div></div>`);
    const el = $('#mbS'); if (el) el.oninput = () => mbDebounced(el.value);
  }
  if (tab == 'rw') app.insertAdjacentHTML('beforeend', `<div class="gl card row"><div><h3>${t('scanReq')}</h3><p class="m">${t('scanReqSub')}</p></div><div class="sw ${S.scanReq ? 'on' : ''}" onclick="setScanReq(${!S.scanReq})"></div></div>`);
  if (tab == 'au') app.insertAdjacentHTML('beforeend', `<div class="gl card"><h3 style="margin-bottom:6px">${t('auT')}</h3>${(S.audit || []).length ? S.audit.map(a => `<div class="ln" style="align-items:flex-start"><div><b style="font-size:13px">${esc(a.action)}</b><div class="m" style="margin-top:2px;word-break:break-word">${esc(a.detail)}</div></div><span class="m" style="text-align:right;font-size:11px">${esc((a.by || '').split(' ')[0])}<br>${fmt(a.t)}</span></div>`).join('') : `<p class="m">${t('auEmpty')}</p>`}</div>`);
};


/* ============================================================
   v4: warna kartu, streak, level-up, detail member, pull-to-refresh,
   offline bar, mode hemat, QR besar, layout responsif
   ============================================================ */
const X4 = {
  id: {
    scanTorch: 'Senter', scanFlip: 'Balik kamera', scanFile: 'Dari foto', scanBad: 'Bukan QR member Teazzi', scanNone: 'QR tidak terdeteksi di foto',
    scanNoCam: 'Kamera butuh koneksi aman (https). Pilih foto QR sebagai gantinya.', scanChecking: 'Memeriksa QR…',
    camDenied: 'Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser, atau pakai opsi Dari foto.',
    doneBtn: 'Selesai', scannedOk: 'QR terverifikasi', scannedNo: 'Belum scan QR',
    themeT: 'Warna kartu', themeSub: 'Ganti gaya kartumu. Warna baru terbuka saat naik level.', lockedAt: l => `Terbuka di level ${l}`, themeSet: 'Warna kartu diganti',
    thN: { teazzi: 'Teazzi', matcha: 'Matcha', sunset: 'Sunset', ube: 'Ube', ocean: 'Ocean', sakura: 'Sakura', midnight: 'Midnight', gold: 'Gold' },
    streakW: n => `${n} minggu beruntun`, lvUpT: l => `Naik ke ${l}!`, lvUpS: 'Warna kartu baru terbuka. Cek di tab Kartu.',
    offlineBar: 'Kamu sedang offline. Perubahan butuh internet.', pullRef: 'Data diperbarui',
    bigQR: 'Tunjukkan QR ini ke kasir', mdLife: 'Total stamp', mdVouch: 'Voucher aktif', mdBday: 'Bulan lahir', mdCopy: 'Salin ID', mdCopied: 'ID disalin'
  },
  en: {
    scanTorch: 'Torch', scanFlip: 'Flip camera', scanFile: 'From photo', scanBad: 'Not a Teazzi member QR', scanNone: 'No QR found in the photo',
    scanNoCam: 'Camera needs a secure connection (https). Pick a QR photo instead.', scanChecking: 'Checking QR…',
    camDenied: 'Camera permission denied. Enable it in your browser settings, or use From photo.',
    doneBtn: 'Done', scannedOk: 'QR verified', scannedNo: 'QR not scanned',
    themeT: 'Card colour', themeSub: 'Restyle your card. New colours unlock as you level up.', lockedAt: l => `Unlocks at ${l}`, themeSet: 'Card colour changed',
    thN: { teazzi: 'Teazzi', matcha: 'Matcha', sunset: 'Sunset', ube: 'Ube', ocean: 'Ocean', sakura: 'Sakura', midnight: 'Midnight', gold: 'Gold' },
    streakW: n => `${n}-week streak`, lvUpT: l => `You reached ${l}!`, lvUpS: 'New card colours unlocked. See the Card tab.',
    offlineBar: 'You are offline. Changes need internet.', pullRef: 'Data refreshed',
    bigQR: 'Show this QR to the cashier', mdLife: 'Lifetime stamps', mdVouch: 'Active vouchers', mdBday: 'Birth month', mdCopy: 'Copy ID', mdCopied: 'ID copied'
  }
};
Object.keys(X4).forEach(l => Object.assign(I18N[l], X4[l]));

/* ---------- mode hemat untuk perangkat lemah ---------- */
if ((navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || matchMedia('(prefers-reduced-transparency: reduce)').matches)
  document.documentElement.classList.add('lite');

/* ---------- warna kartu ---------- */
const THEMES = [
  { id: 'teazzi', need: 0, c: ['#2e51cc', '#1b3691', '#10215e'], g: 'rgba(255,122,69,.48)' },
  { id: 'matcha', need: 0, c: ['#62ad3f', '#2f7a3f', '#17482f'], g: 'rgba(255,224,130,.38)' },
  { id: 'sunset', need: 0, c: ['#ff8a4c', '#e8452c', '#8f2619'], g: 'rgba(255,214,102,.5)' },
  { id: 'ube', need: 20, c: ['#8f63f5', '#5b3bb5', '#311d6e'], g: 'rgba(255,160,200,.42)' },
  { id: 'ocean', need: 20, c: ['#22b8cc', '#1673a8', '#0b3a68'], g: 'rgba(141,198,63,.42)' },
  { id: 'sakura', need: 60, c: ['#f893b6', '#d9467f', '#86204f'], g: 'rgba(255,232,170,.42)' },
  { id: 'midnight', need: 60, c: ['#323852', '#181b2c', '#07080f'], g: 'rgba(255,196,80,.45)' },
  { id: 'gold', need: 150, c: ['#e0ae4d', '#a8731f', '#5a3a0b'], g: 'rgba(255,255,255,.45)' }
];
const thOf = id => THEMES.find(x => x.id == id) || THEMES[0];
const needName = n => n >= 150 ? 'Master' : n >= 60 ? 'Legend' : 'Regular';
const lockI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const flameI = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2s5 4.5 5 9.5A5 5 0 0 1 7 12c0-1.7.8-3 1.5-3.8C9 9.5 10 10 10 10s-1-3 2-8zm-1 20a4 4 0 0 1-4-4c0-2 2-3 3-5 1 1 5 2.5 5 5a4 4 0 0 1-4 4z"/></svg>';
function themePicker(u) {
  return `<div class="gl card"><h3>${t('themeT')}</h3><p class="m" style="margin:4px 0 14px">${t('themeSub')}</p>
    <div class="swatches">${THEMES.map(h => { const lock = u.life < h.need; return `<button type="button" class="swatch ${u.theme == h.id ? 'on' : ''} ${lock ? 'lock' : ''}" data-id="${h.id}" style="--s1:${h.c[0]};--s2:${h.c[2]}" onclick="setTheme('${h.id}')" aria-label="${t('thN')[h.id]}"><span>${lock ? lockI : ''}</span><em>${t('thN')[h.id]}</em></button>`; }).join('')}</div></div>`;
}
async function setTheme(id) {
  const u = me(), h = thOf(id);
  if (u.life < h.need) return toast(t('lockedAt', needName(h.need)));
  if (u.theme == id) return;
  const prev = u.theme; u.theme = id;
  document.querySelectorAll('.flip').forEach(f => { f.dataset.th = id; f.classList.remove('thpop'); void f.offsetWidth; f.classList.add('thpop'); });
  document.querySelectorAll('.swatch').forEach(s => s.classList.toggle('on', s.dataset.id == id));
  try { navigator.vibrate && navigator.vibrate(18); } catch (e) {}
  const { error } = await sb.rpc('set_card_theme', { p_theme: id });
  if (error) { u.theme = prev; toast(errMsg(error)); quiet = 1; render(); return; }
  toast(t('themeSet'));
}
const _studio = openCardStudio;
openCardStudio = function () { const h = thOf(me().theme); CUR_TH = { c1: h.c[0], c2: h.c[2], glow: h.g }; _studio(); };

/* ---------- streak mingguan ---------- */
function streakWeeks(u) {
  const wk = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); };
  const prev = w => { const x = new Date(w); x.setDate(x.getDate() - 7); return x.getTime(); };
  const set = new Set(S.tx.filter(x => x.id == u.id && x.type == 'stamp').map(x => wk(x.t)));
  let c = 0, cur = wk(Date.now());
  if (!set.has(cur)) cur = prev(cur);
  while (set.has(cur)) { c++; cur = prev(cur); }
  return c;
}

/* ---------- naik level ---------- */
function checkLevelUp() {
  const u = me(); if (!u || u.role != 'customer') return;
  const key = 'tz_lv_' + u.id, cur = lvl(u.life)[0]; let old = null;
  try { old = localStorage.getItem(key); localStorage.setItem(key, cur); } catch (e) {}
  if (old && old !== cur && +cur.replace(/\D/g, '') > +old.replace(/\D/g, '')) setTimeout(() => {
    const o = openModal(`<div style="text-align:center"><div class="lvbadge">${cur.replace('Level ', '')}</div><h3 style="font-size:20px;margin:12px 0 4px">${t('lvUpT', lvl(u.life)[1])}</h3><p class="m" style="margin-bottom:16px;line-height:1.5">${t('lvUpS')}</p><button class="btn" id="lvX">${t('close')}</button></div>`);
    $('#lvX').onclick = () => closeModal(o); burst(30, ['★', '✦', '✧', '◆']);
  }, 900);
}

/* ---------- pembungkus customer: warna kartu, streak ---------- */
const _customer4 = customer;
customer = function () {
  _customer4();
  const u = me();
  if (tab == 'home') {
    const n = streakWeeks(u), ch = $('.chips');
    if (n > 0 && ch) ch.insertAdjacentHTML('beforeend', `<span class="pill streak">${flameI} ${t('streakW', n)}</span>`);
  }
  if (tab == 'card') { const b = app.querySelector('button[onclick="openCardStudio()"]'); if (b) b.insertAdjacentHTML('beforebegin', themePicker(u)); }
};

/* ---------- QR besar (ketuk QR di kartu) ---------- */
document.addEventListener('click', e => {
  const q = e.target.closest && e.target.closest('#qrbox');
  if (!q || !flipped || !qrCache.token) return;
  e.stopPropagation();
  const o = openModal(`<div class="qr-big" id="qrBig"></div><p class="m c" style="margin:12px 0 14px">${t('bigQR')}</p><button class="btn" id="qbX">${t('close')}</button>`);
  try { new QRCode($('#qrBig'), { text: qrCache.token, width: 252, height: 252, correctLevel: QRCode.CorrectLevel.M }); } catch (err) {}
  $('#qbX').onclick = () => closeModal(o);
}, true);

/* ---------- detail member (admin) ---------- */
async function memberDetail(code) {
  const m = await lookup(code); if (!m) return toast(t('notFound'));
  const bm = m.bday ? MONTHS[lang][m.bday - 1] : '-';
  const o = openModal(`<h3 style="font-size:18px">${esc(m.name)}</h3><p class="m" style="margin:2px 0 12px;word-break:break-all">${esc(m.email)}</p>
    <div class="ln"><span>ID</span><b>${esc(m.id)}</b></div><div class="ln"><span>Level</span><b>${lvl(m.life).join(' – ')}</b></div>
    <div class="ln"><span>Stamp</span><b>${m.stamps}/20</b></div><div class="ln"><span>${t('mdLife')}</span><b>${m.life}</b></div>
    <div class="ln"><span>${t('mdVouch')}</span><b>${(m.vc || []).length}</b></div><div class="ln"><span>${t('mdBday')}</span><b>${esc(bm)}</b></div>
    <div class="row" style="gap:8px;margin-top:14px"><button class="chip" style="flex:1" id="mdC">${t('mdCopy')}</button><button class="btn" style="flex:1" id="mdX">${t('close')}</button></div>`);
  $('#mdX').onclick = () => closeModal(o);
  $('#mdC').onclick = () => { try { navigator.clipboard.writeText(m.id); } catch (e) {} toast(t('mdCopied')); };
}
const _admin4 = admin;
admin = function () {
  _admin4();
  if (tab == 'mb') app.querySelectorAll('.wrap tr').forEach(tr => { const td = tr.querySelector('td'); if (td) { tr.classList.add('click'); tr.onclick = () => memberDetail(td.textContent.trim()); } });
};

/* ---------- render: layout responsif, level-up, shortcut scan ---------- */
let _autoScan = /[?&]scan=1/.test(location.search);
const _render4 = render;
render = function () {
  _render4();
  const u = me();
  document.body.classList.toggle('has-nav', !!u);
  app.classList.toggle('auth', !u);
  checkLevelUp();
  if (_autoScan && u && u.role == 'staff') { _autoScan = false; setTimeout(doScan, 700); }
};
document.addEventListener('keydown', e => {
  if (e.key == '/' && me() && me().role == 'staff' && !/INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) { const s = $('#sid'); if (s) { e.preventDefault(); s.focus(); } }
});

/* ---------- offline bar & pull-to-refresh ---------- */
document.body.insertAdjacentHTML('beforeend', '<div id="offb"></div><div id="ptr" class="gl"></div>');
const offb = $('#offb'), ptrEl = $('#ptr');
const setOff = () => { offb.textContent = t('offlineBar'); offb.classList.toggle('on', !navigator.onLine); };
addEventListener('offline', setOff); addEventListener('online', () => { setOff(); if (me() && sb) refreshData(true); }); setOff();
async function refreshData(silent) {
  if (!sb || !me()) return;
  ptrEl.innerHTML = '<svg class="spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.2-8.55"/></svg>';
  ptrEl.style.opacity = 1; ptrEl.style.transform = 'translateY(0)';
  await load(); quiet = 1; render();
  ptrEl.style.opacity = 0; ptrEl.style.transform = 'translateY(-60px)';
  if (!silent) toast(t('pullRef'));
}
let _py = null, _pd = 0;
addEventListener('touchstart', e => { _py = (scrollY <= 0 && me() && !document.querySelector('.fx,.scanner')) ? e.touches[0].clientY : null; _pd = 0; }, { passive: true });
addEventListener('touchmove', e => {
  if (_py == null) return;
  _pd = Math.min(110, Math.max(0, e.touches[0].clientY - _py));
  if (_pd > 8) { ptrEl.style.opacity = Math.min(1, _pd / 70); ptrEl.style.transform = `translateY(${_pd * .55 - 40}px) rotate(${_pd * 3}deg)`; ptrEl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.2-8.55"/></svg>'; }
}, { passive: true });
addEventListener('touchend', () => {
  if (_py == null) return;
  if (_pd >= 80) refreshData(); else { ptrEl.style.opacity = 0; ptrEl.style.transform = 'translateY(-60px)'; }
  _py = null; _pd = 0;
}, { passive: true });
