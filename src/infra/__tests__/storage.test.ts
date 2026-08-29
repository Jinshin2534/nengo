import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Letter } from '../../lib/types';
import { loadLetters, saveLetters, clearSalvage } from '../storage';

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
    expect(await loadLetters()).toEqual({ letters: [], broken: 0, unreadable: false });
  });

  it('保存して読み戻せる', async () => {
    expect(await saveLetters([letter()])).toBe(true);
    expect(await loadLetters()).toEqual({
      letters: [letter()],
      broken: 0,
      unreadable: false,
    });
  });

  it('束ごと壊れていたら、空ではなく「読めなかった」として返す', async () => {
    // ここを空と同じ扱いにすると、次の保存で実在した手紙を上書きしてしまう
    await AsyncStorage.setItem('letters/v1', '{{{');
    expect(await loadLetters()).toEqual({ letters: [], broken: 0, unreadable: true });
  });

  it('読めなかった中身は退避される', async () => {
    await AsyncStorage.setItem('letters/v1', '{{{');
    await loadLetters();
    expect(await AsyncStorage.getItem('letters/v1.unreadable')).toBe('{{{');
  });

  it('退避は一度だけで、あとから上書きしない', async () => {
    await AsyncStorage.setItem('letters/v1', '{{{');
    await loadLetters();
    await AsyncStorage.setItem('letters/v1', 'also broken');
    await loadLetters();
    expect(await AsyncStorage.getItem('letters/v1.unreadable')).toBe('{{{');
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
    expect(loaded.unreadable).toBe(false);
    // 落とした1通も、次の保存で消える前に退避されている
    expect(await AsyncStorage.getItem('letters/v1.unreadable')).not.toBeNull();
  });

  it('退避を消せる', async () => {
    // 全消去は退避も消す。残すと「二度と読めなくなります」が嘘になる
    await AsyncStorage.setItem('letters/v1', '{{{');
    await loadLetters();
    expect(await AsyncStorage.getItem('letters/v1.unreadable')).toBe('{{{');
    await clearSalvage();
    expect(await AsyncStorage.getItem('letters/v1.unreadable')).toBeNull();
  });

  it('空の束を保存すると全消去になる', async () => {
    // 全消去は useLetters が commit(() => []) で行う。鍵を消すのではなく
    // 空の束を書くので、読み戻すとこうなる
    await saveLetters([letter()]);
    await saveLetters([]);
    expect(await loadLetters()).toEqual({ letters: [], broken: 0, unreadable: false });
  });
});
