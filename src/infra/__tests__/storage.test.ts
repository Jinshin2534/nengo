import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Letter } from '../../lib/types';
import { loadLetters, saveLetters, clearLetters } from '../storage';

const letter = (over: Partial<Letter> = {}): Letter => ({
  id: 'id-1',
  title: '見出し',
  body: '本文',
  writtenAt: '2026-08-28T03:00:00.000Z',
  openAt: '2036-08-28T00:00:00.000Z',
  openedAt: null,
  notificationIds: [],
  ...over,
});

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('storage', () => {
  it('何も保存されていなければ空', async () => {
    expect(await loadLetters()).toEqual({ letters: [], broken: 0 });
  });

  it('保存して読み戻せる', async () => {
    expect(await saveLetters([letter()])).toBe(true);
    expect(await loadLetters()).toEqual({ letters: [letter()], broken: 0 });
  });

  it('束ごと壊れていれば空を返す', async () => {
    await AsyncStorage.setItem('letters/v1', '{{{');
    expect(await loadLetters()).toEqual({ letters: [], broken: 0 });
  });

  it('1通だけ壊れていても、残りの手紙は守られる', async () => {
    await AsyncStorage.setItem(
      'letters/v1',
      JSON.stringify({
        format: 'nengo/v1',
        exportedAt: '',
        letters: [letter({ id: 'ok' }), { id: 'broken' }],
      }),
    );
    const loaded = await loadLetters();
    expect(loaded.letters.map((l) => l.id)).toEqual(['ok']);
    expect(loaded.broken).toBe(1);
  });

  it('全消去できる', async () => {
    await saveLetters([letter()]);
    await clearLetters();
    expect(await loadLetters()).toEqual({ letters: [], broken: 0 });
  });
});
