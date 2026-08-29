import { addYears, atNineAM } from './date';

export type Preset = {
  label: string;
  toDate: (now: Date) => Date;
};

const YEARS: number[] = [1, 3, 5, 10];

const DEV_MINUTES: number[] = [1, 5];

/**
 * 開封日のプリセット。
 * includeDev は __DEV__ を渡す（src/lib は Platform も __DEV__ も直接見ない）。
 */
export function presets(includeDev: boolean): Preset[] {
  const base: Preset[] = YEARS.map((years) => ({
    label: `${years}年後`,
    toDate: (now: Date) => atNineAM(addYears(now, years)),
  }));
  if (!includeDev) return base;
  return [
    ...base,
    ...DEV_MINUTES.map((minutes) => ({
      label: `${minutes}分後（開発）`,
      toDate: (now: Date) => new Date(now.getTime() + minutes * 60_000),
    })),
  ];
}
