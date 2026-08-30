import { Alert, Platform } from 'react-native';

/**
 * 画面をまたぐダイアログ。
 *
 * react-native-web の Alert は**何もしない**。native のまま web に持っていくと、
 * 「封をしますか」も「すべて消しますか」も無言で素通りし、二段階の確認が
 * 無いのと同じになる。取り返しのつかない操作しか無いこのアプリでは、
 * それは機能の欠落ではなく安全装置の欠落なので、web では標準のダイアログに振る。
 */

/** 知らせるだけ */
export function notice(title: string, message: string): void {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

/** 取り返しのつかない操作の確認。承諾したら true */
export function confirmDestructive(
  title: string,
  message: string,
  confirmLabel: string,
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'やめる', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
      ],
      // Android は外側を叩いて閉じられる。そのとき resolve しないと
      // 呼び出し側が永久に待ち続ける
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
