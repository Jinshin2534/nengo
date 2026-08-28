import type { Letter } from '../types';

describe('Letter', () => {
  it('未開封の手紙は openedAt が null で notificationIds を持つ', () => {
    const letter: Letter = {
      id: 'a',
      title: '見出し',
      body: '本文',
      writtenAt: '2026-08-28T12:00:00.000Z',
      openAt: '2036-08-28T00:00:00.000Z',
      openedAt: null,
      notificationIds: ['n1', 'n2', 'n3'],
    };
    expect(letter.openedAt).toBeNull();
    expect(letter.notificationIds).toHaveLength(3);
  });
});
