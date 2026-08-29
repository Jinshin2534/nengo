import type { Letter } from '../types';
import {
  planNotifications,
  futurePlan,
  budget,
  REMINDER_OFFSET_DAYS,
  NOTIFICATIONS_PER_LETTER,
  IOS_PENDING_LIMIT,
} from '../notify-plan';

const d = (s: string) => new Date(s);

const letter = (over: Partial<Letter> = {}): Letter => ({
  id: 'id-1',
  title: '見出し',
  body: '本文は通知に出してはいけない',
  writtenAt: d('2026-08-28T12:00:00').toISOString(),
  openAt: d('2036-08-28T09:00:00').toISOString(),
  openedAt: null,
  // 既定では「通知が予約済み」の手紙を表す。通知なしの手紙を表したいテストは
  // notificationIds: [] を明示的に上書きする（budget の空配列スキップと衝突しないため）
  notificationIds: ['note-0', 'note-3', 'note-7'],
  ...over,
});

describe('planNotifications', () => {
  const plan = planNotifications('未来の私へ', d('2026-08-28T12:00:00'), d('2036-08-28T09:00:00'));

  it('3件を返す', () => {
    expect(plan).toHaveLength(NOTIFICATIONS_PER_LETTER);
    expect(REMINDER_OFFSET_DAYS).toEqual([0, 3, 7]);
  });

  it('開封日・+3日・+7日に並ぶ', () => {
    expect(plan[0].date.toISOString()).toBe(d('2036-08-28T09:00:00').toISOString());
    expect(plan[1].date.toISOString()).toBe(d('2036-08-31T09:00:00').toISOString());
    expect(plan[2].date.toISOString()).toBe(d('2036-09-04T09:00:00').toISOString());
  });

  it('何年前かを本文に入れる', () => {
    expect(plan[0].body).toContain('10年前のあなた');
  });

  it('見出しを本文に入れる', () => {
    expect(plan[0].body).toContain('未来の私へ');
  });

  it('1年に満たない場合は年数を出さない', () => {
    const short = planNotifications('題', d('2026-08-28T12:00:00'), d('2026-08-28T12:01:00'));
    expect(short[0].body).toContain('かつてのあなた');
    expect(short[0].body).not.toContain('0年前');
  });

  it('通知のタイトルはアプリ名', () => {
    expect(plan[0].title).toBe('年後');
  });
});

describe('futurePlan', () => {
  it('まだ来ていない予約だけを返す', () => {
    const l = letter({ openAt: d('2026-08-28T09:00:00').toISOString() });
    // 開封日の翌日 → +0 は過ぎ、+3 と +7 が残る
    const rest = futurePlan(l, d('2026-08-29T12:00:00'));
    expect(rest).toHaveLength(2);
    expect(rest[0].date.toISOString()).toBe(d('2026-08-31T09:00:00').toISOString());
  });

  it('すべて過ぎていれば空', () => {
    const l = letter({ openAt: d('2026-01-01T09:00:00').toISOString() });
    expect(futurePlan(l, d('2026-08-28T12:00:00'))).toEqual([]);
  });

  it('まだ何も来ていなければ3件', () => {
    expect(futurePlan(letter(), d('2026-08-28T12:00:00'))).toHaveLength(3);
  });
});

describe('budget', () => {
  const NOW = d('2026-08-28T12:00:00');

  it('手紙が無ければ満枠', () => {
    const b = budget([], NOW, IOS_PENDING_LIMIT);
    expect(b.used).toBe(0);
    expect(b.remainingSlots).toBe(64);
    expect(b.remainingLetters).toBe(21); // floor(64 / 3)
    expect(b.limited).toBe(true);
  });

  it('未開封1通で3件使う', () => {
    const b = budget([letter()], NOW, IOS_PENDING_LIMIT);
    expect(b.used).toBe(3);
    expect(b.remainingLetters).toBe(20);
  });

  it('通知なしで封じた手紙は枠を使わない', () => {
    // 通知を拒否したまま封じた手紙まで数えると、21通で「枠がいっぱい」と
    // 言い出すのに実際には何も予約されていない、という食い違いが起きる
    const b = budget([letter({ notificationIds: [] })], NOW, IOS_PENDING_LIMIT);
    expect(b.used).toBe(0);
    expect(b.remainingLetters).toBe(21);
  });

  it('開封済みは数えない', () => {
    const opened = letter({
      openAt: d('2026-01-01T09:00:00').toISOString(),
      openedAt: d('2026-01-02T09:00:00').toISOString(),
    });
    expect(budget([opened], NOW, IOS_PENDING_LIMIT).used).toBe(0);
  });

  it('発火済みの通知は枠を返す', () => {
    // 開封日から4日経った未開封の手紙 → +0 と +3 は発火済み、+7 だけ残る
    const stale = letter({ openAt: d('2026-08-24T09:00:00').toISOString() });
    expect(budget([stale], NOW, IOS_PENDING_LIMIT).used).toBe(1);
  });

  it('放置しきった手紙は枠を返し切る', () => {
    const old = letter({ openAt: d('2025-01-01T09:00:00').toISOString() });
    expect(budget([old], NOW, IOS_PENDING_LIMIT).used).toBe(0);
  });

  it('枠が尽きたら残り0で、マイナスにはならない', () => {
    const many = Array.from({ length: 30 }, (_, i) => letter({ id: `id-${i}` }));
    const b = budget(many, NOW, IOS_PENDING_LIMIT);
    expect(b.used).toBe(90);
    expect(b.remainingSlots).toBe(0);
    expect(b.remainingLetters).toBe(0);
  });

  it('上限が無限なら limited は false', () => {
    const b = budget([letter()], NOW, Infinity);
    expect(b.limited).toBe(false);
    expect(b.remainingSlots).toBe(Infinity);
    expect(b.remainingLetters).toBe(Infinity);
    expect(b.used).toBe(3);
  });
});
