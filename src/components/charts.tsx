import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { font, useTheme } from '../theme';

export interface Slice {
  label: string;
  value: number;
  color: string;
}

// ------------------------------------------------------------------ Donut / pie
export function DonutChart({
  data,
  size = 150,
  thickness = 20,
  centerValue,
  centerLabel,
}: {
  data: Slice[];
  size?: number;
  thickness?: number;
  centerValue?: string;
  centerLabel?: string;
}) {
  const { c } = useTheme();
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;
  const gap = data.filter((d) => d.value > 0).length > 1 ? 4 : 0;
  let offset = 0;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.border} strokeWidth={thickness} fill="none" />
          {total > 0 &&
            data
              .filter((d) => d.value > 0)
              .map((d) => {
                const len = (d.value / total) * circ;
                const dash = Math.max(len - gap, 0.5);
                const el = (
                  <Circle
                    key={d.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    stroke={d.color}
                    strokeWidth={thickness}
                    strokeDasharray={`${dash} ${circ - dash}`}
                    strokeDashoffset={-offset}
                    strokeLinecap="butt"
                    fill="none"
                  />
                );
                offset += len;
                return el;
              })}
        </G>
      </Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        {centerValue ? <Text style={{ fontSize: font.xl, fontWeight: '800', color: c.text }}>{centerValue}</Text> : null}
        {centerLabel ? <Text style={{ fontSize: 11, color: c.muted, fontWeight: '600' }}>{centerLabel}</Text> : null}
      </View>
    </View>
  );
}

export function Legend({ data, showPct = true, format }: { data: Slice[]; showPct?: boolean; format?: (v: number) => string }) {
  const { c } = useTheme();
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  return (
    <View style={{ gap: 9, flex: 1 }}>
      {data.map((d) => (
        <View key={d.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: d.color }} />
          <Text style={{ flex: 1, color: c.textSoft, fontSize: 13, fontWeight: '600' }} numberOfLines={1}>
            {d.label}
          </Text>
          <Text style={{ color: c.text, fontSize: 13, fontWeight: '800' }}>{format ? format(d.value) : d.value}</Text>
          {showPct ? <Text style={{ color: c.faint, fontSize: 11, width: 34, textAlign: 'right' }}>{Math.round((d.value / total) * 100)}%</Text> : null}
        </View>
      ))}
    </View>
  );
}

// ------------------------------------------------------------------ Vertical bar chart
export function BarChart({ data, height = 150, format }: { data: Slice[]; height?: number; format?: (v: number) => string }) {
  const { c } = useTheme();
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 10 }}>
        {data.map((d) => {
          const h = d.value === 0 ? 4 : Math.max(8, (d.value / max) * (height - 22));
          return (
            <View key={d.label} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: d.value ? c.text : c.faint, marginBottom: 4 }} numberOfLines={1}>{format ? format(d.value) : d.value}</Text>
              <View style={{ width: '72%', height: h, borderRadius: 8, backgroundColor: d.value ? d.color : c.border }} />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
        {data.map((d) => (
          <Text key={d.label} style={{ flex: 1, textAlign: 'center', fontSize: 11, color: c.muted, fontWeight: '600' }} numberOfLines={1}>
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------ Horizontal bars
export function HBarChart({ data, format }: { data: Slice[]; format?: (v: number) => string }) {
  const { c } = useTheme();
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={{ gap: 12 }}>
      {data.map((d) => (
        <View key={d.label}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
            <Text style={{ color: c.textSoft, fontSize: 13, fontWeight: '600' }}>{d.label}</Text>
            <Text style={{ color: c.text, fontSize: 13, fontWeight: '800' }}>{format ? format(d.value) : d.value}</Text>
          </View>
          <View style={{ height: 10, borderRadius: 6, backgroundColor: c.border, overflow: 'hidden' }}>
            <View style={{ width: `${(d.value / max) * 100}%`, height: '100%', backgroundColor: d.color, borderRadius: 6 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

// ------------------------------------------------------------------ Area / line chart
export interface Series {
  name: string;
  color: string;
  values: number[];
}

export function AreaChart({ series, labels, height = 170, format }: { series: Series[]; labels: string[]; height?: number; format?: (v: number) => string }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const padL = 40;
  const padB = 22;
  const padT = 10;
  const chartW = Math.max(0, width - padL - 6);
  const chartH = height - padB - padT;
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const niceMax = niceCeil(max);
  const n = labels.length;
  const x = (i: number) => padL + (n <= 1 ? chartW / 2 : (i / (n - 1)) * chartW);
  const y = (v: number) => padT + chartH - (v / niceMax) * chartH;
  const ticks = [0, 0.5, 1].map((t) => niceMax * t);

  function linePath(values: number[]) {
    return values
      .map((v, i) => {
        if (i === 0) return `M ${x(0)} ${y(v)}`;
        const px = x(i - 1);
        const py = y(values[i - 1]);
        const cx = (px + x(i)) / 2;
        return `C ${cx} ${py} ${cx} ${y(v)} ${x(i)} ${y(v)}`;
      })
      .join(' ');
  }

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Defs>
            {series.map((s, i) => (
              <LinearGradient key={s.name} id={`g${i}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={s.color} stopOpacity={0.32} />
                <Stop offset="1" stopColor={s.color} stopOpacity={0.02} />
              </LinearGradient>
            ))}
          </Defs>
          {ticks.map((t) => (
            <G key={t}>
              <Line x1={padL} x2={width - 6} y1={y(t)} y2={y(t)} stroke={c.border} strokeDasharray="4 4" strokeWidth={1} />
              <SvgText x={padL - 6} y={y(t) + 4} fontSize={10} fill={c.faint} textAnchor="end">
                {format ? format(t) : String(Math.round(t))}
              </SvgText>
            </G>
          ))}
          {series.map((s, i) => {
            const line = linePath(s.values);
            const area = `${line} L ${x(n - 1)} ${y(0)} L ${x(0)} ${y(0)} Z`;
            return (
              <G key={s.name}>
                <Path d={area} fill={`url(#g${i})`} />
                <Path d={line} stroke={s.color} strokeWidth={2.5} fill="none" />
                {s.values.map((v, j) => (
                  <Circle key={j} cx={x(j)} cy={y(v)} r={3.2} fill={c.card} stroke={s.color} strokeWidth={2} />
                ))}
              </G>
            );
          })}
          {labels.map((l, i) => (
            <SvgText key={l + i} x={x(i)} y={height - 5} fontSize={10.5} fill={c.muted} textAnchor="middle">
              {l}
            </SvgText>
          ))}
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 6, justifyContent: 'center' }}>
        {series.map((s) => (
          <View key={s.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 14, height: 4, borderRadius: 2, backgroundColor: s.color }} />
            <Text style={{ color: c.muted, fontSize: 12, fontWeight: '600' }}>{s.name}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------ Ring gauge (percentage)
export function RingGauge({ value, size = 84, color, label }: { value: number; size?: number; color: string; label?: string }) {
  const { c } = useTheme();
  const thickness = 9;
  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.border} strokeWidth={thickness} fill="none" />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={thickness}
            strokeDasharray={`${pct * circ} ${circ}`}
            strokeLinecap="round"
            fill="none"
          />
        </G>
      </Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 17, fontWeight: '800', color: c.text }}>{Math.round(pct * 100)}%</Text>
        {label ? <Text style={{ fontSize: 9.5, color: c.muted, fontWeight: '700' }}>{label}</Text> : null}
      </View>
    </View>
  );
}

function niceCeil(v: number) {
  if (v <= 10) return 10;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const m = v / p;
  const nice = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
  return nice * p;
}
