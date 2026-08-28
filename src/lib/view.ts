import type { Letter } from './types';
import { remainingLabel } from './date';
import { sectionOf, sortLetters, type Section } from './letter';

export function formatDate(d: Date): string {
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export type LetterCard = {
  id: string;
  title: string;
  section: Section;
  writtenAtLabel: string;
  openAtLabel: string;
  remaining: string;
  hasNotification: boolean;
  /**
   * 封印中は必ず null。
   * UI には Letter ではなく LetterCard を渡すことで、封印中の本文が
   * 画面に届く経路そのものを無くしている。
   */
  body: string | null;
};

export function toCard(letter: Letter, now: Date): LetterCard {
  const section = sectionOf(letter, now);
  const openAt = new Date(letter.openAt);
  return {
    id: letter.id,
    title: letter.title,
    section,
    writtenAtLabel: formatDate(new Date(letter.writtenAt)),
    openAtLabel: formatDate(openAt),
    remaining: remainingLabel(openAt, now),
    hasNotification: letter.notificationIds.length > 0,
    body: section === 'sealed' ? null : letter.body,
  };
}

export function toCards(letters: Letter[], now: Date): LetterCard[] {
  return sortLetters(letters, now).map((l) => toCard(l, now));
}
