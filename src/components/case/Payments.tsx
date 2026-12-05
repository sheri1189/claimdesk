import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { money } from '../../lib/meta';
import type { ClaimCase } from '../../lib/types';
import { addPayment, deletePayment, type Payment } from '../../lib/workflow';
import { formatDate, isValidISODate, todayISO } from '../../rules';
import { radius, space, useTheme } from '../../theme';
import { RingGauge } from '../charts';
import { parseNum } from '../ClaimInputs';
import { Button, Card, DateField, ErrorBox, Field } from '../ui';

export function Payments(props: { item: ClaimCase; payments: Payment[]; organizationId: string; userId: string; onChange: () => void }) {
  const { c } = useTheme();
  const { item } = props;
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [payer, setPayer] = useState(item.carrier_name ?? '');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = props.payments.reduce((s, p) => s + Number(p.amount), 0);
  const rate = item.claimed_amount ? Math.min(1, total / item.claimed_amount) : 0;
  const outstanding = item.claimed_amount != null ? Math.max(0, item.claimed_amount - total) : null;

  async function save() {
    setError(null);
    const n = parseNum(amount);
    if (!n || n <= 0) return setError('Enter the amount received.');
    if (!isValidISODate(date)) return setError('Enter the date received as YYYY-MM-DD.');
    setBusy(true);
    try {
      await addPayment({ caseId: item.id, organizationId: props.organizationId, userId: props.userId, amount: n, currency: item.currency, receivedOn: date, payer, reference: ref });
      setOpen(false);
      setAmount('');
      setRef('');
      props.onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  }

  function remove(p: Payment) {
    Alert.alert('Delete payment?', `${money(p.amount, p.currency)} on ${formatDate(p.received_on)}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { try { await deletePayment(p.id); props.onChange(); } catch (e) { Alert.alert('Could not delete', e instanceof Error ? e.message : ''); } } },
    ]);
  }

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <RingGauge value={rate} color={c.success} label="RECOVERED" />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: c.muted, fontSize: 12.5 }}>Claimed</Text>
          <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>{money(item.claimed_amount, item.currency)}</Text>
          <Text style={{ color: c.muted, fontSize: 12.5 }}>Received</Text>
          <Text style={{ color: c.success, fontSize: 18, fontWeight: '800' }}>{money(total, item.currency)}</Text>
          {outstanding != null ? <Text style={{ color: c.muted, fontSize: 12.5 }}>Outstanding <Text style={{ color: c.warning, fontWeight: '800' }}>{money(outstanding, item.currency)}</Text></Text> : null}
        </View>
      </View>

      <View style={{ marginTop: space.md }}>
        {props.payments.map((p) => (
          <Pressable key={p.id} onLongPress={() => remove(p)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.border }}>
            <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: c.successSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="arrow-down" size={17} color={c.success} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: '700' }}>{p.payer || 'Payment'}</Text>
              <Text style={{ color: c.faint, fontSize: 12 }}>{formatDate(p.received_on)}{p.reference ? ` · ${p.reference}` : ''}</Text>
            </View>
            <Text style={{ color: c.success, fontWeight: '800' }}>+{money(p.amount, p.currency)}</Text>
          </Pressable>
        ))}
        {props.payments.length ? <Text style={{ color: c.faint, fontSize: 11.5, marginTop: 4 }}>Long-press a payment to delete it.</Text> : null}
      </View>

      <Button title="Record payment" icon="add-circle-outline" variant="secondary" onPress={() => setOpen(true)} style={{ marginTop: space.md }} />

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: c.overlay }}>
          <View style={{ backgroundColor: c.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '90%' }}>
            <ScrollView contentContainerStyle={{ padding: space.xl }} keyboardShouldPersistTaps="handled">
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.lg }}>
                <Text style={{ color: c.text, fontSize: 20, fontWeight: '800' }}>Record payment</Text>
                <Pressable hitSlop={10} onPress={() => setOpen(false)}><Ionicons name="close" size={24} color={c.muted} /></Pressable>
              </View>
              <ErrorBox message={error} />
              <Field label="Amount received" icon="cash-outline" suffix={item.currency} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="e.g. 2,500" />
              <DateField label="Date received" value={date} onChange={setDate} />
              <Field label="Paid by" icon="business-outline" value={payer} onChangeText={setPayer} placeholder="Carrier or insurer" />
              <Field label="Payment reference" icon="receipt-outline" value={ref} onChangeText={setRef} placeholder="e.g. bank ref or cheque no." />
              <Button title="Save payment" icon="checkmark-circle-outline" onPress={save} loading={busy} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Card>
  );
}
