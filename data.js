/* ============================================================
   Lapisan Data Supabase — Teazzi Loyalty
   Menimpa fungsi demo di script.js dengan versi server.
   ============================================================ */

let sb = null;
let ch = null;

const errMsg = e => /duplicate|receipt_uq/i.test(e.message)
  ? t('errDup')
  : e.message;

const jkt = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
const mapP = (p, vs = []) => ({
  uid: p.id, id: p.member_code, name: p.name, email: p.email, role: p.role, branch: p.branch || '',
  stamps: p.stamps, seen: p.seen, life: p.lifetime, red: p.redeemed || [], st: p.seasonal || [],
  bday: p.birth_month || 0, bd: p.bday_year || 0,
  spin: p.spin_date == jkt() ? new Date().toDateString() : '', ref: p.referred, theme: p.card_theme || 'teazzi',
  vc: vs.filter(v => v.member_id == p.id).map(v => ({ id: v.id, i: v.icon, n: v.name }))
});

/* ---------- LOAD DATA (per peran; staff & admin tidak memuat seluruh member) ---------- */
async function load() {
  try {
    const { data: { user } } = await sb.auth.getUser();
    if (!user) { S.me = null; return; }
    const own = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (own.error) toast('Gagal memuat data: ' + own.error.message);
    if (!own.data) { S.me = null; return; }
    const role = own.data.role, none = Promise.resolve({ data: null });

    const [R, T, V, SF, N, LB, ST, AU, SE] = await Promise.all([
      sb.from('rewards').select('*').order('at'),
      sb.from('transactions')
        .select('id,type,reward,receipt,season,created_at,member:profiles!transactions_member_id_fkey(member_code,name),staff:profiles!transactions_staff_id_fkey(name)')
        .is('voided_at', null).order('created_at', { ascending: false }).limit(role == 'customer' ? 100 : 200),
      role == 'customer' ? sb.from('vouchers').select('*').eq('used', false) : none,
      role == 'admin' ? sb.from('profiles').select('*').eq('role', 'staff').order('created_at') : none,
      role == 'customer' ? sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(30) : none,
      role == 'customer' ? sb.rpc('leaderboard') : none,
      role == 'admin' ? sb.rpc('admin_stats') : none,
      role == 'admin' ? sb.from('audit_log').select('action,detail,created_at,actor:profiles!audit_log_actor_fkey(name)').order('created_at', { ascending: false }).limit(60) : none,
      sb.from('settings').select('*').eq('key', 'require_scan')
    ]);

    const vs = (V.data || []);
    S.users = [mapP(own.data, vs), ...((SF.data || []).map(p => mapP(p)))];
    S.me = own.data.member_code;
    S.rw = (R.data || []).map(r => ({ id: r.id, at: r.at, n: r.name, i: r.icon }));
    S.tx = (T.data || []).map(t => ({
      id: t.member && t.member.member_code, name: t.member ? t.member.name : '', type: t.type,
      t: new Date(t.created_at).getTime(), by: ((t.staff && t.staff.name) || '').split(' ')[0],
      r: t.reward, rc: t.receipt, season: t.season
    }));
    S.notifs = (N.data || []).map(n => ({ id: n.id, kind: n.kind, n: n.n, txt: n.txt, title: n.title, body: n.body, read: n.read, t: new Date(n.created_at).getTime() }));
    S.lb = (LB.data || []).map(x => ({ id: x.member_code, name: x.name, life: x.lifetime }));
    S.stats = ST.data || null;
    S.hist = (S.stats && S.stats.hist) || [0, 0, 0, 0, 0, 0, 0];
    S.audit = (AU.data || []).map(a => ({ action: a.action, detail: a.detail, by: a.actor ? a.actor.name : '', t: new Date(a.created_at).getTime() }));
    S.scanReq = !(SE.data && SE.data[0]) || SE.data[0].value == 'true';
    if (role == 'staff' && selId) S.sel = await lookup(selId);
  } catch (e) {
    console.error('[load]', e);
    toast(t('errLoad'));
  }
}

/* ---------- REALTIME ---------- */
function listen() {
  const u = me();
  if (ch || !u || u.role != 'customer') return;

  ch = sb.channel('me')
    .on('postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'profiles', filter: 'id=eq.' + u.uid },
      async () => { await load(); quiet = 1; render(); })
    .on('postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'member_id=eq.' + u.uid },
      async p => { await load(); quiet = 1; render(); if (p.new && p.new.kind == 'broadcast') toast(p.new.title); })
    .subscribe();
}

/* ---------- QR SECURITY ---------- */
let qrCache = { token: null, expires: 0 };

async function refreshQRToken() {
  const { data, error } = await sb.rpc('refresh_qr_token');
  if (error) { toast(errMsg(error)); return null; }
  qrCache.token = data.token;
  qrCache.expires = new Date(data.expires).getTime();
  return { token: data.token, expires: qrCache.expires };
}

async function validateQRToken(token) {
  const { data, error } = await sb.rpc('validate_qr_token', { p_token: token });
  if (error) { toast(errMsg(error)); return null; }
  return data;
}

/* ---------- BOOT ---------- */
async function boot() {
  if (!window.CFG || /YOUR_/.test(CFG.url) || !window.supabase) {
    render();
    toast(t('errCfg'));
    return;
  }
  try {
    sb = supabase.createClient(CFG.url, CFG.key);
    await load();
    const u = me();
    if (u) tab = DT[u.role];
    render();
    listen();

    sb.auth.onAuthStateChange(ev => {
      if (ev == 'SIGNED_OUT') { S.me = null; render(); }
      if (ev == 'PASSWORD_RECOVERY') resetPwUI();
    });
  } catch (e) {
    console.error('[boot]', e);
    toast(t('errSrv'));
  }
}

/* ---------- AUTH ---------- */
async function auth() {
  if (!sb) return fail(t('errCfg'));
  if (mode == 'up') {
    if (!checkName(true)) { $('#nm')?.focus(); return; }
    if (!checkBm(true)) { $('#bmBtn')?.focus(); $('.bm-wrap')?.classList.add('open'); return; }
  }
  if (!checkEmail(true)) { $('#em')?.focus(); return; }
  if (!checkPw(true)) { $('#pw')?.focus(); return; }

  const e = $('#em').value.trim().toLowerCase();
  const p = $('#pw').value;

  await withLoad($('#fm .btn'), async () => {
    if (mode == 'in') {
      const { error } = await sb.auth.signInWithPassword({ email: e, password: p });
      if (error) return fail(t('errAuth'));
    } else {
      const n = $('#nm').value.trim();
      const bm = +$('#bm').value;

      const { data, error } = await sb.auth.signUp({
        email: e,
        password: p,
        options: { data: { name: n, birth_month: bm >= 1 && bm <= 12 ? bm : '' } }
      });
      if (error) return fail(error.message);

      // Email confirmation aktif → session null → tampilkan UI verifikasi
      if (!data.session) {
        showVerifyUI(e);
        return;
      }
    }

    await load();
    const u = me();
    if (!u) return fail(t('errProf'));
    tab = DT[u.role];
    render();
    listen();
  });
}

async function sendReset() {
  if (!sb) return fail(t('errCfg'));
  if (!checkEmail(true, '#fpEm')) return;
  const e = $('#fpEm').value.trim().toLowerCase();
  await withLoad($('#fm .btn'), async () => {
    const { error } = await sb.auth.resetPasswordForEmail(e, { redirectTo: window.location.origin });
    if (error) return fail(error.message);
    toast(t('resetSent'));
    mode = 'in';
    render();
  });
}

async function saveNewPw() {
  if (!sb) return fail(t('errCfg'));
  if (!checkPw(true, '#newPw', '#newPwMsg')) return;
  await withLoad($('#fm .btn'), async () => {
    const { error } = await sb.auth.updateUser({ password: $('#newPw').value });
    if (error) return fail(error.message);
    toast(t('pwUpdated'));
    await load();
    const u = me();
    if (u) { tab = DT[u.role]; listen(); }
    render();
  });
}

async function out() {
  if (scn) scn.close();
  if (ch) { sb.removeChannel(ch); ch = null; }
  await sb.auth.signOut();
  S.me = null;
  S.users = [];
  S.tx = [];
  S.lb = []; S.sel = null; S.found = []; S.notifs = []; S.stats = null; S.mb = null; S.audit = [];
  S.hist = [0, 0, 0, 0, 0, 0, 0];
  selId = '';
  qrCache = { token: null, expires: 0 };
  render();
}

function dbSeen() { sb && sb.rpc('mark_seen'); }

/* ---------- STAMP / REDEEM ---------- */
async function addStamp(id) {
  const rcEl = $('#rc');
  const rc = rcEl.value.trim();
  if (!rc) return toast(t('errRc'));

  await withLoad(rcEl.closest('.card')?.querySelector('.btn.o'), async () => {
    const { data, error } = await sb.rpc('add_stamp', { p_code: id, p_receipt: rc });
    if (error) return toast(errMsg(error));

    lastPop = data.stamps;
    stampFx(data.stamps, data.season);

    const r = S.rw.find(x => x.at == data.stamps);
    if (r) setTimeout(() => {
      toast(t('rwUnlock', r.n));
      burst(30, ['🎉', '✨', '🧋', '🍃']);
    }, 3300);

    await load();
    quiet = 1;
    render();
  });
}

async function redeem(id, at) {
  if (redeem.busy) return; redeem.busy = true;
  try { await _redeem(id, at); } finally { redeem.busy = false; }
}
async function _redeem(id, at) {
  const { data, error } = at == 'bd'
    ? await sb.rpc('redeem_birthday', { p_code: id })
    : await sb.rpc('redeem_reward', { p_code: id, p_at: at });

  if (error) return toast(errMsg(error));

  toast(data && data.reset ? t('fullReset') : t('redeemOk'));
  burst(20, ['🎁', '✨', '🥤']);
  await load();
  quiet = 1;
  render();
}

async function useV(id, i) {
  const m = S.users.find(u => u.id == id);
  if (!m || !m.vc || !m.vc[i]) return toast(t('vNotFound'));

  const v = m.vc[i];
  const { error } = await sb.rpc('use_voucher', { p_id: v.id });
  if (error) return toast(errMsg(error));

  toast(t('vUsed'));
  burst(16, ['🎟️', '✨']);
  await load();
  quiet = 1;
  render();
}

/* ---------- SHARE / SPIN ---------- */
function share() {
  const u = me();
  try { navigator.clipboard.writeText(t('shareText', u.id)); } catch (e) {}

  u.ref = 1;
  sb.rpc('mark_shared');
  toast(t('shareOk', u.id));
  quiet = 1;
  render();
}

function spinUI() {
  const u = me();
  if (u.spin == new Date().toDateString()) return toast(t('spunToday'));

  const o = document.createElement('div');
  o.className = 'fx';
  o.innerHTML = `
    <div class="wheel-wrap">
      <div class="ptr"></div>
      <div class="wheel" id="wh">${SP.map((p, i) => `<span style="transform:rotate(${i * 60 + 30}deg) translateY(-84px)">${p[0]}</span>`).join('')}</div>
    </div>
    <button class="btn o" id="sb" style="width:200px;margin-top:30px">${t('spinBtn')}</button>`;
  document.body.append(o);

  $('#sb').onclick = async () => {
    const b = $('#sb');
    b.disabled = true;

    const { data, error } = await sb.rpc('spin');
    if (error) { b.disabled = false; return toast(errMsg(error)); }

    const k = data.k;
    const a = 360 * 6 - (k * 60 + 30) + (Math.random() * 30 - 15);
    $('#wh').style.transform = `rotate(${a}deg)`;

    setTimeout(() => {
      if (k != 4) {
        burst(26, ['★', '✦', '✧', '◆']);
        toast(t('spinWin', data.name));
      } else {
        toast(t('spinLose'));
      }
      b.textContent = t('close');
      b.disabled = false;
      b.onclick = async () => {
        o.classList.add('out');
        await load();
        setTimeout(() => { o.remove(); quiet = 1; render(); }, 450);
      };
    }, 4300);
  };
}

/* ---------- ADMIN ---------- */
function editRw(i) {
  const r = S.rw[i];
  const o = openModal(`
    <h3 style="font-size:18px;margin-bottom:12px">${t('editRwTitle')}</h3>
    <input id="rwN" placeholder="${t('rwNamePh')}" value="${esc(r.n)}">
    <input id="rwI" placeholder="${t('rwIconPh')}" value="${esc(r.i)}">
    <input id="rwA" type="number" min="1" max="20" placeholder="${t('rwAtPh')}" value="${r.at}">
    <div class="row" style="gap:8px;margin-top:12px">
      <button type="button" class="chip" style="flex:1" id="rwCx">${t('cancel')}</button>
      <button type="button" class="btn" style="flex:1" id="rwSv">${t('saveBtn')}</button>
    </div>
  `);
  $('#rwCx').onclick = () => closeModal(o);
  $('#rwSv').onclick = () => withLoad($('#rwSv'), async () => {
    const n = $('#rwN').value.trim();
    const ic = $('#rwI').value.trim() || r.i;
    const a = parseInt($('#rwA').value, 10);
    if (!n || !(a >= 1 && a <= 20)) return toast(t('invalidInput'));
    const { error } = await sb.from('rewards').update({ name: n, icon: ic, at: a }).eq('id', r.id);
    if (error) return toast(errMsg(error));
    closeModal(o);
    toast(t('rwUpdated'));
    await load();
    quiet = 1;
    render();
  });
}

async function saveProfileMeta(email, name, branch) {
  const { error } = await sb.rpc('update_staff', { p_email: email, p_name: name || null, p_branch: branch ?? null });
  if (error) { toast(errMsg(error)); return false; }
  return true;
}

async function addStaff() {
  const e = $('#se').value.trim().toLowerCase();
  const n = ($('#sbName') && $('#sbName').value.trim()) || '';
  const br = ($('#sbBranch') && $('#sbBranch').value.trim()) || '';
  if (!e) return toast(t('fillEmail'));

  await withLoad($('#se')?.closest('.card')?.querySelector('.btn'), async () => {
    const { error } = await sb.rpc('set_role', { p_email: e, p_role: 'staff' });
    if (error) return toast(errMsg(error));
    if (n || br) await saveProfileMeta(e, n, br);
    toast(t('staffOk'));
    await load();
    quiet = 1;
    render();
  });
}

function editStaff(uid) {
  const s = S.users.find(u => u.uid == uid);
  if (!s) return;
  const o = openModal(`
    <h3 style="font-size:18px;margin-bottom:4px">${t('editStaffTitle')}</h3>
    <p class="m" style="margin-bottom:12px">${esc(s.email)}</p>
    <input id="esN" placeholder="${t('nameCol')}" value="${esc(s.name)}">
    <input id="esB" placeholder="${t('branchPh')}" value="${esc(s.branch || '')}">
    <div class="row" style="gap:8px;margin-top:12px">
      <button type="button" class="chip" style="flex:1" id="esCx">${t('cancel')}</button>
      <button type="button" class="btn" style="flex:1" id="esSv">${t('saveBtn')}</button>
    </div>
  `);
  $('#esCx').onclick = () => closeModal(o);
  $('#esSv').onclick = () => withLoad($('#esSv'), async () => {
    const n = $('#esN').value.trim();
    const br = $('#esB').value.trim();
    if (!n) return toast(t('nameReq'));
    await saveProfileMeta(s.email, n, br);
    closeModal(o);
    toast(t('staffUpdated'));
    await load();
    quiet = 1;
    render();
  });
}

function removeStaff(uid) {
  const s = S.users.find(u => u.uid == uid);
  if (!s) return;
  const o = openModal(`
    <h3 style="font-size:18px;margin-bottom:8px">${t('removeBtn')} Staff</h3>
    <p class="m" style="line-height:1.5;margin-bottom:16px">${esc(t('confirmRemove', s.name))}</p>
    <div class="row" style="gap:8px">
      <button type="button" class="chip" style="flex:1" id="rmCx">${t('cancel')}</button>
      <button type="button" class="btn o" style="flex:1" id="rmOk">${t('removeBtn')}</button>
    </div>
  `);
  $('#rmCx').onclick = () => closeModal(o);
  $('#rmOk').onclick = () => withLoad($('#rmOk'), async () => {
    const { error } = await sb.rpc('set_role', { p_email: s.email, p_role: 'customer' });
    if (error) return toast(errMsg(error));
    closeModal(o);
    toast(t('staffRemoved'));
    await load();
    quiet = 1;
    render();
  });
}

/* ---------- SCANNER: BarcodeDetector (jika ada) + jsQR, senter, balik kamera, unggah foto ---------- */
const TOKEN_RX = /^[a-f0-9]{32}$/;
let scn = null;

function beep(ok) {
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)(), o = A.createOscillator(), g = A.createGain();
    o.type = 'sine'; o.frequency.value = ok ? 880 : 220; g.gain.value = .07;
    o.connect(g); g.connect(A.destination); o.start(); o.stop(A.currentTime + (ok ? .12 : .25));
    setTimeout(() => A.close(), 500);
  } catch (e) {}
}

const BD = (() => { try { return window.BarcodeDetector ? new BarcodeDetector({ formats: ['qr_code'] }) : null; } catch (e) { return null; } })();

async function decodeSource(src, cv, cx, w, h) {
  if (BD) { try { const r = await BD.detect(src); return r && r[0] ? r[0].rawValue : null; } catch (e) { /* lanjut ke jsQR */ } }
  if (!window.jsQR) return null;
  const sc = Math.min(1, 640 / w);
  cv.width = Math.round(w * sc); cv.height = Math.round(h * sc);
  cx.drawImage(src, 0, 0, cv.width, cv.height);
  const d = cx.getImageData(0, 0, cv.width, cv.height);
  const r = jsQR(d.data, d.width, d.height, { inversionAttempts: 'dontInvert' });
  return r ? r.data : null;
}

async function acceptScan(raw) {
  if (!TOKEN_RX.test(raw)) { toast(t('scanBad')); beep(false); return false; }
  const res = await validateQRToken(raw);
  if (!res) { beep(false); return false; }
  beep(true);
  try { navigator.vibrate && navigator.vibrate(60); } catch (e) {}
  toast(t('qrValid', res.name));
  pickMember(res.member_code, true);
  return true;
}

function scanFile() {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = 'image/*'; i.setAttribute('capture', 'environment');
  i.onchange = async () => {
    const f = i.files && i.files[0];
    if (!f) return;
    try {
      const bmp = await createImageBitmap(f);
      const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
      const raw = await decodeSource(bmp, cv, cx, bmp.width, bmp.height);
      if (!raw) return toast(t('scanNone'));
      if (await acceptScan(raw) && scn) scn.close();
    } catch (e) { toast(t('camErr')); }
  };
  i.click();
}

async function doScan() {
  if (scn) return;
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { toast(t('scanNoCam')); return scanFile(); }
  const o = document.createElement('div');
  o.className = 'scanner';
  o.innerHTML = `<video id="cam" playsinline muted autoplay></video>
    <div class="sc-frame"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i><u></u></div>
    <p class="sc-top" id="scMsg">${t('scanAim')}</p>
    <div class="sc-bar">
      <button type="button" class="sc-btn" id="scTorch" hidden>${t('scanTorch')}</button>
      <button type="button" class="sc-btn" id="scFlip">${t('scanFlip')}</button>
      <button type="button" class="sc-btn" id="scFile">${t('scanFile')}</button>
      <button type="button" class="sc-btn x" id="scX">${t('cancel')}</button>
    </div>`;
  document.body.append(o);
  document.body.classList.add('noscroll');

  const v = $('#cam'), cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  let stream = null, closed = false, busy = false, face = 'environment', torchOn = false, coolUntil = 0;
  const stopStream = () => { if (stream) stream.getTracks().forEach(tr => tr.stop()); stream = null; };
  const vis = () => { if (document.hidden) close(); };
  const close = () => {
    if (closed) return;
    closed = true; stopStream();
    document.removeEventListener('visibilitychange', vis);
    document.body.classList.remove('noscroll');
    o.classList.add('out'); setTimeout(() => o.remove(), 350);
    scn = null;
  };
  scn = { close };
  document.addEventListener('visibilitychange', vis);

  const start = async () => {
    stopStream(); torchOn = false;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: face }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) {
      if (e && (e.name == 'NotAllowedError' || e.name == 'SecurityError')) throw e;
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }
    if (closed) { stopStream(); return; }
    v.srcObject = stream; await v.play();
    const tr = stream.getVideoTracks()[0], cap = (tr && tr.getCapabilities && tr.getCapabilities()) || {};
    $('#scTorch').hidden = !cap.torch;
    $('#scTorch').classList.remove('on');
    v.classList.toggle('mirror', face == 'user');
  };

  $('#scX').onclick = close;
  $('#scFile').onclick = scanFile;
  $('#scFlip').onclick = async () => { face = face == 'environment' ? 'user' : 'environment'; try { await start(); } catch (e) {} };
  $('#scTorch').onclick = async () => {
    try {
      torchOn = !torchOn;
      await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: torchOn }] });
      $('#scTorch').classList.toggle('on', torchOn);
    } catch (e) { torchOn = false; }
  };

  try { await start(); }
  catch (e) {
    o.classList.add('nocam');
    $('#scMsg').textContent = t(e && e.name == 'NotAllowedError' ? 'camDenied' : 'camErr');
    return;
  }
  if (!BD && !window.jsQR) { o.classList.add('nocam'); $('#scMsg').textContent = t('scanUnavail'); stopStream(); return; }

  const tick = async () => {
    if (closed) return;
    if (!busy && v.videoWidth && Date.now() > coolUntil) {
      busy = true;
      try {
        const raw = await decodeSource(v, cv, cx, v.videoWidth, v.videoHeight);
        if (raw && !closed) {
          const isTok = TOKEN_RX.test(raw);
          if (isTok) { o.classList.add('ok'); $('#scMsg').textContent = t('scanChecking'); }
          const okk = await acceptScan(raw);
          if (okk) { close(); return; }
          o.classList.remove('ok'); $('#scMsg').textContent = t('scanAim');
          coolUntil = Date.now() + 2000;
        }
      } catch (e) {}
      busy = false;
    }
    if (!closed) setTimeout(tick, BD ? 90 : 130);
  };
  tick();
}

/* ---------- GO ---------- */
boot();