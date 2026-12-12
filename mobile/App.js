import React, { useEffect, useState } from 'react';
import { SafeAreaView, ScrollView, Text, TextInput, TouchableOpacity, Switch, View, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import V from './src/validation';
import { API } from './src/api';
import ActiveScreen from './ActiveScreen';

const empty = { full_name: '', contact_number: '', id_type: '', id_number: '', vehicle_plate: '', host_department: '', purpose: '', pass_id: null, personal_id_surrendered: true };

const Chip = ({ label, on, onPress }) => (
  <TouchableOpacity onPress={onPress} style={[s.chip, on && s.chipOn]}><Text style={on ? s.chipTxtOn : s.chipTxt}>{label}</Text></TouchableOpacity>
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

  const Field = ({ k, label, ...p }) => (
    <View style={s.field}>
      <Text style={s.lbl}>{label}</Text>
      <TextInput style={[s.in, err[k] && s.inBad]} value={f[k]} onChangeText={t => set(k, t)} {...p} />
      {err[k] ? <Text style={s.err}>{err[k]}</Text> : null}
    </View>
  );

  return (
    <SafeAreaView style={s.root}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
          <Text style={s.h1}>Walk-In Registration{API.MOCK ? ' (mock)' : ''}</Text>
          {banner && <Text style={[s.banner, banner.bad ? s.bad : s.ok]}>{banner.t}</Text>}
          <Field k="full_name" label="Full name *" autoCapitalize="words" />
          <Field k="contact_number" label="Contact number *" keyboardType="phone-pad" placeholder="09XXXXXXXXX" />
          <Text style={s.lbl}>ID type *</Text>
          <View style={s.row}>{V.ID_TYPES.map(t => <Chip key={t} label={t} on={f.id_type === t} onPress={() => set('id_type', t)} />)}</View>
          {err.id_type ? <Text style={s.err}>{err.id_type}</Text> : null}
          <Field k="id_number" label="ID number *" autoCapitalize="characters" />
          <Field k="vehicle_plate" label="Vehicle plate (optional)" autoCapitalize="characters" />
          <Text style={s.lbl}>Host department *</Text>
          <View style={s.row}>{V.DEPARTMENTS.map(t => <Chip key={t} label={t} on={f.host_department === t} onPress={() => set('host_department', t)} />)}</View>
          {err.host_department ? <Text style={s.err}>{err.host_department}</Text> : null}
          <Field k="purpose" label="Purpose *" />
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
  root: { flex: 1, backgroundColor: '#f6f7f9' }, body: { padding: 16, paddingTop: 40 },
  h1: { fontSize: 22, fontWeight: '700', marginBottom: 12 },
  field: { marginBottom: 10 }, lbl: { fontWeight: '600', marginTop: 8, marginBottom: 4 },
  in: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ccd', borderRadius: 8, padding: 10 },
  inBad: { borderColor: '#c0392b' }, err: { color: '#c0392b', marginTop: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: '#99a', borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: '#fff' },
  chipOn: { backgroundColor: '#1f5fbf', borderColor: '#1f5fbf' }, chipTxt: { color: '#222' }, chipTxtOn: { color: '#fff' },
  btn: { backgroundColor: '#1f5fbf', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 20 }, btnTxt: { color: '#fff', fontWeight: '700' },
  banner: { padding: 10, borderRadius: 8, marginBottom: 8, color: '#fff', fontWeight: '600' }, bad: { backgroundColor: '#c0392b' }, ok: { backgroundColor: '#1e8449' },
});

export default function App() {
  const [tab, setTab] = useState('reg');
  const Tab = ({ id, label }) => (
    <TouchableOpacity style={{ flex: 1, padding: 14, alignItems: 'center', backgroundColor: tab === id ? '#1f5fbf' : '#dde' }} onPress={() => setTab(id)}>
      <Text style={{ color: tab === id ? '#fff' : '#222', fontWeight: '700' }}>{label}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>{tab === 'reg' ? <RegisterScreen /> : <ActiveScreen />}</View>
      <View style={{ flexDirection: 'row' }}><Tab id="reg" label="Walk-In" /><Tab id="active" label="Active / Time Out" /></View>
    </View>
  );
}