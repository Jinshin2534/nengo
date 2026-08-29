const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * 月を足す。行き先の月に同じ日が無ければその月の末日に寄せる。
 * （Date#setMonth の素の挙動は 1/31 + 1ヶ月 = 3/3 と繰り上がってしまうので使えない）
 */
export function addMonths(base: Date, months: number): Date {
  const d = new Date(base.getTime());
  const day = d.getDate();
  d.setDate(1); // 繰り上がりを防ぐため、月を動かす前に安全な日にする
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d;
}

/** 年を足す。2月29日の非うるう年行きは2月28日に寄る（addMonths の規則に従う） */
export function addYears(base: Date, years: number): Date {
  return addMonths(base, years * 12);
}

export function addDays(base: Date, days: number): Date {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

/** その日の 09:00:00.000（端末ローカル時刻）に丸める */
export function atNineAM(base: Date): Date {
  const d = new Date(base.getTime());
  d.setHours(9, 0, 0, 0);
  return d;
}

/** その日の 00:00:00.000（端末ローカル時刻）に丸める */
export function startOfDay(base: Date): Date {
  const d = new Date(base.getTime());
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * from から to までの満月数。**暦の日付だけを見て、時刻は無視する。**
 *
 * 時刻まで含めて数えると、正午に書いて10年後の朝9時に開く手紙が
 * 119ヶ月＝9年になってしまい、ユーザーが選んだ「10年後」と食い違う。
 * 人が数える「何年後」は日付の差なので、両端を 00:00 に丸めてから数える。
 */
export function monthsBetween(from: Date, to: Date): number {
  const a = startOfDay(from);
  const b = startOfDay(to);
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (months > 0 && addMonths(a, months).getTime() > b.getTime()) months -= 1;
  if (months < 0 && addMonths(a, months).getTime() < b.getTime()) months += 1;
  return months;
}

/** 開封までの残り時間の文言 */
export function remainingLabel(openAt: Date, now: Date): string {
  const diff = openAt.getTime() - now.getTime();
  if (diff <= 0) return '開封できます';

  const months = monthsBetween(now, openAt);
  if (months >= 12) {
    const years = Math.floor(months / 12);
    const rest = months % 12;
    return rest === 0 ? `あと${years}年` : `あと${years}年${rest}ヶ月`;
  }
  if (months >= 1) return `あと${months}ヶ月`;

  const days = Math.floor(diff / DAY);
  if (days >= 1) return `あと${days}日`;

  const hours = Math.floor(diff / HOUR);
  if (hours >= 1) return `あと${hours}時間`;

  const minutes = Math.floor(diff / MINUTE);
  if (minutes >= 1) return `あと${minutes}分`;

  return 'まもなく';
}
