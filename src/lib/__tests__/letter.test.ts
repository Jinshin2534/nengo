import type { Letter } from '../types';
import {
  validateDraft,
  errorMessage,
  createLetter,
  canOpen,
  markOpened,
  sectionOf,
  sortLetters,
  TITLE_MAX,
  BODY_MAX,
} from '../letter';

const d = (s: string) => new Date(s);
const NOW = d('2026-08-28T12:00:00');

const draft = (over: Partial<{ title: string; body: string; openAt: Date }> = {}) => ({
  title: '未来の私へ',
  body: 'いま思っていること。',
  openAt: d('2036-08-28T09:00:00'),
  ...over,
});

const letter = (over: Partial<Letter> = {}): Letter => ({
  id: 'id-1',
  title: '見出し',
  body: '本文',
  writtenAt: '2026-08-28T12:00:00.000Z',
  openAt: d('2036-08-28T09:00:00').toISOString(),
  openedAt: null,
  notificationIds: [],
  ...over,
});

describe('validateDraft', () => {
  it('正常な下書きはエラーなし', () => {
    expect(validateDraft(draft(), NOW)).toEqual([]);
  });

  it('見出しが空', () => {
    expect(validateDraft(draft({ title: '   ' }), NOW)).toContain('title-empty');
  });

  it('見出しが長すぎる', () => {
    expect(validateDraft(draft({ title: 'あ'.repeat(TITLE_MAX + 1) }), NOW))
      .toContain('title-too-long');
  });

  it('見出しがちょうど上限なら通る', () => {
    expect(validateDraft(draft({ title: 'あ'.repeat(TITLE_MAX) }), NOW)).toEqual([]);
  });

  it('本文が空', () => {
    expect(validateDraft(draft({ body: '' }), NOW)).toContain('body-empty');
  });

  it('本文が長すぎる', () => {
    expect(validateDraft(draft({ body: 'あ'.repeat(BODY_MAX + 1) }), NOW))
      .toContain('body-too-long');
  });

  it('開封日が現在以前なら弾く', () => {
    expect(validateDraft(draft({ openAt: NOW }), NOW)).toContain('open-at-not-future');
    expect(validateDraft(draft({ openAt: d('2026-08-28T11:59:59') }), NOW))
      .toContain('open-at-not-future');
  });

  it('100年より先は弾く', () => {
    expect(validateDraft(draft({ openAt: d('2126-08-29T09:00:00') }), NOW))
      .toContain('open-at-too-far');
  });

  it('ちょうど100年後は通る', () => {
    expect(validateDraft(draft({ openAt: d('2126-08-28T09:00:00') }), NOW)).toEqual([]);
  });

  it('複数のエラーをまとめて返す', () => {
    const errs = validateDraft(draft({ title: '', body: '', openAt: NOW }), NOW);
    expect(errs).toHaveLength(3);
  });
});

describe('errorMessage', () => {
  it('すべてのエラーに日本語の文言がある', () => {
    const all = [
      'title-empty', 'title-too-long', 'body-empty',
      'body-too-long', 'open-at-not-future', 'open-at-too-far',
    ] as const;
    for (const e of all) {
      expect(errorMessage(e).length).toBeGreaterThan(0);
    }
  });
});

describe('createLetter', () => {
  it('trim して手紙を作る', () => {
    const l = createLetter(draft({ title: '  題  ', body: '  文  ' }), NOW, 'uuid-1', ['n1']);
    expect(l.title).toBe('題');
    expect(l.body).toBe('文');
    expect(l.id).toBe('uuid-1');
    expect(l.openedAt).toBeNull();
    expect(l.notificationIds).toEqual(['n1']);
    expect(l.writtenAt).toBe(NOW.toISOString());
  });
});

describe('canOpen', () => {
  it('開封日を過ぎた未開封は開ける', () => {
    expect(canOpen(letter({ openAt: d('2026-08-28T09:00:00').toISOString() }), NOW)).toBe(true);
  });

  it('開封日前は開けない', () => {
    expect(canOpen(letter(), NOW)).toBe(false);
  });

  it('開封済みは開けない', () => {
    const l = letter({
      openAt: d('2026-08-01T09:00:00').toISOString(),
      openedAt: d('2026-08-02T09:00:00').toISOString(),
    });
    expect(canOpen(l, NOW)).toBe(false);
  });
});

describe('markOpened', () => {
  it('開封日時を記録し、通知IDを空にする', () => {
    const l = markOpened(letter({ notificationIds: ['a', 'b'] }), NOW);
    expect(l.openedAt).toBe(NOW.toISOString());
    expect(l.notificationIds).toEqual([]);
  });

  it('元の手紙を書き換えない', () => {
    const original = letter({ notificationIds: ['a'] });
    markOpened(original, NOW);
    expect(original.openedAt).toBeNull();
    expect(original.notificationIds).toEqual(['a']);
  });
});

describe('sectionOf', () => {
  it('開封可能・封印中・開封済みを見分ける', () => {
    expect(sectionOf(letter({ openAt: d('2026-01-01T09:00:00').toISOString() }), NOW))
      .toBe('openable');
    expect(sectionOf(letter(), NOW)).toBe('sealed');
    expect(sectionOf(letter({ openedAt: '2026-02-01T00:00:00.000Z' }), NOW)).toBe('opened');
  });
});

describe('sortLetters', () => {
  it('開封可能 → 封印中（開封日が近い順）→ 開封済み（開封した日が新しい順）', () => {
    const openable = letter({ id: 'openable', openAt: d('2026-01-01T09:00:00').toISOString() });
    const sealedNear = letter({ id: 'near', openAt: d('2027-01-01T09:00:00').toISOString() });
    const sealedFar = letter({ id: 'far', openAt: d('2036-01-01T09:00:00').toISOString() });
    const openedOld = letter({
      id: 'opened-old',
      openAt: d('2025-01-01T09:00:00').toISOString(),
      openedAt: d('2025-01-02T09:00:00').toISOString(),
    });
    const openedNew = letter({
      id: 'opened-new',
      openAt: d('2025-06-01T09:00:00').toISOString(),
      openedAt: d('2025-06-02T09:00:00').toISOString(),
    });

    const sorted = sortLetters([sealedFar, openedOld, sealedNear, openedNew, openable], NOW);
    expect(sorted.map((l) => l.id))
      .toEqual(['openable', 'near', 'far', 'opened-new', 'opened-old']);
  });

  it('元の配列を書き換えない', () => {
    const input = [letter({ id: 'a' }), letter({ id: 'b', openAt: d('2027-01-01').toISOString() })];
    const copy = [...input];
    sortLetters(input, NOW);
    expect(input).toEqual(copy);
  });
});
