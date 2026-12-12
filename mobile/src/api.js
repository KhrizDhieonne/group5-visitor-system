// mobile/src/api.js - set MOCK=false and BASE to your PC's LAN IP when PHP/MySQL is running.
const MOCK = true;
const BASE = 'http://192.168.1.100/group5-visitor-system/api'; // change to your PC IP + API folder name
const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const passes = Array.from({ length: 10 }, (_, i) => ({ pass_id: i + 1, pass_code: 'P-' + String(i + 1).padStart(3, '0'), status: 'available' }));
const logs = []; let n = 1;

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
  async timeOut({ log_id, pass_returned }) {
    if (!MOCK) return post('time_out.php', { log_id, pass_returned });
    const l = logs.find(x => x.log_id === log_id);
    if (!l) throw new Error('Log record not found');
    if (l.time_out) throw new Error('Visitor has already timed out');
    l.time_out = now(); l.pass_returned = pass_returned;
    passes.find(p => p.pass_id === l.pass_id).status = pass_returned ? 'available' : 'lost';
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