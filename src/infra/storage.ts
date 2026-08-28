import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Letter } from '../lib/types';
import { EXPORT_FORMAT, parseImport } from '../lib/transfer';

const KEY = 'letters/v1';

export type LoadResult = {
  letters: Letter[];
  /** 保存されていたが壊れていて読めなかった手紙の数 */
  broken: number;
};

/**
 * 保存されている手紙を読む。
 * 保存形式は書き出しファイルと同じ JSON なので parseImport を再利用する。
 * parseImport は壊れた手紙を1通ずつ落とすので、一部が壊れても残りは守られる。
 * 束ごと読めなかった場合は空で返す（アプリを起動不能にしない）。
 */
export async function loadLetters(): Promise<LoadResult> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw === null) return { letters: [], broken: 0 };
    const result = parseImport(raw);
    if (!result.ok) return { letters: [], broken: 0 };
    return { letters: result.letters, broken: result.broken };
  } catch {
    return { letters: [], broken: 0 };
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

export async function clearLetters(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // 消せなくてもアプリは続行する
  }
}
