// web/js/register.js - public visitor pre-registration page
const BASE = 'http://localhost/group5-visitor-system/api'; // same as BASE in api.js
const $ = id => document.getElementById(id);
const FIELDS = ['full_name', 'contact_number', 'vehicle_plate', 'id_type', 'id_number', 'host_department', 'scheduled_date', 'purpose'];
const clean = s => String(s ?? '').trim().replace(/\s+/g, ' ');

// ---- dropdowns come from the shared lists in validation.js
$('id_type').innerHTML = '<option value="">Select…</option>' + V.ID_TYPES.map(t => `<option>${t}</option>`).join('');
$('host_department').innerHTML = '<option value="">Select…</option>' + V.DEPARTMENTS.map(t => `<option>${t}</option>`).join('');
const pad = n => String(n).padStart(2, '0'), toLocal = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const soon = new Date(); soon.setMinutes(soon.getMinutes() + 30);
const max = new Date(); max.setDate(max.getDate() + 90);
$('scheduled_date').min = toLocal(new Date()); $('scheduled_date').max = toLocal(max); $('scheduled_date').value = toLocal(soon);

// ---- validation (same rules as api/validate.php) + incomplete-entry checks
function validate() {
  const d = {}; FIELDS.forEach(f => d[f] = clean($(f).value));
  d.contact_number = d.contact_number.replace(/[\s-]/g, '');
  d.vehicle_plate = d.vehicle_plate.toUpperCase();
  const e = {};
  if (!d.full_name) e.full_name = 'Full name is required.';
  else if (!/^[A-Za-z .,'-]{2,100}$/.test(d.full_name)) e.full_name = 'Letters only, 2-100 characters.';
  if (!d.contact_number) e.contact_number = 'Mobile number is required.';
  else if (!/^(09\d{9}|\+639\d{9})$/.test(d.contact_number)) e.contact_number = 'Use 09XXXXXXXXX or +639XXXXXXXXX.';
  if (!V.ID_TYPES.includes(d.id_type)) e.id_type = 'Select an ID type.';
  if (!d.id_number) e.id_number = 'ID number is required.';
  else if (!/^[A-Za-z0-9-]{4,30}$/.test(d.id_number)) e.id_number = '4-30 letters, digits or dashes.';
  if (d.vehicle_plate && !/^[A-Z0-9 -]{5,10}$/.test(d.vehicle_plate)) e.vehicle_plate = 'Plate must be 5-10 characters.';
  if (!V.DEPARTMENTS.includes(d.host_department)) e.host_department = 'Select a department.';
  if (d.purpose.length < 3) e.purpose = 'Purpose is required (min 3 characters).';
  if (!d.scheduled_date) e.scheduled_date = 'Pick a date and time.';
  else {
    const t = new Date(d.scheduled_date);
    if (isNaN(t)) e.scheduled_date = 'Invalid date.';
    else if (t < new Date(Date.now() - 5 * 60000)) e.scheduled_date = 'Choose a time in the future.';
    else if (t > max) e.scheduled_date = 'Up to 90 days ahead only.';
  }
  return { d, e };
}
function showErrors(e) {
  FIELDS.forEach(f => { const m = document.querySelector(`[data-for="${f}"]`); m.textContent = e[f] || ''; $(f).classList.toggle('bad', !!e[f]); $(f).setAttribute('aria-invalid', !!e[f]); });
  const first = FIELDS.find(f => e[f]); if (first) $(first).focus();
}
FIELDS.forEach(f => $(f).addEventListener('input', () => { $(f).classList.remove('bad'); document.querySelector(`[data-for="${f}"]`).textContent = ''; }));

const say = (m, ok) => { $('msg').textContent = m || ''; $('msg').className = ok ? 'ok' : 'err'; };
async function call(path, opt) {
  let r; try { r = await fetch(BASE + '/' + path, opt); } catch { throw new Error('Cannot reach the server. Check your connection.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Request failed (' + r.status + ')');
  return j;
}

// ---- pass display (QR is the 32-char token; guards scan it in the Expo app)
let qr;
function showPass(token, name, info) {
  $('f').hidden = $('lookup').hidden = true; $('pass').hidden = false;
  $('pName').textContent = name; $('pInfo').textContent = info; $('pCode').textContent = token;
  $('qr').innerHTML = ''; qr = new QRCode($('qr'), { text: token, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.M });
  sessionStorage.setItem('g5_visitor_token', token);
}
const fmt = s => new Date(String(s).replace(' ', 'T')).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

$('f').addEventListener('submit', async ev => {
  ev.preventDefault(); say('');
  const { d, e } = validate(); showErrors(e);
  if (Object.keys(e).length) return say('Please fix the highlighted fields.');
  d.scheduled_date = d.scheduled_date.replace('T', ' ');
  $('go').disabled = true;
  try {
    const r = await call('pre_register.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
    showPass(r.qr_token, d.full_name, `${d.host_department} · ${fmt(r.scheduled_date)}`);
  } catch (err) { say(err.message); }
  $('go').disabled = false;
});

// ---- "I have a QR code": look up an existing appointment by its code
$('lf').addEventListener('submit', async ev => {
  ev.preventDefault();
  const code = $('code').value.trim().toLowerCase(), m = document.querySelector('[data-for="code"]');
  m.textContent = '';
  if (!code) return m.textContent = 'Enter your QR code value.';
  if (!/^[a-f0-9]{32}$/.test(code)) return m.textContent = 'That is not a valid code (32 letters/digits).';
  try {
    const { appointment: a } = await call('appointment_status.php?token=' + code);
    showPass(code, a.full_name, `${a.host_department} · ${fmt(a.scheduled_date)} · ${a.status}`);
  } catch (err) { m.textContent = err.message; }
});

// ---- tabs / actions
const tab = lookup => { $('f').hidden = lookup; $('lookup').hidden = !lookup; $('pass').hidden = true; $('tabNew').className = lookup ? 'off' : ''; $('tabCode').className = lookup ? '' : 'off'; };
$('tabNew').onclick = () => tab(false); $('tabCode').onclick = () => tab(true);
$('again').onclick = () => { $('f').reset(); $('scheduled_date').value = toLocal(soon); say(''); tab(false); };
$('print').onclick = () => window.print();
const saved = sessionStorage.getItem('g5_visitor_token'); if (saved) { $('code').value = saved; tab(true); }
