import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import type { LetterCard } from '../lib/view';
import { notice } from './dialog';
import { colors, spacing, radius } from './theme';

type Props = {
  card: LetterCard;
  onBack: () => void;
  onOpen: () => Promise<void>;
};

export function LetterScreen({ card, onBack, onOpen }: Props) {
  const [opening, setOpening] = useState(false);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12} disabled={opening}>
          <Text style={styles.headerLink}>もどる</Text>
        </Pressable>
      </View>

      {card.section === 'openable' ? (
        <View style={styles.sealedWrap}>
          <Text style={styles.eyebrow}>{card.writtenAtLabel} のあなたから</Text>
          <Text style={styles.sealedTitle}>{card.title}</Text>
          <View style={styles.wax}>
            <Text style={styles.waxMark}>封</Text>
          </View>
          <Text style={styles.hint}>封を切ると、もとには戻せません。</Text>
          <Pressable
            style={[styles.openButton, opening && styles.opening]}
            disabled={opening}
            onPress={async () => {
              setOpening(true);
              try {
                await onOpen();
              } catch {
                notice('開けませんでした', 'もう一度お試しください。');
              } finally {
                // 失敗しても「もどる」まで押せないままにしない
                setOpening(false);
              }
            }}
          >
            <Text style={styles.openLabel}>{opening ? '開けています…' : '封を切る'}</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.eyebrow}>{card.writtenAtLabel} のあなたから</Text>
          <Text style={styles.title}>{card.title}</Text>
          <Text style={styles.body}>{card.body}</Text>
          <Text style={styles.footer}>
            {card.writtenAtLabel} に書き、{card.openAtLabel} に開封。
          </Text>
        </ScrollView>
      )}
    </View>
  );
}

/**
 * 手紙が見当たらないときの画面。
 * 全消去などで手元から消えた手紙を開こうとしたとき、何も描かずに
 * 行き止まりにしてしまわないための逃げ道。
 */
export function MissingLetterScreen({ onBack }: { onBack: () => void }) {
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12}>
          <Text style={styles.headerLink}>もどる</Text>
        </Pressable>
      </View>
      <View style={styles.sealedWrap}>
        <Text style={styles.hint}>この手紙は見当たりません。</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  headerLink: { color: colors.textDim, fontSize: 15 },
  sealedWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  eyebrow: { color: colors.textDim, fontSize: 13, letterSpacing: 2 },
  sealedTitle: {
    color: colors.text, fontSize: 24, marginTop: spacing.md,
    textAlign: 'center', lineHeight: 34,
  },
  wax: {
    width: 96, height: 96, borderRadius: 48, backgroundColor: colors.seal,
    alignItems: 'center', justifyContent: 'center', marginVertical: spacing.xl,
  },
  waxMark: { color: '#FFE9CE', fontSize: 34 },
  hint: { color: colors.textDim, fontSize: 14, marginBottom: spacing.lg },
  openButton: {
    backgroundColor: colors.accent, borderRadius: radius.md,
    paddingVertical: spacing.md, paddingHorizontal: spacing.xl * 2,
  },
  opening: { opacity: 0.5 },
  openLabel: { color: '#1A1512', fontSize: 17, fontWeight: '600' },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  title: { color: colors.accent, fontSize: 24, marginTop: spacing.sm },
  body: { color: colors.text, fontSize: 16, lineHeight: 30, marginTop: spacing.lg },
  footer: {
    color: colors.textDim, fontSize: 13, marginTop: spacing.xl,
    borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md,
  },
});
