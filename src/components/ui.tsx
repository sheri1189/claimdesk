import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type RefreshControlProps,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addDays, formatDate, isValidISODate, todayISO } from '../rules';
import { font, radius, shadow, space, useStyles, useTheme, type Colors } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function tap() {
  Haptics.selectionAsync().catch(() => {});
}

// ------------------------------------------------------------------ Layout
export function Screen({
  children,
  scroll = true,
  edges = ['top'],
  refreshControl,
  contentStyle,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: ('top' | 'bottom')[];
  refreshControl?: React.ReactElement<RefreshControlProps>;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={edges}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={[{ padding: space.lg, paddingBottom: 120 }, contentStyle]}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1, padding: space.lg }, contentStyle]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Header({ title, subtitle, eyebrow, right }: { title: string; subtitle?: string; eyebrow?: string; right?: React.ReactNode }) {
  const s = useStyles(styles);
  return (
    <View style={s.header}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <Text style={s.eyebrow}>{eyebrow}</Text> : null}
        <Text style={s.title}>{title}</Text>
        {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const s = useStyles(styles);
  return (
    <View style={s.sectionHeader}>
      <Text style={s.sectionTitle}>{title}</Text>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={s.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const s = useStyles(styles);
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, style, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

// ------------------------------------------------------------------ Buttons
export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  style,
  size = 'md',
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  size?: 'sm' | 'md';
}) {
  const { c } = useTheme();
  const isDisabled = disabled || loading;
  const v = {
    primary: { bg: c.primary, fg: c.onPrimary, border: c.primary },
    secondary: { bg: c.primarySoft, fg: c.primary, border: c.primarySoft },
    danger: { bg: c.dangerSoft, fg: c.danger, border: c.dangerSoft },
    ghost: { bg: 'transparent', fg: c.primary, border: 'transparent' },
    outline: { bg: 'transparent', fg: c.text, border: c.borderStrong },
  }[variant];
  const h = size === 'sm' ? 40 : 52;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      disabled={isDisabled}
      style={({ pressed }) => [
        {
          height: h,
          borderRadius: radius.md,
          backgroundColor: v.bg,
          borderWidth: 1,
          borderColor: v.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: space.lg,
          gap: 8,
          opacity: isDisabled ? 0.55 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 16 : 19} color={v.fg} /> : null}
          <Text style={{ color: v.fg, fontSize: size === 'sm' ? font.sm : font.md, fontWeight: '700' }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, tone = 'default', size = 40 }: { icon: IconName; onPress: () => void; tone?: 'default' | 'primary' | 'danger'; size?: number }) {
  const { c } = useTheme();
  const bg = tone === 'primary' ? c.primary : tone === 'danger' ? c.dangerSoft : c.card;
  const fg = tone === 'primary' ? c.onPrimary : tone === 'danger' ? c.danger : c.text;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2.6,
        backgroundColor: bg,
        borderWidth: tone === 'default' ? 1 : 0,
        borderColor: c.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Ionicons name={icon} size={size * 0.5} color={fg} />
    </Pressable>
  );
}

// ------------------------------------------------------------------ Inputs
export function Field({
  label,
  hint,
  error,
  icon,
  secure,
  suffix,
  style,
  ...props
}: TextInputProps & { label?: string; hint?: string; error?: string | null; icon?: IconName; secure?: boolean; suffix?: string }) {
  const { c } = useTheme();
  const s = useStyles(styles);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const borderColor = error ? c.danger : focused ? c.primary : c.border;
  return (
    <View style={{ marginBottom: space.md }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={[s.inputWrap, { borderColor }, focused && { backgroundColor: c.bgElevated }, props.multiline && { alignItems: 'flex-start', paddingTop: 12 }]}>
        {icon ? <Ionicons name={icon} size={19} color={focused ? c.primary : c.faint} style={{ marginRight: 10 }} /> : null}
        <TextInput
          placeholderTextColor={c.faint}
          selectionColor={c.primary}
          secureTextEntry={secure ? hidden : props.secureTextEntry}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[s.input, props.multiline && { minHeight: 90, textAlignVertical: 'top', paddingTop: 0 }, style as StyleProp<TextStyle>]}
          {...props}
        />
        {suffix ? <Text style={{ color: c.muted, fontWeight: '600', marginLeft: 8 }}>{suffix}</Text> : null}
        {secure ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10} accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={c.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <View style={s.msgRow}>
          <Ionicons name="alert-circle" size={13} color={c.danger} />
          <Text style={[s.msg, { color: c.danger }]}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={[s.msg, { color: c.muted, marginTop: 5 }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** Date input as YYYY-MM-DD with quick chips (no native picker dependency). */
export function DateField({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const { c } = useTheme();
  const s = useStyles(styles);
  const invalid = value.length > 0 && !isValidISODate(value);
  const today = todayISO();
  return (
    <View style={{ marginBottom: space.md }}>
      <Field
        label={label}
        icon="calendar-outline"
        value={value}
        onChangeText={(t) => onChange(t.replace(/[^\d-]/g, '').slice(0, 10))}
        placeholder="YYYY-MM-DD  e.g. 2026-11-25"
        keyboardType="numbers-and-punctuation"
        autoCorrect={false}
        error={invalid ? 'Use a real date, e.g. 2026-11-25' : null}
        style={{ marginBottom: 0 }}
      />
      <View style={[s.chipRow, { marginTop: -4 }]}>
        <Chip label="Today" onPress={() => onChange(today)} />
        <Chip label="Yesterday" onPress={() => onChange(addDays(today, -1))} />
        <Chip label="-7 days" onPress={() => onChange(addDays(today, -7))} />
        {value ? <Chip label="Clear" onPress={() => onChange('')} /> : null}
        {isValidISODate(value) ? <Text style={{ color: c.primary, fontSize: font.xs, fontWeight: '700', marginLeft: 4 }}>{formatDate(value)}</Text> : null}
      </View>
      {hint ? <Text style={[s.msg, { color: c.muted, marginTop: 6 }]}>{hint}</Text> : null}
    </View>
  );
}

export function Chip({ label, onPress, active, icon }: { label: string; onPress: () => void; active?: boolean; icon?: IconName }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: radius.pill,
        backgroundColor: active ? c.primary : c.primarySoft,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      {icon ? <Ionicons name={icon} size={14} color={active ? c.onPrimary : c.primary} /> : null}
      <Text style={{ fontSize: font.xs, color: active ? c.onPrimary : c.primary, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { c } = useTheme();
  const s = useStyles(styles);
  return (
    <View style={{ marginBottom: space.md }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={s.segment}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => {
                tap();
                onChange(o.value);
              }}
              style={[s.segmentItem, active && s.segmentActive]}
              accessibilityState={{ selected: active }}
            >
              {o.icon ? <Ionicons name={o.icon} size={15} color={active ? c.primary : c.muted} /> : null}
              <Text style={[s.segmentText, active && { color: c.text }]} numberOfLines={1}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ToggleRow({ label, hint, value, onChange, icon }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; icon?: IconName }) {
  const { c } = useTheme();
  const s = useStyles(styles);
  return (
    <View style={s.toggleRow}>
      {icon ? (
        <View style={[s.iconTile, { backgroundColor: c.primarySoft }]}>
          <Ionicons name={icon} size={17} color={c.primary} />
        </View>
      ) : null}
      <View style={{ flex: 1, paddingRight: space.md }}>
        <Text style={s.toggleLabel}>{label}</Text>
        {hint ? <Text style={[s.msg, { color: c.muted, marginTop: 2 }]}>{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.primary, false: c.borderStrong }} thumbColor="#fff" />
    </View>
  );
}

// ------------------------------------------------------------------ Display
export function Badge({ text, color, soft, icon }: { text: string; color: string; soft: string; icon?: IconName }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: soft, alignSelf: 'flex-start' }}>
      {icon ? <Ionicons name={icon} size={12} color={color} /> : null}
      <Text style={{ fontSize: 11.5, fontWeight: '800', color }}>{text}</Text>
    </View>
  );
}

export function DeadlinePill({ days, closed }: { days: number | null; closed?: boolean }) {
  const { c } = useTheme();
  const t = deadlineTone(days, c, closed);
  return <Badge text={t.text} color={t.color} soft={t.soft} icon={t.icon} />;
}

export function deadlineTone(days: number | null, c: Colors, closed?: boolean): { text: string; color: string; soft: string; icon: IconName } {
  if (closed) return { text: 'Closed', color: c.muted, soft: c.cardAlt, icon: 'archive-outline' };
  if (days === null) return { text: 'No date', color: c.muted, soft: c.cardAlt, icon: 'help-circle-outline' };
  if (days < 0) return { text: `${Math.abs(days)}d overdue`, color: c.danger, soft: c.dangerSoft, icon: 'alert-circle' };
  if (days === 0) return { text: 'Due today', color: c.danger, soft: c.dangerSoft, icon: 'flame' };
  if (days <= 7) return { text: `${days}d left`, color: c.danger, soft: c.dangerSoft, icon: 'time' };
  if (days <= 30) return { text: `${days}d left`, color: c.warning, soft: c.warningSoft, icon: 'time-outline' };
  return { text: `${days}d left`, color: c.success, soft: c.successSoft, icon: 'checkmark-circle-outline' };
}

export function ErrorBox({ message }: { message: string | null | undefined }) {
  const { c } = useTheme();
  if (!message) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 10, backgroundColor: c.dangerSoft, padding: space.md, borderRadius: radius.md, marginBottom: space.md, alignItems: 'flex-start' }}>
      <Ionicons name="alert-circle" size={18} color={c.danger} />
      <Text style={{ color: c.danger, fontSize: font.sm, flex: 1, lineHeight: 20 }}>{message}</Text>
    </View>
  );
}

export function Notice({ children, tone = 'warning' }: { children: React.ReactNode; tone?: 'warning' | 'info' | 'success' }) {
  const { c } = useTheme();
  const m = {
    warning: { bg: c.warningSoft, fg: c.warning, icon: 'warning-outline' as IconName },
    info: { bg: c.primarySoft, fg: c.primary, icon: 'information-circle-outline' as IconName },
    success: { bg: c.successSoft, fg: c.success, icon: 'checkmark-circle-outline' as IconName },
  }[tone];
  return (
    <View style={{ flexDirection: 'row', gap: 10, backgroundColor: m.bg, padding: space.md, borderRadius: radius.md, marginBottom: space.sm }}>
      <Ionicons name={m.icon} size={16} color={m.fg} style={{ marginTop: 1 }} />
      <Text style={{ color: m.fg, fontSize: font.xs, lineHeight: 18, flex: 1, fontWeight: '500' }}>{children}</Text>
    </View>
  );
}

export function Loading({ label }: { label?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg, gap: 14 }}>
      <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="shield-checkmark" size={32} color="#fff" />
      </View>
      <ActivityIndicator color={c.primary} />
      {label ? <Text style={{ color: c.muted }}>{label}</Text> : null}
    </View>
  );
}

export function Row({ label, value, icon, last }: { label: string; value: React.ReactNode; icon?: IconName; last?: boolean }) {
  const { c } = useTheme();
  const s = useStyles(styles);
  return (
    <View style={[s.row, last && { borderBottomWidth: 0 }]}>
      {icon ? <Ionicons name={icon} size={16} color={c.faint} style={{ marginRight: 10 }} /> : null}
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue}>{value}</Text>
    </View>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: IconName; title: string; text: string; action?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xxl, paddingHorizontal: space.lg }}>
      <View style={{ width: 76, height: 76, borderRadius: 26, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: space.lg }}>
        <Ionicons name={icon} size={36} color={c.primary} />
      </View>
      <Text style={{ fontSize: font.lg, fontWeight: '800', color: c.text }}>{title}</Text>
      <Text style={{ fontSize: font.sm, color: c.muted, textAlign: 'center', marginTop: 6, lineHeight: 20, marginBottom: space.lg }}>{text}</Text>
      {action}
    </View>
  );
}

export function IconTile({ icon, color, soft, size = 40 }: { icon: IconName; color: string; soft: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 3, backgroundColor: soft, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={size * 0.48} color={color} />
    </View>
  );
}

export function ProgressBar({ value, color, track, height = 6 }: { value: number; color: string; track?: string; height?: number }) {
  const { c } = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track ?? c.border, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: color, borderRadius: height }} />
    </View>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const { c } = useTheme();
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || '?';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: c.primary, fontWeight: '800', fontSize: size * 0.38 }}>{initials}</Text>
    </View>
  );
}

const styles = (c: Colors, isDark: boolean) =>
  StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: space.lg, gap: space.md },
    eyebrow: { fontSize: font.xs, fontWeight: '700', color: c.primary, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 4 },
    title: { fontSize: font.xxl, fontWeight: '800', color: c.text, letterSpacing: -0.8 },
    subtitle: { fontSize: font.sm, color: c.muted, marginTop: 4, lineHeight: 20 },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.xl, marginBottom: space.md },
    sectionTitle: { fontSize: font.md, fontWeight: '800', color: c.text, letterSpacing: -0.2 },
    sectionAction: { fontSize: font.sm, fontWeight: '700', color: c.primary },
    card: { backgroundColor: c.card, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: c.border, marginBottom: space.md, ...shadow(c, isDark) },
    label: { fontSize: font.sm, fontWeight: '700', color: c.textSoft, marginBottom: 7 },
    inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.input, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 14, minHeight: 52 },
    input: { flex: 1, fontSize: font.md, color: c.text, paddingVertical: Platform.OS === 'ios' ? 14 : 10 },
    msgRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
    msg: { fontSize: font.xs },
    chipRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
    segment: { flexDirection: 'row', backgroundColor: isDark ? c.cardAlt : '#E8ECF3', borderRadius: radius.md, padding: 4, borderWidth: isDark ? 1 : 0, borderColor: c.border },
    segmentItem: { flex: 1, flexDirection: 'row', gap: 5, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm + 2 },
    segmentActive: { backgroundColor: c.card, ...shadow(c, isDark) },
    segmentText: { fontSize: font.sm, color: c.muted, fontWeight: '700' },
    toggleRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: space.md, marginBottom: space.md, gap: space.md },
    toggleLabel: { fontSize: font.sm, fontWeight: '700', color: c.text },
    iconTile: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
    rowLabel: { fontSize: font.sm, color: c.muted, flex: 1 },
    rowValue: { fontSize: font.sm, color: c.text, fontWeight: '700', flexShrink: 1, textAlign: 'right', maxWidth: '60%' },
  });
