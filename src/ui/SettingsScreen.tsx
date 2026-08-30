import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Platform } from 'react-native';
import { parseFailureMessage } from '../lib/transfer';
import type { RescheduleResult } from './useLetters';
import { exportLetters, importLetters } from '../infra/files';
import type { Letter } from '../lib/types';
import type { ParseResult } from '../lib/transfer';
import { now } from '../infra/clock';
import { notice, confirmDestructive } from './dialog';
import { colors, spacing, radius } from './theme';

type Props = {
  letters: Letter[];
  missingCount: number;
  onBack: () => void;
  onReschedule: () => Promise<RescheduleResult>;
  onImport: (result: ParseResult) => Promise<{ added: number; skipped: number }>;
  onClearAll: () => Promise<void>;
};

export function SettingsScreen({
  letters, missingCount, onBack, onReschedule, onImport, onClearAll,
}: Props) {
  const [busy, setBusy] = useState(false);

  const doExport = async () => {
    setBusy(true);
    try {
      const shared = await exportLetters(letters, now());
      if (!shared) notice('書き出せません', 'この端末では共有が使えません。');
    } catch {
      notice('書き出せません', 'ファイルを作れませんでした。');
    } finally {
      setBusy(false);
    }
  };

  const doImport = async () => {
    setBusy(true);
    try {
      const result = await importLetters();
      if (result === null) return;
      if (!result.ok) {
        notice('読み込めません', parseFailureMessage(result.reason));
        return;
      }
      const { added, skipped } = await onImport(result);
      const brokenNote =
        result.broken > 0 ? `\n${result.broken}通は壊れていて読めませんでした。` : '';
      notice(
        '読み込みました',
        `${added}通を追加、${skipped}通はすでにありました。${brokenNote}`,
      );
    } catch {
      notice('読み込めません', 'ファイルを開けませんでした。');
    } finally {
      setBusy(false);
    }
  };

  const doClear = async () => {
    const ok = await confirmDestructive(
      'すべて消しますか',
      `手紙${letters.length}通が、二度と読めなくなります。取り消せません。`,
      'すべて消す',
    );
    if (!ok) return;
    setBusy(true);
    try {
      await onClearAll();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12} disabled={busy}>
          <Text style={styles.headerLink}>もどる</Text>
        </Pressable>
        <Text style={styles.headerTitle}>設定</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {missingCount > 0 && (
          <View style={styles.alert}>
            <Text style={styles.alertText}>
              通知の予約が {missingCount}通ぶん 失われています。
            </Text>
            <Pressable
              style={[styles.alertButton, busy && styles.busy]}
              disabled={busy}
              onPress={async () => {
                setBusy(true);
                try {
                  const { rescheduled, permissionDenied } = await onReschedule();
                  if (permissionDenied) {
                    notice(
                      '通知が許可されていません',
                      '端末の設定で年後の通知を許可すると、入れ直せます。',
                    );
                  } else if (rescheduled > 0) {
                    notice('入れ直しました', `${rescheduled}通ぶんの予約を入れ直しました。`);
                  } else {
                    notice(
                      '入れ直す予約はありませんでした',
                      '通知の予約は失われていないようです。',
                    );
                  }
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Text style={styles.alertButtonLabel}>入れ直す</Text>
            </Pressable>
          </View>
        )}

        <Text style={styles.section}>手紙を守る</Text>
        <Pressable style={styles.row} onPress={doExport} disabled={busy || letters.length === 0}>
          <Text style={styles.rowLabel}>書き出す（{letters.length}通）</Text>
        </Pressable>
        <Pressable style={styles.row} onPress={doImport} disabled={busy}>
          <Text style={styles.rowLabel}>読み込む</Text>
        </Pressable>
        <Text style={styles.note}>
          書き出したファイルの中身は、そのまま読めます。{'\n'}
          封を守りたいなら、退避したあと開かないでください。
        </Text>

        <Text style={styles.section}>このアプリについて</Text>
        <Text style={styles.about}>
          年後は、いまのあなたが書いた手紙を封じ、指定した日に届けるアプリです。{'\n\n'}
          正直にお伝えしておきます。{'\n\n'}
          ・10年後に通知が鳴る保証はありません。アプリを消す、機種を変える、
          OS が古い予約を捨てる — どれが起きても通知は失われます。{'\n\n'}
          ・ですから通知は「気づかせる手段」でしかありません。本当の担保は、
          アプリを開けば開封できる手紙が必ず目の前に出ることです。{'\n\n'}
          ・手紙は端末の中にしかありません。端末が壊れれば手紙も消えます。
          ときどき書き出して、どこかに置いておいてください。
        </Text>

        {Platform.OS === 'web' && (
          <Text style={styles.about}>
            {'\n'}これはブラウザ版です。ここではさらに正直に言う必要があります。{'\n\n'}
            ・手紙はこのブラウザの保存領域にあります。履歴やサイトデータを消すと、
            手紙も一緒に消えます。シークレットウィンドウなら閉じた時点で消えます。{'\n\n'}
            ・ブラウザでは開封日の通知を予約できません。開封日を過ぎたあと、
            自分でここを開いてください。{'\n\n'}
            ・10年もたせたいなら、ブラウザ版ではなくアプリ版を使うか、
            書き出したファイルを自分で保管してください。
          </Text>
        )}

        <Text style={styles.section}>危険な操作</Text>
        <Pressable style={styles.row} onPress={doClear} disabled={busy || letters.length === 0}>
          <Text style={styles.danger}>すべて消す（初期化）</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  headerTitle: { color: colors.text, fontSize: 16 },
  headerLink: { color: colors.textDim, fontSize: 15, minWidth: 56 },
  headerSpacer: { minWidth: 56 },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  section: {
    color: colors.textDim, fontSize: 13, letterSpacing: 2,
    marginTop: spacing.xl, marginBottom: spacing.sm,
  },
  row: {
    backgroundColor: colors.card, borderRadius: radius.md,
    padding: spacing.md, marginBottom: spacing.sm,
  },
  rowLabel: { color: colors.text, fontSize: 16 },
  danger: { color: colors.danger, fontSize: 16 },
  note: { color: colors.textDim, fontSize: 13, lineHeight: 21, marginTop: spacing.sm },
  about: { color: colors.textDim, fontSize: 14, lineHeight: 24 },
  alert: {
    borderWidth: 1, borderColor: colors.accent, borderRadius: radius.md,
    padding: spacing.md, marginTop: spacing.md,
  },
  alertText: { color: colors.text, fontSize: 14, lineHeight: 22 },
  alertButton: {
    alignSelf: 'flex-start', marginTop: spacing.sm,
    borderWidth: 1, borderColor: colors.accent, borderRadius: radius.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
  },
  alertButtonLabel: { color: colors.accent, fontSize: 14 },
  busy: { opacity: 0.5 },
});
