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
    if (result.ok) {
      expect(result.letters).toEqual([letter()]);
      expect(result.broken).toBe(0);
    }
  });

  it('通知IDが空でも往復して同じ手紙に戻る', () => {
    const l = letter({ notificationIds: [] });
    const result = parseImport(serializeExport([l], NOW));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.letters).toEqual([l]);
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

  it('空の手紙束は受け入れる', () => {
    const text = JSON.stringify({ format: EXPORT_FORMAT, exportedAt: '', letters: [] });
    expect(parseImport(text)).toEqual({ ok: true, letters: [], broken: 0 });
  });

  // ここから下が「壊れた手紙は1通ずつ落とす」規則。
  // この関数は端末内の保存データを読む入口でもあるので、
  // 1通の破損で手紙の束ごと失わせてはいけない。
  const withLetters = (letters: unknown[]) =>
    JSON.stringify({ format: EXPORT_FORMAT, exportedAt: '', letters });

  it('フィールドが欠けた手紙だけを落とし、残りは読む', () => {
    const broken = { ...letter() } as Record<string, unknown>;
    delete broken.openAt;
    const result = parseImport(withLetters([letter({ id: 'ok' }), broken]));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.letters.map((l) => l.id)).toEqual(['ok']);
      expect(result.broken).toBe(1);
    }
  });

  it('型が違う手紙を落とす', () => {
    const result = parseImport(withLetters([{ ...letter(), notificationIds: 'n1' }]));
    expect(result).toEqual({ ok: true, letters: [], broken: 1 });
  });

  it('手紙でない要素（null や数値）を落とす', () => {
    const result = parseImport(withLetters([null, 42, letter({ id: 'ok' })]));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.letters.map((l) => l.id)).toEqual(['ok']);
      expect(result.broken).toBe(2);
    }
  });

  it('日時として読めない文字列を持つ手紙を落とす', () => {
    // 文字列でありさえすれば通す実装だと、canOpen が NaN 比較で永久に false になり
    // 二度と開けない手紙ができてしまう
    const result = parseImport(withLetters([letter({ openAt: 'garbage' })]));
    expect(result).toEqual({ ok: true, letters: [], broken: 1 });
  });

  it('日時として読めてしまう数字文字列も落とす', () => {
    // new Date('0') は西暦2000年になる。通してしまうと canOpen が即 true になり、
    // 壊れたデータで封が勝手に切れる。NaN より深刻な向きの事故
    for (const bad of ['0', '1', '123456']) {
      expect(parseImport(withLetters([letter({ openAt: bad })])))
        .toEqual({ ok: true, letters: [], broken: 1 });
    }
  });

  it('ISO8601 の正準形でない日付表記を落とす', () => {
    // ISO 以外の書式の解釈は処理系依存で、Hermes と V8 で食い違いうる
    for (const bad of ['08/28/2026', 'Aug 28 2026', '2026-02-30', '2026-08-28']) {
      expect(parseImport(withLetters([letter({ openAt: bad })])))
        .toEqual({ ok: true, letters: [], broken: 1 });
    }
  });

  it('openedAt は null なら通し、読めない文字列なら落とす', () => {
    const ok = parseImport(withLetters([letter({ openedAt: null })]));
    expect(ok.ok && ok.letters).toHaveLength(1);
    const ng = parseImport(withLetters([letter({ openedAt: 'garbage' })]));
    expect(ng).toEqual({ ok: true, letters: [], broken: 1 });
  });

  it('未知のフィールドは持ち込まない', () => {
    const result = parseImport(withLetters([{ ...letter(), stray: 'x' }]));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.letters[0]).toEqual(letter());
  });
});

describe('parseFailureMessage', () => {
  it('すべての失敗理由に日本語の文言がある', () => {
    for (const r of ['invalid-json', 'wrong-format'] as const) {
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
