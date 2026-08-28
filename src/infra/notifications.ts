import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { PlannedNotification } from '../lib/notify-plan';
import { IOS_PENDING_LIMIT } from '../lib/notify-plan';

export function pendingLimit(): number {
  return Platform.OS === 'ios' ? IOS_PENDING_LIMIT : Infinity;
}

export async function hasPermission(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}

export async function requestPermission(): Promise<boolean> {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/**
 * 予約する。1件でも失敗したら、その1件を飛ばして続ける
 * （枠が尽きた場合に全滅させない）。成功した identifier だけを返す。
 */
export async function scheduleAll(plan: PlannedNotification[]): Promise<string[]> {
  const ids: string[] = [];
  for (const item of plan) {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: { title: item.title, body: item.body, sound: 'default' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.date },
      });
      ids.push(id);
    } catch {
      // この1件は予約できなかった。残りを続ける
    }
  }
  return ids;
}

export async function cancel(ids: string[]): Promise<void> {
  for (const id of ids) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // すでに発火済み・存在しない場合は無視してよい
    }
  }
}

/** OS がいま保留している通知の identifier の集合 */
export async function pendingIds(): Promise<Set<string>> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return new Set(scheduled.map((n) => n.identifier));
  } catch {
    return new Set();
  }
}
