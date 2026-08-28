import { useCallback, useEffect, useState } from 'react';
import type { Letter } from '../lib/types';
import type { Draft } from '../lib/letter';
import { createLetter, markOpened } from '../lib/letter';
import { budget as computeBudget, futurePlan, planNotifications, type Budget } from '../lib/notify-plan';
import { mergeImport, type ParseResult } from '../lib/transfer';
import { now } from '../infra/clock';
import { uuid } from '../infra/ids';
import * as storage from '../infra/storage';
import * as notify from '../infra/notifications';

export type LettersApi = {
  letters: Letter[];
  ready: boolean;
  /** 保存に失敗している間 true。画面に警告を出すため */
  saveFailed: boolean;
  /** 起動時、保存データの中に壊れていて読めなかった手紙が何通あったか */
  brokenCount: number;
  /** 予約が失われている手紙の通数 */
  missingCount: number;
  getBudget: () => Budget;
  seal: (draft: Draft) => Promise<void>;
  open: (id: string) => Promise<void>;
  applyImport: (result: ParseResult) => Promise<{ added: number; skipped: number }>;
  rescheduleMissing: () => Promise<void>;
  clearAll: () => Promise<void>;
};

export function useLetters(): LettersApi {
  const [letters, setLetters] = useState<Letter[]>([]);
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [brokenCount, setBrokenCount] = useState(0);
  const [missingCount, setMissingCount] = useState(0);

  /** OS の保留通知と突き合わせて、予約が失われた手紙を数える */
  const refreshMissing = useCallback(async (source: Letter[]) => {
    const pending = await notify.pendingIds();
    const at = now();
    let missing = 0;
    for (const letter of source) {
      if (letter.openedAt !== null) continue;
      // もともと通知なしで封じた手紙は「失われた」ではない
      if (letter.notificationIds.length === 0) continue;
      if (futurePlan(letter, at).length === 0) continue;
      if (!letter.notificationIds.some((id) => pending.has(id))) missing += 1;
    }
    setMissingCount(missing);
  }, []);

  const commit = useCallback(async (next: Letter[]) => {
    setLetters(next);
    setSaveFailed(!(await storage.saveLetters(next)));
    await refreshMissing(next);
  }, [refreshMissing]);

  useEffect(() => {
    (async () => {
      const { letters: loaded, broken } = await storage.loadLetters();
      setLetters(loaded);
      setBrokenCount(broken);
      setReady(true);
      await refreshMissing(loaded);
    })();
  }, [refreshMissing]);

  const getBudget = useCallback(
    () => computeBudget(letters, now(), notify.pendingLimit()),
    [letters],
  );

  const seal = useCallback(async (draft: Draft) => {
    const at = now();
    const granted = await notify.hasPermission();
    const ids = granted
      ? await notify.scheduleAll(planNotifications(draft.title.trim(), at, draft.openAt))
      : [];
    await commit([...letters, createLetter(draft, at, uuid(), ids)]);
  }, [letters, commit]);

  const open = useCallback(async (id: string) => {
    const target = letters.find((l) => l.id === id);
    if (!target) return;
    await notify.cancel(target.notificationIds);
    await commit(letters.map((l) => (l.id === id ? markOpened(l, now()) : l)));
  }, [letters, commit]);

  const applyImport = useCallback(async (result: ParseResult) => {
    if (!result.ok) return { added: 0, skipped: 0 };
    const { merged, added, skipped } = mergeImport(letters, result.letters);
    // 読み込んだ直後は予約がゼロなのが自明なので、ここだけは自動で予約し直す
    const granted = added.length > 0 ? await notify.requestPermission() : false;
    const at = now();
    const addedIds = new Set(added.map((l) => l.id));
    const withIds = await Promise.all(
      merged.map(async (l) => {
        if (!addedIds.has(l.id) || l.openedAt !== null) return l;
        const plan = futurePlan(l, at);
        if (!granted || plan.length === 0) return { ...l, notificationIds: [] };
        return { ...l, notificationIds: await notify.scheduleAll(plan) };
      }),
    );
    await commit(withIds);
    return { added: added.length, skipped };
  }, [letters, commit]);

  const rescheduleMissing = useCallback(async () => {
    if (!(await notify.requestPermission())) return;
    const pending = await notify.pendingIds();
    const at = now();
    const next = await Promise.all(
      letters.map(async (l) => {
        if (l.openedAt !== null) return l;
        if (l.notificationIds.length === 0) return l;
        if (l.notificationIds.some((id) => pending.has(id))) return l;
        const plan = futurePlan(l, at);
        if (plan.length === 0) return l;
        await notify.cancel(l.notificationIds);
        return { ...l, notificationIds: await notify.scheduleAll(plan) };
      }),
    );
    await commit(next);
  }, [letters, commit]);

  const clearAll = useCallback(async () => {
    for (const l of letters) await notify.cancel(l.notificationIds);
    await storage.clearLetters();
    setLetters([]);
    setSaveFailed(false);
    setMissingCount(0);
  }, [letters]);

  return {
    letters, ready, saveFailed, brokenCount, missingCount,
    getBudget, seal, open, applyImport, rescheduleMissing, clearAll,
  };
}
