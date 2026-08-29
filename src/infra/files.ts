import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import type { Letter } from '../lib/types';
import type { ParseResult } from '../lib/transfer';
import { serializeExport, exportFileName, parseImport } from '../lib/transfer';

/** 共有シートを出す。共有まで到達したら true */
export async function exportLetters(letters: Letter[], at: Date): Promise<boolean> {
  const file = new File(Paths.cache, exportFileName(at));
  if (file.exists) file.delete();
  file.create();
  file.write(serializeExport(letters, at));

  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: '年後の手紙を書き出す',
  });
  return true;
}

/** ファイルを選ばせて読む。選択をやめた場合は null */
export async function importLetters(): Promise<ParseResult | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'public.json', '*/*'],
    copyToCacheDirectory: true,
  });
  if (picked.canceled || picked.assets.length === 0) return null;
  const text = await new File(picked.assets[0].uri).text();
  return parseImport(text);
}
