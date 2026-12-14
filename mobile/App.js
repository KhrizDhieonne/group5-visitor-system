import React, { useEffect, useState } from 'react';
import { SafeAreaView, ScrollView, Text, TextInput, TouchableOpacity, Switch, View, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import V from './src/validation';
import { API } from './src/api';
import ActiveScreen from './ActiveScreen';
import ScanScreen from './ScanScreen';

const empty = { full_name: '', contact_number: '', id_type: '', id_number: '', vehicle_plate: '', host_department: '', purpose: '', pass_id: null, personal_id_surrendered: true };

const Chip = ({ label, on, onPress }) => (
  <TouchableOpacity onPress={onPress} style={[s.chip, on && s.chipOn]}><Text style={on ? s.chipTxtOn : s.chipTxt}>{label}</Text></TouchableOpacity>
);

// Defined OUTSIDE the screen so the keyboard stays open while typing
const Field = ({ label, error, ...p }) => (
  <View style={s.field}>
    <Text style={s.lbl}>{label}</Text>
    <TextInput style={[s.in, error && s.inBad]} {...p} />
    {error ? <Text style={s.err}>{error}</Text> : null}
  </View>
);

const Tab = ({ id, label, tab, setTab }) => (
  <TouchableOpacity
    style={{ flex: 1, padding: 14, alignItems: 'center', backgroundColor: tab === id ? '#7B1E2B' : '#FFF1BF', borderTopWidth: 4, borderTopColor: tab === id ? '#FFC72C' : 'transparent' }}
    onPress={() => setTab(id)}>
    <Text style={{ color: tab === id ? '#fff' : '#7B1E2B', fontWeight: '700' }}>{label}</Text>
  </TouchableOpacity>
);

function RegisterScreen() {
  const [f, setF] = useState(empty), [err, setErr] = useState({}), [passes, setPasses] = useState([]);
  const [busy, setBusy] = useState(false), [banner, setBanner] = useState(null);
  const set = (k, v) => { setF(p => ({ ...p, [k]: v })); setErr(p => ({ ...p, [k]: undefined })); };
  const refresh = () => API.getAvailablePasses().then(setPasses).catch(e => setBanner({ bad: true, t: e.message }));
  useEffect(() => { refresh(); }, []);

  async function submit() {
    if (busy) return;
    setBanner(null);
    let active = [];
    try { active = await API.getActiveLogs(); } catch (e) { return setBanner({ bad: true, t: e.message }); }
    const v = V.visitor({ ...f, guard_id: 1 }, active);
    if (!v.ok) { setErr(v.errors); return setBanner({ bad: true, t: 'Please fix the highlighted fields.' }); }
    setBusy(true);
    try {
      const r = await API.registerWalkIn(v.clean);
      setBanner({ t: 'Checked in. Log #' + r.log_id + '. Pass issued.' });
      setF(empty); setErr({});
    } catch (e) { setBanner({ bad: true, t: e.message }); }
    setBusy(false); refresh();
  }

  return (
    <SafeAreaView style={s.root}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
          <Text style={s.h1}>Walk-In Registration{API.MOCK ? ' (mock)' : ''}</Text>
          {banner && <Text style={[s.banner, banner.bad ? s.bad : s.ok]}>{banner.t}</Text>}
          <Field label="Full name *" value={f.full_name} onChangeText={t => set('full_name', t)} error={err.full_name} autoCapitalize="words" />
          <Field label="Contact number *" value={f.contact_number} onChangeText={t => set('contact_number', t)} error={err.contact_number} keyboardType="phone-pad" placeholder="09XXXXXXXXX" />
          <Text style={s.lbl}>ID type *</Text>
          <View style={s.row}>{V.ID_TYPES.map(t => <Chip key={t} label={t} on={f.id_type === t} onPress={() => set('id_type', t)} />)}</View>
          {err.id_type ? <Text style={s.err}>{err.id_type}</Text> : null}
          <Field label="ID number *" value={f.id_number} onChangeText={t => set('id_number', t)} error={err.id_number} autoCapitalize="characters" />
          <Field label="Vehicle plate (optional)" value={f.vehicle_plate} onChangeText={t => set('vehicle_plate', t)} error={err.vehicle_plate} autoCapitalize="characters" />
          <Text style={s.lbl}>Host department *</Text>
          <View style={s.row}>{V.DEPARTMENTS.map(t => <Chip key={t} label={t} on={f.host_department === t} onPress={() => set('host_department', t)} />)}</View>
          {err.host_department ? <Text style={s.err}>{err.host_department}</Text> : null}
          <Field label="Purpose *" value={f.purpose} onChangeText={t => set('purpose', t)} error={err.purpose} />
          <Text style={s.lbl}>Temporary pass *</Text>
          <View style={s.row}>
            {passes.length ? passes.map(p => <Chip key={p.pass_id} label={p.pass_code} on={f.pass_id === p.pass_id} onPress={() => set('pass_id', p.pass_id)} />) : <Text>No passes available.</Text>}
          </View>
          {err.pass_id ? <Text style={s.err}>{err.pass_id}</Text> : null}
          <View style={[s.row, { alignItems: 'center', marginTop: 12 }]}>
            <Switch value={!!f.personal_id_surrendered} onValueChange={v => set('personal_id_surrendered', v)} />
            <Text> Personal ID surrendered</Text>
          </View>
          <TouchableOpacity style={[s.btn, busy && { opacity: 0.5 }]} onPress={submit} disabled={busy}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Register & Time In</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFBF0' }, body: { padding: 16, paddingTop: 40 },
  h1: { fontSize: 22, fontWeight: '700', marginBottom: 12, color: '#7B1E2B' },
  field: { marginBottom: 10 }, lbl: { fontWeight: '600', marginTop: 8, marginBottom: 4, color: '#2A1B1B' },
  in: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9C9A3', borderRadius: 8, padding: 10 },
  inBad: { borderColor: '#c0392b' }, err: { color: '#c0392b', marginTop: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: '#C9A227', borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: '#fff' },
  chipOn: { backgroundColor: '#7B1E2B', borderColor: '#FFC72C' }, chipTxt: { color: '#2A1B1B' }, chipTxtOn: { color: '#fff' },
  btn: { backgroundColor: '#7B1E2B', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 20, borderBottomWidth: 4, borderBottomColor: '#FFC72C' }, btnTxt: { color: '#fff', fontWeight: '700' },
  banner: { padding: 10, borderRadius: 8, marginBottom: 8, color: '#fff', fontWeight: '600' }, bad: { backgroundColor: '#c0392b' }, ok: { backgroundColor: '#1e8449' },
});

export default function App() {
  const [tab, setTab] = useState('reg');
  const screen = tab === 'reg' ? <RegisterScreen /> : tab === 'scan' ? <ScanScreen /> : <ActiveScreen />;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>{screen}</View>
      <View style={{ flexDirection: 'row' }}>
        <Tab id="reg" label="Walk-In" tab={tab} setTab={setTab} />
        <Tab id="scan" label="Scan QR" tab={tab} setTab={setTab} />
        <Tab id="active" label="Active" tab={tab} setTab={setTab} />
      </View>
    </View>
  );
}