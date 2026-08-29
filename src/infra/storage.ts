import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Letter } from '../lib/types';
import { EXPORT_FORMAT, parseImport } from '../lib/transfer';

const KEY = 'letters/v1';

/** 読めなかった保存データの退避先。上書きで失わせないための一次資料 */
const SALVAGE_KEY = 'letters/v1.unreadable';

export type LoadResult = {
  letters: Letter[];
  /** 保存されていたが壊れていて読めなかった手紙の数 */
  broken: number;
  /**
   * 保存データそのものを読み出せなかった。
   * **「一通も無い」と取り違えてはならない。** 取り違えたまま次の手紙を保存すると、
   * 読めなかっただけで実在していた10年ぶんの手紙を黙って上書きしてしまう。
   */
  unreadable: boolean;
};

/**
 * 読めなかった中身を、上書きされる前に退避しておく。
 * 一度だけ書き、以後は上書きしない（最初の一次資料を残すため）。
 */
async function preserveUnreadable(raw: string): Promise<void> {
  try {
    const existing = await AsyncStorage.getItem(SALVAGE_KEY);
    if (existing === null) await AsyncStorage.setItem(SALVAGE_KEY, raw);
  } catch {
    // 退避できなくても起動は続ける
  }
}

/**
 * 退避しておいた「読めなかったデータ」を消す。
 * 全消去は退避も対象にしなければならない。退避には手紙の本文が平文で
 * 入っているので、残したままだと「二度と読めなくなります」が嘘になる。
 */
export async function clearSalvage(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SALVAGE_KEY);
  } catch {
    // 消せなくてもアプリは続行する
  }
}

/**
 * 保存されている手紙を読む。
 * 保存形式は書き出しファイルと同じ JSON なので parseImport を再利用する。
 * parseImport は壊れた手紙を1通ずつ落とすので、一部が壊れても残りは守られる。
 *
 * 読めなかった場合も空で返す（アプリを起動不能にしない）が、**空だったのか
 * 読めなかったのかは unreadable で区別する**。区別せずに次の保存を許すと、
 * 実在していた手紙を上書きして永久に失う。読めなかった中身は退避しておく。
 */
export async function loadLetters(): Promise<LoadResult> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw === null) return { letters: [], broken: 0, unreadable: false };
    const result = parseImport(raw);
    if (!result.ok) {
      await preserveUnreadable(raw);
      return { letters: [], broken: 0, unreadable: true };
    }
    // 落とした手紙がある場合も、次の保存で消える前に元の中身を残しておく
    if (result.broken > 0) await preserveUnreadable(raw);
    return { letters: result.letters, broken: result.broken, unreadable: false };
  } catch {
    return { letters: [], broken: 0, unreadable: true };
  }
}

/** 保存に失敗したら false を返す（呼び出し側が警告を出せるように） */
export async function saveLetters(letters: Letter[]): Promise<boolean> {
  try {
    // 保存形式は書き出しファイルと同じにしておく（読む側を parseImport に一本化するため）
    const payload = JSON.stringify({ format: EXPORT_FORMAT, exportedAt: '', letters });
    await AsyncStorage.setItem(KEY, payload);
    return true;
  } catch {
    return false;
  }
}
