// mobile/src/api.js
const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

export function createApi({ baseUrl, useMock = true } = {}) {
  const base = String(baseUrl || '').replace(/\/+$/, '');
  const passes = Array.from({ length: 10 }, (_, i) => ({
    pass_id: i + 1,
    pass_code: 'P-' + String(i + 1).padStart(3, '0'),
    status: 'available',
  }));
  const logs = [];
  let nextId = 1;

  async function http(path, opt) {
    let res;
    try {
      res = await fetch(`${base}/${path}`, opt);
    } catch {
      const err = new Error('Cannot reach the server. Check Wi-Fi and API_BASE_URL.');
      err.status = 0;
      throw err;
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(json.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return json;
  }

  const post = (path, body) =>
    http(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  return {
    async listPasses(status) {
      if (useMock) {
        const list = status ? passes.filter((p) => p.status === status) : passes;
        return { passes: list };
      }
      const q = status ? `?status=${encodeURIComponent(status)}` : '';
      return http(`passes.php${q}`);
    },

    async listLogs(params = {}) {
      if (useMock) {
        const list = params.status === 'active' ? logs.filter((l) => !l.time_out) : logs;
        return { logs: list };
      }
      try {
        return await http('logs.php');
      } catch {
        return { logs: [] };
      }
    },

    async registerVisitor(data) {
      if (!useMock) {
        return post('register_visitor.php', data);
      }
      const visitor_id = nextId++;
      const appointment_id = visitor_id;
      return { visitor_id, appointment_id, qr_token: `MOCK-${visitor_id}` };
    },

    async timeIn(payload) {
      if (!useMock) {
        return post('time_in.php', payload);
      }
      const pass = passes.find((p) => p.pass_id === payload.pass_id);
      if (!pass || pass.status !== 'available') {
        const err = new Error('Temporary pass is not available.');
        err.status = 409;
        throw err;
      }
      pass.status = 'issued';
      const log_id = nextId++;
      logs.push({
        log_id,
        visitor_id: payload.visitor_id,
        appointment_id: payload.appointment_id ?? null,
        pass_id: pass.pass_id,
        pass_code: pass.pass_code,
        guard_id: payload.guard_id,
        registration_type: payload.registration_type || 'walk_in',
        personal_id_surrendered: payload.personal_id_surrendered ?? 1,
        time_in: now(),
        time_out: null,
        pass_returned: null,
      });
      return { log_id };
    },
  };
}