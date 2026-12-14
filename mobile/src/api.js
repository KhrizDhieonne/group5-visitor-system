// mobile/src/api.js - MOCK=true works without XAMPP. For live: MOCK=false and BASE = http://YOUR-PC-IP/group5-visitor-system/api
const MOCK = true;
const BASE = 'http://192.168.1.100/group5-visitor-system/api';
const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const passes = Array.from({ length: 10 }, (_, i) => ({ pass_id: i + 1, pass_code: 'P-' + String(i + 1).padStart(3, '0'), status: 'available' }));
const logs = []; let n = 1;
const mk = (id, name, dept, purpose, idn) => ({ appointment_id: id, visitor_id: id, full_name: name, contact_number: '09171234567', id_type: 'UMID', id_number: idn, vehicle_plate: null, host_department: dept, purpose, scheduled_date: now(), status: 'scheduled' });
const appts = { 'DEMO-QR-1': mk(101, 'Maria Santos', 'Registrar', 'Document pickup', 'QR-1001'), 'DEMO-QR-2': mk(102, 'Juan Dela Cruz', 'HR', 'Job interview', 'QR-1002') };

async function http(path, opt) {
  let r;
  try { r = await fetch(BASE + '/' + path, opt); } catch { throw new Error('Cannot reach the server. Check Wi-Fi and BASE URL.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Request failed (' + r.status + ')');
  return j;
}
const post = (p, b) => http(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });

export const API = {
  MOCK,
  async getAvailablePasses() {
    return MOCK ? passes.filter(p => p.status === 'available') : (await http('passes.php?status=available')).passes;
  },
  async getActiveLogs() {
    if (MOCK) return logs.filter(l => !l.time_out);
    return (await http('logs.php')).logs.filter(l => !l.time_out);
  },
  async verifyQr(token) { // GET verify_qr.php?token=
    if (MOCK) { const a = appts[token]; if (!a) throw new Error('Invalid QR code.'); return { ...a }; }
    return (await http('verify_qr.php?token=' + encodeURIComponent(token))).data;
  },
  async timeInQr({ data, pass_id, personal_id_surrendered }) { // POST time_in.php (qr_pre_reg)
    const body = { visitor_id: data.visitor_id, appointment_id: data.appointment_id, pass_id, guard_id: 1, registration_type: 'qr_pre_reg', personal_id_surrendered };
    if (!MOCK) return post('time_in.php', body);
    const p = passes.find(x => x.pass_id === pass_id);
    if (!p || p.status !== 'available') throw new Error('Temporary pass is not available.');
    p.status = 'issued';
    Object.values(appts).find(x => x.appointment_id === data.appointment_id).status = 'checked_in';
    const log_id = n++;
    logs.push({ log_id, visitor_id: data.visitor_id, appointment_id: data.appointment_id, pass_id, pass_code: p.pass_code, full_name: data.full_name, id_number: data.id_number, host_department: data.host_department, purpose: data.purpose, registration_type: 'qr_pre_reg', time_in: now(), time_out: null, pass_returned: null });
    return { log_id };
  },
  async timeOut({ log_id, pass_returned }) {
    if (!MOCK) return post('time_out.php', { log_id, pass_returned });
    const l = logs.find(x => x.log_id === log_id);
    if (!l) throw new Error('Log record not found');
    if (l.time_out) throw new Error('Visitor has already timed out');
    l.time_out = now(); l.pass_returned = pass_returned;
    passes.find(p => p.pass_id === l.pass_id).status = pass_returned ? 'available' : 'lost';
    const a = Object.values(appts).find(x => x.appointment_id === l.appointment_id);
    if (a) a.status = 'completed';
    return { message: 'Time-out recorded successfully' };
  },
  async registerWalkIn(c) {
    if (!MOCK) {
      const reg = await post('register_visitor.php', c);
      const ti = await post('time_in.php', { visitor_id: reg.visitor_id, appointment_id: reg.appointment_id, pass_id: c.pass_id, guard_id: c.guard_id, registration_type: c.registration_type, personal_id_surrendered: c.personal_id_surrendered });
      return { log_id: ti.log_id };
    }
    const p = passes.find(x => x.pass_id === c.pass_id);
    if (!p || p.status !== 'available') throw new Error('Temporary pass is not available.');
    p.status = 'issued';
    const log_id = n++;
    logs.push({ log_id, visitor_id: log_id, pass_id: p.pass_id, pass_code: p.pass_code, ...c, time_in: now(), time_out: null, pass_returned: null });
    return { log_id };
  },
};