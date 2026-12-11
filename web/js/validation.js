// web/js/validation.js - rules mirror api/*.php fields. Mobile copy: mobile/src/validation.js
const V = (() => {
  const ID_TYPES = ['Driver License', 'Passport', 'UMID', 'National ID', 'Voter ID', 'Other'];
  const DEPARTMENTS = ['Registrar', 'Accounting', 'Admissions', 'HR', 'IT Office', 'Clinic'];
  const clean = s => String(s ?? '').trim().replace(/\s+/g, ' ');

  // visitor(): register_visitor.php + time_in.php fields. activeLogs = logs with time_out === null
  function visitor(d, activeLogs = []) {
    const e = {};
    const c = {
      full_name: clean(d.full_name),
      contact_number: clean(d.contact_number).replace(/[\s-]/g, ''),
      id_type: d.id_type,
      id_number: clean(d.id_number),
      vehicle_plate: clean(d.vehicle_plate).toUpperCase() || null,
      host_department: clean(d.host_department),
      purpose: clean(d.purpose),
      pass_id: d.pass_id ? Number(d.pass_id) : null,
      guard_id: Number(d.guard_id) || 1,
      registration_type: 'walk_in',
      personal_id_surrendered: d.personal_id_surrendered === false || d.personal_id_surrendered === 0 ? 0 : 1,
    };
    if (!c.full_name) e.full_name = 'Full name is required.';
    else if (!/^[A-Za-z .,'-]{2,100}$/.test(c.full_name)) e.full_name = 'Letters only, 2-100 characters.';
    if (!c.contact_number) e.contact_number = 'Contact number is required.';
    else if (!/^(09\d{9}|\+639\d{9})$/.test(c.contact_number)) e.contact_number = 'Use 09XXXXXXXXX or +639XXXXXXXXX.';
    if (!ID_TYPES.includes(c.id_type)) e.id_type = 'Select an ID type.';
    if (!c.id_number) e.id_number = 'ID number is required.';
    else if (!/^[A-Za-z0-9-]{4,30}$/.test(c.id_number)) e.id_number = '4-30 letters, digits or dashes.';
    if (c.vehicle_plate && !/^[A-Z0-9 -]{5,10}$/.test(c.vehicle_plate)) e.vehicle_plate = 'Plate must be 5-10 characters.';
    if (!c.host_department) e.host_department = 'Host department is required.';
    if (c.purpose.length < 3) e.purpose = 'Purpose is required (min 3 characters).';
    if (!c.pass_id) e.pass_id = 'Select an available pass.';
    if (!e.id_number && activeLogs.some(l => !l.time_out && String(l.id_number).toLowerCase() === c.id_number.toLowerCase()))
      e.id_number = 'Duplicate: this ID is already checked in.';
    return { ok: !Object.keys(e).length, errors: e, clean: c };
  }

  // timeOut(): time_out.php needs log_id; pass_returned defaults to 1
  function timeOut(d) {
    if (!d.log_id) return { ok: false, error: 'log_id is required.' };
    return { ok: true, clean: { log_id: Number(d.log_id), pass_returned: d.pass_returned === 0 || d.pass_returned === false ? 0 : 1 } };
  }

  function dateRange(from, to) {
    return from && to && from > to ? { ok: false, error: '"From" date cannot be after "To" date.' } : { ok: true };
  }
  return { ID_TYPES, DEPARTMENTS, visitor, timeOut, dateRange };
})();