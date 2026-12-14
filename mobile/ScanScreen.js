import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, Switch, Alert, StyleSheet } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { API } from './src/api';

export default function ScanScreen() {
  const [perm, askPerm] = useCameraPermissions();
  const [locked, setLocked] = useState(false), [busy, setBusy] = useState(false);
  const [rec, setRec] = useState(null), [openLog, setOpenLog] = useState(null), [passes, setPasses] = useState([]);
  const [pass, setPass] = useState(null), [idIn, setIdIn] = useState(true), [msg, setMsg] = useState(null), [manual, setManual] = useState('');

  const reset = () => { setRec(null); setOpenLog(null); setPass(null); setMsg(null); setManual(''); setLocked(false); };

  async function lookup(raw) {
    if (locked) return;
    setLocked(true); setMsg(null);
    const token = String(raw || '').trim();
    if (!/^[A-Za-z0-9-]{8,64}$/.test(token)) return setMsg({ bad: true, t: 'Not a valid visitor QR code.' });
    setBusy(true);
    try {
      const data = await API.verifyQr(token);
      const active = await API.getActiveLogs();
      setOpenLog(active.find(l => String(l.visitor_id) === String(data.visitor_id)) || null);
      setPasses(await API.getAvailablePasses());
      setRec(data);
    } catch (e) { setMsg({ bad: true, t: e.message }); }
    setBusy(false);
  }

  async function timeIn() {
    if (busy) return;
    if (!pass) return setMsg({ bad: true, t: 'Select an available pass.' });
    setBusy(true);
    try {
      const r = await API.timeInQr({ data: rec, pass_id: pass, personal_id_surrendered: idIn ? 1 : 0 });
      setRec(null); setMsg({ t: 'Time-in recorded. Log #' + r.log_id });
    } catch (e) { setMsg({ bad: true, t: e.message }); }
    setBusy(false);
  }

  async function timeOut(returned) {
    setBusy(true);
    try {
      await API.timeOut({ log_id: openLog.log_id, pass_returned: returned ? 1 : 0 });
      setRec(null); setMsg({ t: 'Time-out recorded.' });
    } catch (e) { setMsg({ bad: true, t: e.message }); }
    setBusy(false);
  }
  const askOut = () => Alert.alert('Time out ' + rec.full_name, 'Was the pass returned?', [
    { text: 'Returned', onPress: () => timeOut(true) },
    { text: 'Lost', style: 'destructive', onPress: () => timeOut(false) },
    { text: 'Cancel', style: 'cancel' },
  ]);

  if (!perm) return <View style={s.root} />;
  if (!perm.granted) return (
    <View style={s.root}><Text style={s.h1}>Camera access needed</Text>
      <TouchableOpacity style={s.btn} onPress={askPerm}><Text style={s.btnTxt}>Allow camera</Text></TouchableOpacity></View>
  );

  const blocked = rec && !openLog && (rec.status === 'completed' || rec.status === 'cancelled');
  return (
    <ScrollView style={s.root} contentContainerStyle={{ paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
      <Text style={s.h1}>Scan Visitor QR</Text>
      {msg ? <Text style={[s.banner, msg.bad ? s.bad : s.ok]}>{msg.t}</Text> : null}
      {!rec ? (
        <>
          {!locked && <CameraView style={s.cam} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => lookup(data)} />}
          {locked && <TouchableOpacity style={s.btn} onPress={reset}><Text style={s.btnTxt}>Scan again</Text></TouchableOpacity>}
          <Text style={s.lbl}>Or type the QR code</Text>
          <TextInput style={s.in} value={manual} onChangeText={setManual} autoCapitalize="none" placeholder="QR token" />
          <TouchableOpacity style={s.btn2} onPress={() => { setLocked(false); lookup(manual); }}><Text style={s.btnTxt}>Look up</Text></TouchableOpacity>
          {API.MOCK && (<View style={{ marginTop: 10 }}><Text style={s.lbl}>Mock mode demo codes</Text>
            {['DEMO-QR-1', 'DEMO-QR-2'].map(t => <TouchableOpacity key={t} style={s.btn2} onPress={() => { setLocked(false); lookup(t); }}><Text style={s.btnTxt}>{t}</Text></TouchableOpacity>)}</View>)}
        </>
      ) : (
        <View style={s.card}>
          <Text style={s.name}>{rec.full_name}</Text>
          <Text>{rec.id_type} {rec.id_number} · {rec.contact_number}</Text>
          <Text>{rec.host_department} · {rec.purpose}</Text>
          <Text style={s.small}>Appointment status: {rec.status}{openLog ? ' (currently inside, pass ' + openLog.pass_code + ')' : ''}</Text>
          {openLog ? (
            <TouchableOpacity style={s.btn} onPress={askOut} disabled={busy}><Text style={s.btnTxt}>Time out</Text></TouchableOpacity>
          ) : blocked ? (
            <Text style={[s.banner, s.bad]}>This appointment is already {rec.status}. Cannot time in again.</Text>
          ) : (
            <>
              <Text style={s.lbl}>Temporary pass *</Text>
              <View style={s.row}>{passes.length ? passes.map(p => (
                <TouchableOpacity key={p.pass_id} onPress={() => setPass(p.pass_id)} style={[s.chip, pass === p.pass_id && s.chipOn]}>
                  <Text style={{ color: pass === p.pass_id ? '#fff' : '#2A1B1B' }}>{p.pass_code}</Text></TouchableOpacity>)) : <Text>No passes available.</Text>}</View>
              <View style={[s.row, { alignItems: 'center', marginTop: 10 }]}>
                <Switch trackColor={{ true: '#FFC72C', false: '#ccc' }} thumbColor="#7B1E2B" value={idIn} onValueChange={setIdIn} /><Text> Personal ID surrendered</Text></View>
              <TouchableOpacity style={[s.btn, busy && { opacity: 0.5 }]} onPress={timeIn} disabled={busy}><Text style={s.btnTxt}>Time in</Text></TouchableOpacity>
            </>
          )}
          <TouchableOpacity style={s.btn2} onPress={reset}><Text style={s.btnTxt}>Cancel / scan another</Text></TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFBF0', padding: 16, paddingTop: 60 },
  h1: { fontSize: 22, fontWeight: '700', marginBottom: 12, color: '#7B1E2B' }, lbl: { fontWeight: '600', marginTop: 12, marginBottom: 4 },
  cam: { height: 300, borderRadius: 12, overflow: 'hidden', marginBottom: 8, borderWidth: 3, borderColor: '#FFC72C' },
  in: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9C9A3', borderRadius: 8, padding: 10 },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 14, borderWidth: 1, borderColor: '#E3D6B8', borderLeftWidth: 5, borderLeftColor: '#FFC72C' },
  name: { fontSize: 18, fontWeight: '700', color: '#7B1E2B' }, small: { color: '#666', marginTop: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: '#C9A227', borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: '#fff' }, chipOn: { backgroundColor: '#7B1E2B', borderColor: '#FFC72C' },
  btn: { backgroundColor: '#7B1E2B', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 14, borderBottomWidth: 4, borderBottomColor: '#FFC72C' },
  btn2: { backgroundColor: '#4A1420', padding: 12, borderRadius: 10, alignItems: 'center', marginTop: 8 }, btnTxt: { color: '#fff', fontWeight: '700' },
  banner: { padding: 10, borderRadius: 8, marginBottom: 8, color: '#fff', fontWeight: '600' }, bad: { backgroundColor: '#c0392b' }, ok: { backgroundColor: '#1e8449' },
});