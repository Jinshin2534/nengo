import type { Letter } from './types';

export const EXPORT_FORMAT = 'nengo/v1';

const pad = (n: number) => String(n).padStart(2, '0');

export function exportFileName(now: Date): string {
  const y = now.getFullYear();
  const m = pad(now.getMonth() + 1);
  const d = pad(now.getDate());
  return `nengo-letters-${y}-${m}-${d}.json`;
}

export function serializeExport(letters: Letter[], now: Date): string {
  return JSON.stringify(
    { format: EXPORT_FORMAT, exportedAt: now.toISOString(), letters },
    null,
    2,
  );
}

/** 手紙の束そのものを読めなかった理由。個々の手紙の破損はここには入らない */
export type ParseFailure = 'invalid-json' | 'wrong-format';

export type ParseResult =
  | { ok: true; letters: Letter[]; broken: number }
  | { ok: false; reason: ParseFailure };

const FAILURE_MESSAGES: Record<ParseFailure, string> = {
  'invalid-json': 'ファイルを読めませんでした（JSON として壊れています）',
  'wrong-format': '年後の書き出しファイルではないようです',
};

export function parseFailureMessage(reason: ParseFailure): string {
  return FAILURE_MESSAGES[reason];
}

/**
 * 日時として実際に読める文字列か。
 * 文字列でありさえすれば通すと、`new Date('garbage').getTime()` が NaN になり
 * `canOpen` の比較が永久に false になって、二度と開けない手紙ができてしまう。
 */
function isTimestamp(value: unknown): boolean {
  return typeof value === 'string' && !Number.isNaN(new Date(value).getTime());
}

function isLetter(value: unknown): value is Letter {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.title === 'string' &&
    typeof v.body === 'string' &&
    isTimestamp(v.writtenAt) &&
    isTimestamp(v.openAt) &&
    (v.openedAt === null || isTimestamp(v.openedAt)) &&
    Array.isArray(v.notificationIds) &&
    v.notificationIds.every((id) => typeof id === 'string')
  );
}

/** 既知の7フィールドだけを取り出す。未知のキーはアプリに持ち込まない */
function toLetter(v: Letter): Letter {
  return {
    id: v.id,
    title: v.title,
    body: v.body,
    writtenAt: v.writtenAt,
    openAt: v.openAt,
    openedAt: v.openedAt,
    notificationIds: [...v.notificationIds],
  };
}

/**
 * 手紙の束を読む。書き出しファイルにも、端末内の保存データにも使う。
 *
 * 封筒（format と letters 配列）が壊れていれば全体を拒否するが、
 * **個々の手紙が壊れている場合はその1通だけ落として残りを返す**。
 * 1通の破損で10年分の手紙を丸ごと失わせないための規則。
 * 落とした数は broken で返すので、呼び出し側が利用者に伝えられる。
 */
export function parseImport(text: string): ParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'invalid-json' };
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return { ok: false, reason: 'wrong-format' };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.format !== EXPORT_FORMAT || !Array.isArray(obj.letters)) {
    return { ok: false, reason: 'wrong-format' };
  }

  const letters: Letter[] = [];
  let broken = 0;
  for (const candidate of obj.letters) {
    if (isLetter(candidate)) letters.push(toLetter(candidate));
    else broken += 1;
  }
  return { ok: true, letters, broken };
}

/**
 * 読み込んだ手紙を既存に足す。
 * 同じ id が既にあれば既存を優先してスキップする（封じた手紙は不変なので、
 * どちらが正しいか判断する材料が無い。手元にあるものを信じる）。
 */
export function mergeImport(
  existing: Letter[],
  imported: Letter[],
): { merged: Letter[]; added: Letter[]; skipped: number } {
  const seen = new Set(existing.map((l) => l.id));
  const added: Letter[] = [];
  let skipped = 0;

  for (const letter of imported) {
    if (seen.has(letter.id)) {
      skipped += 1;
      continue;
    }
    seen.add(letter.id);
    added.push(letter);
  }

  return { merged: [...existing, ...added], added, skipped };
}
