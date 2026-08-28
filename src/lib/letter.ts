import type { Letter } from './types';
import { addYears } from './date';

export const TITLE_MAX = 40;
export const BODY_MAX = 10000;
export const MAX_YEARS_AHEAD = 100;

export type Draft = {
  title: string;
  body: string;
  openAt: Date;
};

export type ValidationError =
  | 'title-empty'
  | 'title-too-long'
  | 'body-empty'
  | 'body-too-long'
  | 'open-at-not-future'
  | 'open-at-too-far';

const MESSAGES: Record<ValidationError, string> = {
  'title-empty': '見出しを書いてください',
  'title-too-long': `見出しは${TITLE_MAX}文字までです`,
  'body-empty': '本文を書いてください',
  'body-too-long': `本文は${BODY_MAX}文字までです`,
  'open-at-not-future': '開封日は未来にしてください',
  'open-at-too-far': `開封日は${MAX_YEARS_AHEAD}年後までです`,
};

export function errorMessage(e: ValidationError): string {
  return MESSAGES[e];
}

/**
 * 下書きの検証。
 * 開封日は「未来であること」だけを見る。「翌日以降」の制限は日付ピッカーの
 * minimumDate で表現する（開発用の「1分後」プリセットを通すため、ここでは課さない）。
 */
export function validateDraft(draft: Draft, now: Date): ValidationError[] {
  const errors: ValidationError[] = [];

  const title = draft.title.trim();
  if (title.length === 0) errors.push('title-empty');
  else if (title.length > TITLE_MAX) errors.push('title-too-long');

  const body = draft.body.trim();
  if (body.length === 0) errors.push('body-empty');
  else if (body.length > BODY_MAX) errors.push('body-too-long');

  const openAt = draft.openAt.getTime();
  if (openAt <= now.getTime()) errors.push('open-at-not-future');
  else if (openAt > addYears(now, MAX_YEARS_AHEAD).getTime()) errors.push('open-at-too-far');

  return errors;
}

export function createLetter(
  draft: Draft,
  now: Date,
  id: string,
  notificationIds: string[],
): Letter {
  return {
    id,
    title: draft.title.trim(),
    body: draft.body.trim(),
    writtenAt: now.toISOString(),
    openAt: draft.openAt.toISOString(),
    openedAt: null,
    notificationIds,
  };
}

export function canOpen(letter: Letter, now: Date): boolean {
  if (letter.openedAt !== null) return false;
  return new Date(letter.openAt).getTime() <= now.getTime();
}

export function markOpened(letter: Letter, now: Date): Letter {
  return { ...letter, openedAt: now.toISOString(), notificationIds: [] };
}

export type Section = 'openable' | 'sealed' | 'opened';

export function sectionOf(letter: Letter, now: Date): Section {
  if (letter.openedAt !== null) return 'opened';
  return canOpen(letter, now) ? 'openable' : 'sealed';
}

const SECTION_RANK: Record<Section, number> = { openable: 0, sealed: 1, opened: 2 };

export function sortLetters(letters: Letter[], now: Date): Letter[] {
  return [...letters].sort((a, b) => {
    const sa = sectionOf(a, now);
    const sb = sectionOf(b, now);
    if (SECTION_RANK[sa] !== SECTION_RANK[sb]) return SECTION_RANK[sa] - SECTION_RANK[sb];
    if (sa === 'opened') {
      // 開封済みは、開封した日が新しい順
      return new Date(b.openedAt as string).getTime() - new Date(a.openedAt as string).getTime();
    }
    // 開封可能・封印中は、開封日が早い順
    return new Date(a.openAt).getTime() - new Date(b.openAt).getTime();
  });
}
