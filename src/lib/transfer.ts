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

export type ParseFailure = 'invalid-json' | 'wrong-format' | 'invalid-letter';

export type ParseResult =
  | { ok: true; letters: Letter[] }
  | { ok: false; reason: ParseFailure };

const FAILURE_MESSAGES: Record<ParseFailure, string> = {
  'invalid-json': 'ファイルを読めませんでした（JSON として壊れています）',
  'wrong-format': '年後の書き出しファイルではないようです',
  'invalid-letter': 'ファイルの中の手紙が壊れています',
};

export function parseFailureMessage(reason: ParseFailure): string {
  return FAILURE_MESSAGES[reason];
}

function isLetter(value: unknown): value is Letter {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.title === 'string' &&
    typeof v.body === 'string' &&
    typeof v.writtenAt === 'string' &&
    typeof v.openAt === 'string' &&
    (v.openedAt === null || typeof v.openedAt === 'string') &&
    Array.isArray(v.notificationIds) &&
    v.notificationIds.every((id) => typeof id === 'string')
  );
}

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
  if (!obj.letters.every(isLetter)) {
    return { ok: false, reason: 'invalid-letter' };
  }
  return { ok: true, letters: obj.letters as Letter[] };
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
