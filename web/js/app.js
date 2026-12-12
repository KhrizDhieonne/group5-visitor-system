// web/js/app.js - Security Dashboard logic
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let logs = [], passes = [];
const stat = l => !l.time_out ? 'active' : (l.pass_returned == 0 ? 'lost' : 'completed');
const show = (m, ok) => { $('msg').textContent = m || ''; $('msg').className = ok ? 'ok' : 'err'; };

function filtered() {
  const f = $('from').value, t = $('to').value, s = $('status').value;
  return logs.filter(l => { const d = l.time_in.slice(0, 10); return (!f || d >= f) && (!t || d <= t) && (s === 'all' || stat(l) === s); });
}

function render() {
  const r = V.dateRange($('from').value, $('to').value);
  if (!r.ok) return show(r.error);
  show('');
  const L = filtered(), cnt = st => passes.filter(p => p.status === st).length;
  $('stats').innerHTML = [['Active visitors', logs.filter(l => !l.time_out).length], ['Passes available', cnt('available')], ['Passes issued', cnt('issued')], ['Passes lost', cnt('lost')]]
    .map(([a, b]) => `<div class="card"><b>${b}</b>${a}</div>`).join('');
  $('rows').innerHTML = L.length ? L.map(l => `<tr><td>${l.log_id}</td><td>${esc(l.full_name)}<br><small>${esc(l.contact_number)}</small></td><td>${esc(l.id_type)} ${esc(l.id_number)}</td><td>${esc(l.host_department)}</td><td>${esc(l.purpose)}</td><td>${esc(l.pass_code)}</td><td>${esc(l.time_in)}</td><td>${esc(l.time_out || '-')}</td><td>${stat(l)}</td><td class="noprint">${l.time_out ? '' : `<button data-id="${l.log_id}">Time out</button>`}</td></tr>`).join('')
    : '<tr><td colspan="10">No records match.</td></tr>';
  const by = {}; L.forEach(l => by[l.host_department] = (by[l.host_department] || 0) + 1);
  $('report').innerHTML = `<h2>Activity report (${esc($('from').value || 'all')} to ${esc($('to').value || 'all')})</h2><p>Total visitors: ${L.length} | Active: ${L.filter(l => stat(l) === 'active').length} | Completed: ${L.filter(l => stat(l) === 'completed').length} | Passes lost: ${L.filter(l => stat(l) === 'lost').length}</p><p>By department: ${Object.entries(by).map(([k, v]) => esc(k) + ' (' + v + ')').join(', ') || 'none'}</p>`;
}

async function load() {
  try { [logs, passes] = await Promise.all([API.getLogs(), API.getPasses()]); render(); }
  catch (e) { show(e.message); }
}

$('rows').addEventListener('click', async e => {
  const id = e.target.dataset.id; if (!id) return;
  const returned = confirm('Was the temporary pass returned?\nOK = returned, Cancel = lost');
  const v = V.timeOut({ log_id: id, pass_returned: returned ? 1 : 0 });
  if (!v.ok) return show(v.error);
  try { await API.timeOut(v.clean); await load(); show('Time-out recorded.', true); }
  catch (err) { show(err.message); }
});

const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
$('csv').onclick = () => {
  const L = filtered(); if (!L.length) return show('Nothing to export.');
  const cols = ['log_id', 'full_name', 'contact_number', 'id_type', 'id_number', 'vehicle_plate', 'host_department', 'purpose', 'pass_code', 'registration_type', 'time_in', 'time_out', 'pass_returned'];
  const csv = [cols.join(',')].concat(L.map(l => cols.map(c => csvCell(l[c])).join(','))).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'visitor_report_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
};
$('print').onclick = () => window.print();
$('seed').onclick = () => { if (!API.MOCK) return show('Seeding is mock-only.'); API.seed(); load(); };
$('reset').onclick = () => { if (!API.MOCK) return show('Reset is mock-only.'); API.reset(); load(); };
['from', 'to', 'status'].forEach(i => $(i).addEventListener('change', render));
load(); setInterval(load, 10000);