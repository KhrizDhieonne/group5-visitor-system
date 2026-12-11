// mobile/src/validation.js
export const ID_TYPES = ['Driver License', 'Passport', 'UMID', 'National ID', 'Voter ID', 'Other'];
export const DEPARTMENTS = ['Registrar', 'Accounting', 'Admissions', 'HR', 'IT Office', 'Clinic'];

const clean = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');

export function validateVisitor(d = {}) {
  const errors = {};
  const data = {
    full_name: clean(d.full_name),
    contact_number: clean(d.contact_number).replace(/[\s-]/g, ''),
    id_type: d.id_type,
    id_number: clean(d.id_number),
    vehicle_plate: clean(d.vehicle_plate).toUpperCase() || null,
    host_department: clean(d.host_department),
    purpose: clean(d.purpose),
  };

  if (!data.full_name) errors.full_name = 'Full name is required.';
  else if (!/^[A-Za-z .,'-]{2,100}$/.test(data.full_name)) errors.full_name = 'Letters only, 2-100 characters.';

  if (!data.contact_number) errors.contact_number = 'Contact number is required.';
  else if (!/^(09\d{9}|\+639\d{9})$/.test(data.contact_number)) errors.contact_number = 'Use 09XXXXXXXXX or +639XXXXXXXXX.';

  if (!ID_TYPES.includes(data.id_type)) errors.id_type = 'Select an ID type.';

  if (!data.id_number) errors.id_number = 'ID number is required.';
  else if (!/^[A-Za-z0-9-]{4,30}$/.test(data.id_number)) errors.id_number = '4-30 letters, digits or dashes.';

  if (data.vehicle_plate && !/^[A-Z0-9 -]{5,10}$/.test(data.vehicle_plate)) {
    errors.vehicle_plate = 'Plate must be 5-10 characters.';
  }

  if (!data.host_department) errors.host_department = 'Host department is required.';
  if (data.purpose.length < 3) errors.purpose = 'Purpose is required (min 3 characters).';

  return { ok: Object.keys(errors).length === 0, errors, data };
}

export function validateTimeIn(d = {}) {
  const errors = {};
  if (!d.visitor_id) errors.visitor_id = 'Visitor record is missing.';
  if (!d.pass_id) errors.pass_id = 'Select an available pass.';
  if (!d.guard_id) errors.guard_id = 'Guard ID is missing.';
  return { ok: Object.keys(errors).length === 0, errors };
}

export function findActiveDuplicate(logs = [], idNumber = '') {
  if (!idNumber) return null;
  const target = String(idNumber).trim().toLowerCase();
  return logs.find((l) => !l.time_out && String(l.id_number ?? '').trim().toLowerCase() === target) || null;
}

export function friendlyMessage(err) {
  if (!err) return 'Something went wrong.';
  if (typeof err === 'string') return err;
  return err.message || 'Request failed.';
}