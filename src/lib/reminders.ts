import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { addDays, formatDate, parseISO, todayISO } from '../rules';
import { CLOSED_STATUSES } from './meta';
import type { ClaimCase } from './types';

const KEY = 'claimdesk.remindersEnabled';
const MAX = 60; // iOS allows 64 scheduled notifications per app

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function remindersEnabled() {
  return (await AsyncStorage.getItem(KEY)) !== 'off';
}

export async function setRemindersEnabled(on: boolean) {
  await AsyncStorage.setItem(KEY, on ? 'on' : 'off');
  if (!on) await Notifications.cancelAllScheduledNotificationsAsync();
}

let channelOk = false;

/** Android channel. Never fatal: some environments (e.g. Expo Go) reject it, and the default channel still works. */
async function ensureChannel() {
  if (Platform.OS !== 'android' || channelOk) return;
  try {
    await Notifications.setNotificationChannelAsync('deadlines', {
      name: 'Claim deadlines',
      importance: Notifications.AndroidImportance.HIGH,
    });
    channelOk = true;
  } catch {
    channelOk = false;
  }
}

export async function ensurePermission(): Promise<boolean> {
  try {
    await ensureChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const req = await Notifications.requestPermissionsAsync();
    return req.granted;
  } catch {
    return false;
  }
}

/** 9:00 local time on the given ISO date. */
function at9(iso: string) {
  const d = parseISO(iso);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 9, 0, 0);
}

/**
 * Re-creates all local reminders from the current cases:
 * notice deadline (7 days, 1 day, same day), time bar (30, 7, 1 days), follow-up (same day).
 */
export async function syncReminders(cases: ClaimCase[]) {
  try {
    if (!(await remindersEnabled())) return;
    if (!(await ensurePermission())) return;

    await Notifications.cancelAllScheduledNotificationsAsync();
    const today = todayISO();
    const now = Date.now();
    const items: { when: Date; title: string; body: string; caseId: string }[] = [];

    for (const c of cases) {
      if (CLOSED_STATUSES.has(c.status)) continue;
      const push = (date: string | null, offsets: number[], title: (d: number) => string) => {
        if (!date) return;
        for (const off of offsets) {
          const day = addDays(date, -off);
          if (day < today) continue;
          const when = at9(day);
          if (when.getTime() <= now) continue;
          items.push({ when, title: title(off), body: `${c.reference} · ${c.title}`, caseId: c.id });
        }
      };
      if (c.status === 'open') {
        push(c.notice_deadline, [7, 1, 0], (d) => (d === 0 ? `Notice deadline TODAY (${formatDate(c.notice_deadline!)})` : `Notice deadline in ${d} day${d > 1 ? 's' : ''}`));
      }
      push(c.time_bar_date, [30, 7, 1], (d) => `Time bar in ${d} day${d > 1 ? 's' : ''} (${formatDate(c.time_bar_date!)})`);
      push(c.next_follow_up, [0], () => 'Follow-up due today');
    }

    items.sort((a, b) => a.when.getTime() - b.when.getTime());
    for (const it of items.slice(0, MAX)) {
      await Notifications.scheduleNotificationAsync({
        content: { title: it.title, body: it.body, data: { caseId: it.caseId } },
        trigger: channelOk
          ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date: it.when, channelId: 'deadlines' }
          : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: it.when },
      });
    }
  } catch {
    // Reminders are a convenience. Never let them break the app or spam the console.
  }
}
