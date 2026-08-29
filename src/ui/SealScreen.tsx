import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Alert } from 'react-native';
import type { Budget } from '../lib/notify-plan';
import { monthsBetween } from '../lib/date';
import { formatDate, formatTime } from '../lib/view';
import { now } from '../infra/clock';
import { colors, spacing, radius } from './theme';

type Props = {
  title: string;
  body: string;
  openAt: Date;
  budget: Budget;
  /** 通知の許可があるか */
  notificationsAllowed: boolean;
  onBack: () => void;
  onSeal: () => Promise<void>;
};

export function SealScreen({
  title, body, openAt, budget, notificationsAllowed, onBack, onSeal,
}: Props) {
  const [sealing, setSealing] = useState(false);
  const years = Math.floor(monthsBetween(now(), openAt) / 12);
  const willNotify = notificationsAllowed && (!budget.limited || budget.remainingLetters > 0);

  const confirm = () => {
    Alert.alert(
      '封をしますか',
      `${formatDate(openAt)} まで、この手紙は開けません。読むことも、消すこともできません。`,
      [
        { text: 'やめる', style: 'cancel' },
        {
          text: '封をする',
          style: 'destructive',
          onPress: async () => {
            // 確認画面を眺めているあいだに開封日が過ぎていることがある
            // （開発用の「1分後」など）。取り返しのつかない操作の直前に、
            // もう一度だけ見る。過ぎたまま封じると即座に開封可能になってしまう
            if (openAt.getTime() <= now().getTime()) {
              Alert.alert('開封日が過ぎました', '書き直して、開封日を選び直してください。');
              return;
            }
            setSealing(true);
            try {
              await onSeal();
              // 成功したときは呼び出し側が画面を切り替えるので、ここは戻さない
            } catch {
              setSealing(false);
              Alert.alert('封をできませんでした', 'もう一度お試しください。');
            }
          },
        },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12} disabled={sealing}>
          <Text style={styles.headerLink}>書き直す</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.eyebrow}>この手紙が届く日</Text>
        <Text style={styles.date}>{formatDate(openAt)}</Text>
        <Text style={styles.years}>
          {years >= 1 ? `${years}年後` : 'まもなく'}・{formatTime(openAt)}
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>見出し</Text>
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.cardLabel}>本文</Text>
          <Text style={styles.cardBody}>{body}</Text>
        </View>

        <Text style={styles.warning}>
          この手紙は {formatDate(openAt)} まで開けません。{'\n'}
          読むことも、消すこともできません。
        </Text>

        <View style={styles.notice}>
          {!notificationsAllowed ? (
            <Text style={styles.noticeText}>
              通知が許可されていないため、この手紙は通知なしで封じられます。
              開封日を過ぎたあとアプリを開けば届きます。
            </Text>
          ) : budget.limited && budget.remainingLetters <= 0 ? (
            <Text style={styles.noticeText}>
              通知の予約枠がいっぱいです。この手紙は通知なしで封じられます。
              開封日を過ぎたあとアプリを開けば届きます。
            </Text>
          ) : (
            <Text style={styles.noticeText}>
              通知の予約枠：
              {budget.limited ? `あと${budget.remainingLetters}通ぶん` : '無制限'}
            </Text>
          )}
        </View>
      </ScrollView>

      <Pressable style={[styles.seal, sealing && styles.sealing]} onPress={confirm} disabled={sealing}>
        <Text style={styles.sealLabel}>
          {sealing ? '封をしています…' : willNotify ? '封をする' : '通知なしで封をする'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  headerLink: { color: colors.textDim, fontSize: 15 },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  eyebrow: { color: colors.textDim, fontSize: 13, letterSpacing: 2 },
  date: { color: colors.accent, fontSize: 30, marginTop: spacing.sm },
  years: { color: colors.text, fontSize: 16, marginTop: spacing.xs },
  card: {
    backgroundColor: colors.card, borderRadius: radius.md,
    padding: spacing.md, marginTop: spacing.lg,
  },
  cardLabel: { color: colors.textDim, fontSize: 12, marginBottom: spacing.xs },
  cardTitle: { color: colors.text, fontSize: 17, marginBottom: spacing.md },
  cardBody: { color: colors.text, fontSize: 15, lineHeight: 25 },
  warning: {
    color: colors.danger, fontSize: 15, lineHeight: 24,
    marginTop: spacing.lg, textAlign: 'center',
  },
  notice: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    padding: spacing.md, marginTop: spacing.lg,
  },
  noticeText: { color: colors.textDim, fontSize: 13, lineHeight: 21 },
  seal: {
    backgroundColor: colors.seal, margin: spacing.lg,
    borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center',
  },
  sealing: { opacity: 0.5 },
  sealLabel: { color: '#FFF3E4', fontSize: 17, fontWeight: '600' },
});
