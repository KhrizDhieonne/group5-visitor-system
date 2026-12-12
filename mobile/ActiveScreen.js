import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Alert, StyleSheet, RefreshControl } from 'react-native';
import V from './src/validation';
import { API } from './src/api';

export default function ActiveScreen() {
  const [rows, setRows] = useState([]), [busy, setBusy] = useState(false), [msg, setMsg] = useState(null);
  const load = useCallback(async () => {
    setBusy(true);
    try { setRows(await API.getActiveLogs()); setMsg(null); } catch (e) { setMsg(e.message); }
    setBusy(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const out = (l, returned) => {
    const v = V.timeOut({ log_id: l.log_id, pass_returned: returned ? 1 : 0 });
    if (!v.ok) return setMsg(v.error);
    API.timeOut(v.clean).then(load).catch(e => setMsg(e.message));
  };
  const ask = l => Alert.alert('Time out ' + l.full_name, 'Was pass ' + l.pass_code + ' returned?', [
    { text: 'Returned', onPress: () => out(l, true) },
    { text: 'Lost', style: 'destructive', onPress: () => out(l, false) },
    { text: 'Cancel', style: 'cancel' },
  ]);

  return (
    <View style={s.root}>
      <Text style={s.h1}>Active Visitors ({rows.length})</Text>
      {msg ? <Text style={s.err}>{msg}</Text> : null}
      <FlatList data={rows} keyExtractor={l => String(l.log_id)}
        refreshControl={<RefreshControl refreshing={busy} onRefresh={load} />}
        ListEmptyComponent={<Text>No active visitors.</Text>}
        renderItem={({ item: l }) => (
          <View style={s.card}>
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{l.full_name}</Text>
              <Text>{l.host_department} · Pass {l.pass_code}</Text>
              <Text style={s.small}>In: {l.time_in}</Text>
            </View>
            <TouchableOpacity style={s.btn} onPress={() => ask(l)}><Text style={s.btnTxt}>Time out</Text></TouchableOpacity>
          </View>
        )} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f6f7f9', padding: 16, paddingTop: 40 },
  h1: { fontSize: 22, fontWeight: '700', marginBottom: 12 }, err: { color: '#c0392b', marginBottom: 8 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 8, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#ddd' },
  name: { fontWeight: '700' }, small: { color: '#666', fontSize: 12 },
  btn: { backgroundColor: '#1f5fbf', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 }, btnTxt: { color: '#fff', fontWeight: '600' },
});