import type { Letter } from '../types';
import {
  EXPORT_FORMAT,
  exportFileName,
  serializeExport,
  parseImport,
  parseFailureMessage,
  mergeImport,
} from '../transfer';

const d = (s: string) => new Date(s);
const NOW = d('2026-08-28T12:00:00');

const letter = (over: Partial<Letter> = {}): Letter => ({
  id: 'id-1',
  title: '見出し',
  body: '本文',
  writtenAt: '2026-08-28T03:00:00.000Z',
  openAt: '2036-08-28T00:00:00.000Z',
  openedAt: null,
  notificationIds: ['n1'],
  ...over,
});

describe('exportFileName', () => {
  it('日付入りのファイル名を作る', () => {
    expect(exportFileName(NOW)).toBe('nengo-letters-2026-08-28.json');
  });

  it('月日を0埋めする', () => {
    expect(exportFileName(d('2026-01-05T12:00:00'))).toBe('nengo-letters-2026-01-05.json');
  });
});

describe('serializeExport', () => {
  it('形式識別子と書き出し日時を含む', () => {
    const parsed = JSON.parse(serializeExport([letter()], NOW));
    expect(parsed.format).toBe(EXPORT_FORMAT);
    expect(parsed.exportedAt).toBe(NOW.toISOString());
    expect(parsed.letters).toHaveLength(1);
    expect(parsed.letters[0].body).toBe('本文');
  });

  it('往復して同じ手紙に戻る', () => {
    const result = parseImport(serializeExport([letter()], NOW));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.letters).toEqual([letter()]);
  });
});

describe('parseImport', () => {
  it('壊れた JSON を拒否する', () => {
    expect(parseImport('{{{')).toEqual({ ok: false, reason: 'invalid-json' });
  });

  it('形式識別子が違うものを拒否する', () => {
    const text = JSON.stringify({ format: 'other/v9', exportedAt: '', letters: [] });
    expect(parseImport(text)).toEqual({ ok: false, reason: 'wrong-format' });
  });

  it('letters が配列でないものを拒否する', () => {
    const text = JSON.stringify({ format: EXPORT_FORMAT, exportedAt: '', letters: {} });
    expect(parseImport(text)).toEqual({ ok: false, reason: 'wrong-format' });
  });

  it('フィールドが欠けた手紙を拒否する', () => {
    const broken = { ...letter() } as Record<string, unknown>;
    delete broken.openAt;
    const text = JSON.stringify({ format: EXPORT_FORMAT, exportedAt: '', letters: [broken] });
    expect(parseImport(text)).toEqual({ ok: false, reason: 'invalid-letter' });
  });

  it('型が違う手紙を拒否する', () => {
    const broken = { ...letter(), notificationIds: 'n1' };
    const text = JSON.stringify({ format: EXPORT_FORMAT, exportedAt: '', letters: [broken] });
    expect(parseImport(text)).toEqual({ ok: false, reason: 'invalid-letter' });
  });

  it('空の手紙束は受け入れる', () => {
    const text = JSON.stringify({ format: EXPORT_FORMAT, exportedAt: '', letters: [] });
    expect(parseImport(text)).toEqual({ ok: true, letters: [] });
  });
});

describe('parseFailureMessage', () => {
  it('すべての失敗理由に日本語の文言がある', () => {
    for (const r of ['invalid-json', 'wrong-format', 'invalid-letter'] as const) {
      expect(parseFailureMessage(r).length).toBeGreaterThan(0);
    }
  });
});

describe('mergeImport', () => {
  it('新しい手紙を足す', () => {
    const result = mergeImport([letter({ id: 'a' })], [letter({ id: 'b' })]);
    expect(result.merged.map((l) => l.id)).toEqual(['a', 'b']);
    expect(result.added.map((l) => l.id)).toEqual(['b']);
    expect(result.skipped).toBe(0);
  });

  it('同じ id は既存を優先してスキップする', () => {
    const existing = letter({ id: 'a', title: '既存' });
    const incoming = letter({ id: 'a', title: '読み込み' });
    const result = mergeImport([existing], [incoming]);
    expect(result.merged).toHaveLength(1);
    expect(result.merged[0].title).toBe('既存');
    expect(result.skipped).toBe(1);
    expect(result.added).toEqual([]);
  });

  it('読み込みファイル内の重複も1通だけ足す', () => {
    const result = mergeImport([], [letter({ id: 'a' }), letter({ id: 'a' })]);
    expect(result.merged).toHaveLength(1);
    expect(result.skipped).toBe(1);
  });

  it('元の配列を書き換えない', () => {
    const existing = [letter({ id: 'a' })];
    mergeImport(existing, [letter({ id: 'b' })]);
    expect(existing).toHaveLength(1);
  });
});
