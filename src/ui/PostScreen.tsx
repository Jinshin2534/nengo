import React from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import type { LetterCard } from '../lib/view';
import { colors, spacing, radius } from './theme';

type Props = {
  cards: LetterCard[];
  saveFailed: boolean;
  brokenCount: number;
  storageUnreadable: boolean;
  onWrite: () => void;
  onSelect: (id: string) => void;
  onSettings: () => void;
};

export function PostScreen({
  cards, saveFailed, brokenCount, storageUnreadable, onWrite, onSelect, onSettings,
}: Props) {
  const openable = cards.filter((c) => c.section === 'openable');
  const sealed = cards.filter((c) => c.section === 'sealed');
  const opened = cards.filter((c) => c.section === 'opened');

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.appName}>年後</Text>
        <Pressable onPress={onSettings} hitSlop={12}>
          <Text style={styles.headerLink}>設定</Text>
        </Pressable>
      </View>

      {saveFailed && (
        <Text style={styles.warning}>
          保存できていません。この手紙は端末に残らないおそれがあります。
        </Text>
      )}

      {brokenCount > 0 && (
        <Text style={styles.warning}>
          保存されていた手紙のうち{brokenCount}通が壊れていて読めませんでした。
          読めなかったぶんは端末内に退避してあります。
        </Text>
      )}

      {storageUnreadable && (
        <Text style={styles.warning}>
          保存されていた手紙を読み出せませんでした。手紙が無いのではありません。
          読めなかったデータは端末内に退避してあり、消してはいません。
        </Text>
      )}

      <ScrollView contentContainerStyle={styles.scroll}>
        {openable.map((card) => (
          <Pressable key={card.id} style={styles.arrived} onPress={() => onSelect(card.id)}>
            <Text style={styles.arrivedLabel}>届いています</Text>
            <Text style={styles.arrivedTitle}>{card.title}</Text>
            <Text style={styles.arrivedMeta}>{card.writtenAtLabel}に書いた手紙</Text>
          </Pressable>
        ))}

        {sealed.length > 0 && <Text style={styles.section}>封をした手紙</Text>}
        {sealed.map((card) => (
          <View key={card.id} style={styles.sealed}>
            <View style={styles.row}>
              <Text style={styles.title} numberOfLines={1}>{card.title}</Text>
              {!card.hasNotification && <Text style={styles.badge}>通知なし</Text>}
            </View>
            <Text style={styles.meta}>{card.openAtLabel} に開封</Text>
            <Text style={styles.remaining}>{card.remaining}</Text>
          </View>
        ))}

        {opened.length > 0 && <Text style={styles.section}>読んだ手紙</Text>}
        {opened.map((card) => (
          <Pressable key={card.id} style={styles.opened} onPress={() => onSelect(card.id)}>
            <Text style={styles.title} numberOfLines={1}>{card.title}</Text>
            <Text style={styles.meta}>{card.writtenAtLabel} → {card.openAtLabel}</Text>
          </Pressable>
        ))}

        {cards.length === 0 && (
          <Text style={styles.empty}>
            まだ手紙がありません。{'\n'}未来の自分に一通、書いてみませんか。
          </Text>
        )}
      </ScrollView>

      <Pressable style={styles.write} onPress={onWrite}>
        <Text style={styles.writeLabel}>手紙を書く</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  appName: { color: colors.accent, fontSize: 22, letterSpacing: 4 },
  headerLink: { color: colors.textDim, fontSize: 15 },
  warning: {
    color: colors.danger, fontSize: 13,
    paddingHorizontal: spacing.lg, paddingBottom: spacing.sm,
  },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  section: {
    color: colors.textDim, fontSize: 13, letterSpacing: 2,
    marginTop: spacing.lg, marginBottom: spacing.sm,
  },
  arrived: {
    backgroundColor: colors.seal, borderRadius: radius.md,
    padding: spacing.lg, marginBottom: spacing.md,
  },
  arrivedLabel: { color: '#F2E3C8', fontSize: 12, letterSpacing: 3 },
  arrivedTitle: { color: '#FFF8EC', fontSize: 20, marginTop: spacing.sm },
  arrivedMeta: { color: '#E4C9C9', fontSize: 13, marginTop: spacing.xs },
  sealed: {
    backgroundColor: colors.cardMuted, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
    padding: spacing.md, marginBottom: spacing.sm,
  },
  opened: {
    backgroundColor: colors.card, borderRadius: radius.md,
    padding: spacing.md, marginBottom: spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { color: colors.text, fontSize: 16, flexShrink: 1 },
  badge: {
    color: colors.textDim, fontSize: 11, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.sm, paddingHorizontal: spacing.xs, paddingVertical: 1,
  },
  meta: { color: colors.textDim, fontSize: 13, marginTop: spacing.xs },
  remaining: { color: colors.accent, fontSize: 14, marginTop: spacing.xs },
  empty: {
    color: colors.textDim, fontSize: 15, textAlign: 'center',
    marginTop: spacing.xl * 2, lineHeight: 26,
  },
  write: {
    backgroundColor: colors.accent, margin: spacing.lg,
    borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center',
  },
  writeLabel: { color: '#1A1512', fontSize: 17, fontWeight: '600' },
});
