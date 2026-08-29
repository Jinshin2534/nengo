import type { Letter } from './types';
import { addDays, monthsBetween } from './date';

/** 開封日から何日後に鳴らすか。0 = 開封日当日 */
export const REMINDER_OFFSET_DAYS = [0, 3, 7] as const;

export const NOTIFICATIONS_PER_LETTER = REMINDER_OFFSET_DAYS.length;

/** iOS が保留できるローカル通知の上限。超えた分は静かに落ちる */
export const IOS_PENDING_LIMIT = 64;

const APP_NAME = '年後';

export type PlannedNotification = {
  date: Date;
  title: string;
  /** 見出しまでしか含めない。手紙の本文は絶対に載せない */
  body: string;
};

export function planNotifications(
  title: string,
  writtenAt: Date,
  openAt: Date,
): PlannedNotification[] {
  const years = Math.floor(monthsBetween(writtenAt, openAt) / 12);
  const who = years >= 1 ? `${years}年前のあなた` : 'かつてのあなた';
  return REMINDER_OFFSET_DAYS.map((days) => ({
    date: addDays(openAt, days),
    title: APP_NAME,
    body: `${who}から手紙が届いています ─ ${title}`,
  }));
}

/** この手紙の予約のうち、まだ来ていないものだけ（過去は予約できないため） */
export function futurePlan(letter: Letter, now: Date): PlannedNotification[] {
  return planNotifications(
    letter.title,
    new Date(letter.writtenAt),
    new Date(letter.openAt),
  ).filter((p) => p.date.getTime() > now.getTime());
}

export type Budget = {
  /** いま OS が保留しているはずの通知の件数 */
  used: number;
  remainingSlots: number;
  /** あと何通、通知つきで封じられるか */
  remainingLetters: number;
  /** 上限のあるプラットフォームか（iOS = true, Android = false） */
  limited: boolean;
};

/**
 * 予約枠の使用量。
 * 未開封の手紙について、まだ来ていない予約だけを数える。
 * 開封済み（予約は取り消し済み）と、すでに発火した通知は数えない。
 */
export function budget(letters: Letter[], now: Date, limit: number): Budget {
  let used = 0;
  for (const letter of letters) {
    if (letter.openedAt !== null) continue;
    // 予約が取れていない手紙は枠を使っていない。数えてしまうと、通知を拒否した
    // まま封じた手紙が枠を食いつぶし、実際は空いているのに「いっぱい」と言い出す
    if (letter.notificationIds.length === 0) continue;
    used += futurePlan(letter, now).length;
  }

  if (!Number.isFinite(limit)) {
    return { used, remainingSlots: Infinity, remainingLetters: Infinity, limited: false };
  }

  const remainingSlots = Math.max(0, limit - used);
  return {
    used,
    remainingSlots,
    remainingLetters: Math.floor(remainingSlots / NOTIFICATIONS_PER_LETTER),
    limited: true,
  };
}
