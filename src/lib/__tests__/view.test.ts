import type { Letter } from '../types';
import { formatDate, formatTime, toCard, toCards } from '../view';

const d = (s: string) => new Date(s);
const NOW = d('2026-08-28T12:00:00');

const letter = (over: Partial<Letter> = {}): Letter => ({
  id: 'id-1',
  title: '見出し',
  body: '絶対に漏れてはいけない本文',
  writtenAt: d('2026-08-28T12:00:00').toISOString(),
  openAt: d('2036-08-28T09:00:00').toISOString(),
  openedAt: null,
  notificationIds: ['n1', 'n2', 'n3'],
  ...over,
});

describe('formatDate', () => {
  it('日本語の日付にする', () => {
    expect(formatDate(d('2036-08-28T09:00:00'))).toBe('2036年8月28日');
  });

  it('0埋めしない', () => {
    expect(formatDate(d('2026-01-05T09:00:00'))).toBe('2026年1月5日');
  });
});

describe('formatTime', () => {
  it('時刻を0埋めして返す', () => {
    expect(formatTime(d('2036-08-28T09:00:00'))).toBe('09:00');
    expect(formatTime(d('2036-08-28T14:05:00'))).toBe('14:05');
    expect(formatTime(d('2036-08-28T00:00:00'))).toBe('00:00');
  });
});

describe('toCard', () => {
  it('封印中の手紙は body が null になる', () => {
    const card = toCard(letter(), NOW);
    expect(card.section).toBe('sealed');
    expect(card.body).toBeNull();
  });

  it('開封可能な手紙は body を持つ', () => {
    const card = toCard(letter({ openAt: d('2026-08-01T09:00:00').toISOString() }), NOW);
    expect(card.section).toBe('openable');
    expect(card.body).toBe('絶対に漏れてはいけない本文');
  });

  it('開封済みの手紙は body を持つ', () => {
    const card = toCard(
      letter({
        openAt: d('2026-08-01T09:00:00').toISOString(),
        openedAt: d('2026-08-02T09:00:00').toISOString(),
      }),
      NOW,
    );
    expect(card.section).toBe('opened');
    expect(card.body).toBe('絶対に漏れてはいけない本文');
  });

  it('見出しと日付と残り時間を持つ', () => {
    const card = toCard(letter(), NOW);
    expect(card.title).toBe('見出し');
    expect(card.writtenAtLabel).toBe('2026年8月28日');
    expect(card.openAtLabel).toBe('2036年8月28日');
    expect(card.remaining).toBe('あと10年');
  });

  it('通知の有無を持つ', () => {
    expect(toCard(letter(), NOW).hasNotification).toBe(true);
    expect(toCard(letter({ notificationIds: [] }), NOW).hasNotification).toBe(false);
  });
});

describe('toCards', () => {
  it('並べ替えたうえで、封印中の body をすべて落とす', () => {
    const cards = toCards(
      [
        letter({ id: 'sealed' }),
        letter({ id: 'openable', openAt: d('2026-01-01T09:00:00').toISOString() }),
      ],
      NOW,
    );
    expect(cards.map((c) => c.id)).toEqual(['openable', 'sealed']);
    expect(cards.find((c) => c.id === 'sealed')?.body).toBeNull();
    expect(cards.find((c) => c.id === 'openable')?.body).not.toBeNull();
  });

  it('封印中の手紙が何通あっても本文は1つも出てこない', () => {
    const many = Array.from({ length: 20 }, (_, i) => letter({ id: `id-${i}` }));
    const bodies = toCards(many, NOW).map((c) => c.body);
    expect(bodies.every((b) => b === null)).toBe(true);
  });
});
