// web/js/api.js - set MOCK=false once your groupmate's PHP/MySQL is running.
// Live mode also needs api/logs.php (not in the repo yet) returning {logs:[...]} - see shapes in seed().
const API = (() => {
  const MOCK = true;
  const BASE = 'http://localhost/group5-visitor-system/api';
  const K = 'g5_mock';
  const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
  const fresh = () => ({ n: 1, passes: Array.from({ length: 10 }, (_, i) => ({ pass_id: i + 1, pass_code: 'P-' + String(i + 1).padStart(3, '0'), status: 'available' })), logs: [] });
  const load = () => { try { return JSON.parse(localStorage.getItem(K)) || fresh(); } catch { return fresh(); } };
  const save = s => localStorage.setItem(K, JSON.stringify(s));
  async function http(path, opt) {
    let r;
    try { r = await fetch(BASE + '/' + path, opt); } catch { throw new Error('Cannot reach the server.'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Request failed (' + r.status + ')');
    return j;
  }
  const post = (p, b) => http(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });

  return {
    MOCK,
    async getPasses(status) { // GET passes.php?status=
      if (!MOCK) return (await http('passes.php' + (status ? '?status=' + status : ''))).passes;
      return load().passes.filter(p => !status || p.status === status);
    },
    async getLogs() { // GET logs.php (assumed)
      return MOCK ? load().logs : (await http('logs.php')).logs;
    },
    async timeOut({ log_id, pass_returned }) { // POST time_out.php
      if (!MOCK) return post('time_out.php', { log_id, pass_returned });
      const s = load(), l = s.logs.find(x => x.log_id === log_id);
      if (!l) throw new Error('Log record not found');
      if (l.time_out) throw new Error('Visitor has already timed out');
      l.time_out = now(); l.pass_returned = pass_returned;
      s.passes.find(p => p.pass_id === l.pass_id).status = pass_returned ? 'available' : 'lost';
      save(s); return { message: 'Time-out recorded successfully' };
    },
    seed() { // mock only
      const s = load(), names = ['Ana Reyes', 'Ben Cruz', 'Carla Lim'], deps = ['Registrar', 'HR', 'IT Office'];
      names.forEach((n, i) => {
        const p = s.passes.find(x => x.status === 'available'); if (!p) return;
        p.status = 'issued';
        s.logs.push({ log_id: s.n++, visitor_id: s.n, appointment_id: null, pass_id: p.pass_id, pass_code: p.pass_code, full_name: n, contact_number: '0917000000' + i, id_type: 'UMID', id_number: 'DEMO-' + s.n, vehicle_plate: null, host_department: deps[i], purpose: 'Inquiry', registration_type: 'walk_in', time_in: now(), time_out: null, pass_returned: null, personal_id_surrendered: 1 });
      });
      save(s);
    },
    reset() { localStorage.removeItem(K); },
  };
})();