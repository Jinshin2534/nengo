import React, { useState } from 'react';
import {
  View, Text, TextInput, Pressable, ScrollView, StyleSheet, Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { presets } from '../lib/presets';
import { addDays, addYears, atNineAM } from '../lib/date';
import { validateDraft, errorMessage, TITLE_MAX, BODY_MAX, MAX_YEARS_AHEAD } from '../lib/letter';
import { formatDate, formatTime } from '../lib/view';
import { now } from '../infra/clock';
import type { WriteDraft } from './draft';
import { colors, spacing, radius } from './theme';

type Props = {
  /** 書きかけの手紙。封じる確認画面から戻ってきたときは前回の入力が入っている */
  draft: WriteDraft;
  onCancel: () => void;
  onNext: (draft: WriteDraft & { openAt: Date }) => void;
};

export function WriteScreen({ draft, onCancel, onNext }: Props) {
  const [title, setTitle] = useState(draft.title);
  const [body, setBody] = useState(draft.body);
  const [openAt, setOpenAt] = useState<Date | null>(draft.openAt);
  const [presetLabel, setPresetLabel] = useState<string | null>(draft.presetLabel);
  const [pickerOpen, setPickerOpen] = useState(false);

  const options = presets(__DEV__);
  const at = now();
  const errors = openAt === null ? [] : validateDraft({ title, body, openAt }, at);
  const canProceed = openAt !== null && errors.length === 0;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={onCancel} hitSlop={12}>
          <Text style={styles.headerLink}>やめる</Text>
        </Pressable>
        <Text style={styles.headerTitle}>手紙を書く</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>見出し（封をしても見えます）</Text>
        <TextInput
          style={styles.titleInput}
          value={title}
          onChangeText={setTitle}
          maxLength={TITLE_MAX}
          placeholder="未来の私へ"
          placeholderTextColor={colors.textDim}
        />
        <Text style={styles.count}>{title.length} / {TITLE_MAX}</Text>

        <Text style={styles.label}>本文（開封日まで自分でも読めません）</Text>
        <TextInput
          style={styles.bodyInput}
          value={body}
          onChangeText={setBody}
          maxLength={BODY_MAX}
          multiline
          textAlignVertical="top"
          placeholder="いま思っていることを、そのまま。"
          placeholderTextColor={colors.textDim}
        />
        <Text style={styles.count}>{body.length} / {BODY_MAX}</Text>

        <Text style={styles.label}>いつ開ける？</Text>
        <View style={styles.presets}>
          {options.map((p) => {
            // 選択状態は日時ではなくラベルで持つ。確認画面から戻ってきたときには
            // now が進んでいて、p.toDate(at) は当時の openAt と一致しないため
            const selected = presetLabel === p.label;
            return (
              <Pressable
                key={p.label}
                style={[styles.preset, selected && styles.presetSelected]}
                onPress={() => {
                  setOpenAt(p.toDate(at));
                  setPresetLabel(p.label);
                }}
              >
                <Text style={[styles.presetLabel, selected && styles.presetLabelSelected]}>
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
          <Pressable
            style={[
              styles.preset,
              presetLabel === null && openAt !== null && styles.presetSelected,
            ]}
            onPress={() => setPickerOpen(true)}
          >
            <Text
              style={[
                styles.presetLabel,
                presetLabel === null && openAt !== null && styles.presetLabelSelected,
              ]}
            >
              日付を選ぶ
            </Text>
          </Pressable>
        </View>

        {openAt !== null && (
          <Text style={styles.chosen}>
            {formatDate(openAt)} {formatTime(openAt)} に開封
          </Text>
        )}

        {errors.map((e) => (
          <Text key={e} style={styles.error}>{errorMessage(e)}</Text>
        ))}

        {pickerOpen && (
          <>
            <DateTimePicker
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              value={openAt ?? atNineAM(addYears(at, 1))}
              minimumDate={atNineAM(addDays(at, 1))}
              maximumDate={atNineAM(addYears(at, MAX_YEARS_AHEAD))}
              onChange={(_event, date) => {
                // Android のダイアログは自分で閉じる。iOS は画面内に居座るので
                // 下の「閉じる」で畳む
                setPickerOpen(Platform.OS === 'ios');
                if (date) {
                  setOpenAt(atNineAM(date));
                  setPresetLabel(null);
                }
              }}
            />
            {Platform.OS === 'ios' && (
              <Pressable style={styles.pickerDone} onPress={() => setPickerOpen(false)}>
                <Text style={styles.pickerDoneLabel}>閉じる</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>

      <Pressable
        style={[styles.next, !canProceed && styles.nextDisabled]}
        disabled={!canProceed}
        onPress={() => onNext({ title, body, openAt: openAt as Date, presetLabel })}
      >
        <Text style={styles.nextLabel}>封をする前に確認する</Text>
      </Pressable>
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
  label: { color: colors.textDim, fontSize: 13, marginTop: spacing.lg, marginBottom: spacing.sm },
  titleInput: {
    color: colors.text, fontSize: 17, backgroundColor: colors.card,
    borderRadius: radius.md, padding: spacing.md,
  },
  bodyInput: {
    color: colors.text, fontSize: 16, lineHeight: 26, backgroundColor: colors.card,
    borderRadius: radius.md, padding: spacing.md, minHeight: 220,
  },
  count: { color: colors.textDim, fontSize: 12, textAlign: 'right', marginTop: spacing.xs },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  preset: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
  },
  presetSelected: { borderColor: colors.accent, backgroundColor: '#2A231A' },
  presetLabel: { color: colors.textDim, fontSize: 15 },
  presetLabelSelected: { color: colors.accent },
  chosen: { color: colors.accent, fontSize: 16, marginTop: spacing.md },
  pickerDone: { alignSelf: 'flex-end', padding: spacing.sm },
  pickerDoneLabel: { color: colors.accent, fontSize: 15 },
  error: { color: colors.danger, fontSize: 13, marginTop: spacing.sm },
  next: {
    backgroundColor: colors.accent, margin: spacing.lg,
    borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center',
  },
  nextDisabled: { opacity: 0.35 },
  nextLabel: { color: '#1A1512', fontSize: 17, fontWeight: '600' },
});
