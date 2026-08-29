import { useCallback, useEffect, useRef, useState } from 'react';
import type { Letter } from '../lib/types';
import type { Draft } from '../lib/letter';
import { canOpen, createLetter, markOpened } from '../lib/letter';
import { budget as computeBudget, futurePlan, planNotifications, type Budget } from '../lib/notify-plan';
import { mergeImport, type ParseResult } from '../lib/transfer';
import { now } from '../infra/clock';
import { uuid } from '../infra/ids';
import * as storage from '../infra/storage';
import * as notify from '../infra/notifications';

export type RescheduleResult = {
  /** 実際に予約を入れ直した手紙の数 */
  rescheduled: number;
  /** 通知が許可されておらず、何もできなかった */
  permissionDenied: boolean;
};

export type LettersApi = {
  letters: Letter[];
  ready: boolean;
  /** 保存に失敗している間 true。画面に警告を出すため */
  saveFailed: boolean;
  /** 起動時、保存データの中に壊れていて読めなかった手紙が何通あったか */
  brokenCount: number;
  /** 起動時、保存データそのものを読めなかった。「一通も無い」とは違う */
  storageUnreadable: boolean;
  /** 予約が失われている手紙の通数 */
  missingCount: number;
  getBudget: () => Budget;
  seal: (draft: Draft) => Promise<void>;
  open: (id: string) => Promise<void>;
  applyImport: (result: ParseResult) => Promise<{ added: number; skipped: number }>;
  rescheduleMissing: () => Promise<RescheduleResult>;
  clearAll: () => Promise<void>;
};

export function useLetters(): LettersApi {
  const [letters, setLetters] = useState<Letter[]>([]);
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [brokenCount, setBrokenCount] = useState(0);
  const [storageUnreadable, setStorageUnreadable] = useState(false);
  const [missingCount, setMissingCount] = useState(0);

  /**
   * いま確定している手紙の束。
   *
   * どの操作も通知の予約という時間のかかる処理をまたぐ。その間に state を
   * 読み直さず、レンダリング時点で掴んだ束をそのまま書き戻すと、並行して
   * 走った別の操作の結果を黙って踏み潰す（開封済みにしたはずの手紙が
   * 未開封に戻る、など。通知の取り消しは実行済みなので辻褄が合わなくなる）。
   * そこで書き戻す直前に、ここから最新の束を読む。
   */
  const lettersRef = useRef<Letter[]>([]);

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

  /**
   * 最新の束から次の束を作って保存する。
   *
   * update は**同期関数**で、その中で await してはならない。
   * 「最新の束を読む → 書き戻す」のあいだに await が挟まらないことが、
   * 取りこぼしを防いでいる肝。
   */
  const commit = useCallback(
    async (update: (current: Letter[]) => Letter[]) => {
      const next = update(lettersRef.current);
      lettersRef.current = next;
      setLetters(next);
      setSaveFailed(!(await storage.saveLetters(next)));
      await refreshMissing(next);
    },
    [refreshMissing],
  );

  useEffect(() => {
    (async () => {
      const { letters: loaded, broken, unreadable } = await storage.loadLetters();
      lettersRef.current = loaded;
      setLetters(loaded);
      setBrokenCount(broken);
      setStorageUnreadable(unreadable);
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
    // 枠が尽きているのに予約を投げると、iOS は静かに落とすくせに identifier は
    // 返してくる。すると「予約済みのはずなのに永久に見つからない」手紙ができ、
    // 設定画面が延々「予約が失われています」と言い続ける。確認画面が
    // 「通知なしで封じられます」と告げたとおりに、実際に取らない
    const room = computeBudget(lettersRef.current, at, notify.pendingLimit());
    const canNotify = granted && (!room.limited || room.remainingLetters > 0);
    const ids = canNotify
      ? await notify.scheduleAll(planNotifications(draft.title.trim(), at, draft.openAt))
      : [];
    const letter = createLetter(draft, at, uuid(), ids);
    await commit((current) => [...current, letter]);
  }, [commit]);

  const open = useCallback(async (id: string) => {
    const target = lettersRef.current.find((l) => l.id === id);
    // 開封は取り返しがつかない。どのボタンが描かれたかに任せず、ここでも確かめる
    if (target === undefined || !canOpen(target, now())) return;
    await notify.cancel(target.notificationIds);
    const at = now();
    // 待っているあいだに他所で開封されていたら、そちらの記録を尊重する
    await commit((current) =>
      current.map((l) => (l.id === id && l.openedAt === null ? markOpened(l, at) : l)),
    );
  }, [commit]);

  const applyImport = useCallback(async (result: ParseResult) => {
    if (!result.ok) return { added: 0, skipped: 0 };
    // 先に今の束と突き合わせ、本当に足す手紙にだけ予約を取る
    // （すでに持っている手紙に予約を取ると iOS の枠を無駄に食う）
    const { added } = mergeImport(lettersRef.current, result.letters);
    const granted = added.length > 0 ? await notify.requestPermission() : false;
    const at = now();
    // 読み込んだ直後は予約がゼロなのが自明なので、ここだけは自動で予約し直す
    const prepared = await Promise.all(
      added.map(async (l) => {
        if (l.openedAt !== null) return { ...l, notificationIds: [] };
        const plan = futurePlan(l, at);
        if (!granted || plan.length === 0) return { ...l, notificationIds: [] };
        return { ...l, notificationIds: await notify.scheduleAll(plan) };
      }),
    );
    // 予約のあいだに束が変わっているかもしれないので、最新の束にマージし直す。
    // 同じ手紙が別の経路で先に入っていた場合、いま取った予約は宙に浮くので拾っておく
    let addedCount = 0;
    const orphaned: string[] = [];
    await commit((current) => {
      const merged = mergeImport(current, prepared);
      addedCount = merged.added.length;
      const addedIds = new Set(merged.added.map((l) => l.id));
      for (const l of prepared) {
        if (!addedIds.has(l.id)) orphaned.push(...l.notificationIds);
      }
      return merged.merged;
    });
    if (orphaned.length > 0) await notify.cancel(orphaned);
    return { added: addedCount, skipped: result.letters.length - addedCount };
  }, [commit]);

  const rescheduleMissing = useCallback(async (): Promise<RescheduleResult> => {
    // 何が起きたか（あるいは何も起きなかったか）を呼び出し側に返す。
    // 黙って何もしないと、利用者には押しても無反応にしか見えない
    if (!(await notify.requestPermission())) {
      return { rescheduled: 0, permissionDenied: true };
    }
    const pending = await notify.pendingIds();
    const at = now();
    // 予約し直した結果を id → 新しい通知ID に集めてから、まとめて書き戻す
    const rescheduled = new Map<string, string[]>();
    for (const letter of lettersRef.current) {
      if (letter.openedAt !== null) continue;
      if (letter.notificationIds.length === 0) continue;
      if (letter.notificationIds.some((id) => pending.has(id))) continue;
      const plan = futurePlan(letter, at);
      if (plan.length === 0) continue;
      await notify.cancel(letter.notificationIds);
      rescheduled.set(letter.id, await notify.scheduleAll(plan));
    }
    if (rescheduled.size === 0) return { rescheduled: 0, permissionDenied: false };
    // 予約し直しているあいだに開封されていたら、その手紙には付け直さない。
    // markOpened は notificationIds を空にする約束なので、ここで戻すと約束が破れる
    const orphaned: string[] = [];
    let applied = 0;
    await commit((current) =>
      current.map((l) => {
        const ids = rescheduled.get(l.id);
        if (ids === undefined) return l;
        if (l.openedAt !== null) {
          orphaned.push(...ids);
          return l;
        }
        applied += 1;
        return { ...l, notificationIds: ids };
      }),
    );
    if (orphaned.length > 0) await notify.cancel(orphaned);
    return { rescheduled: applied, permissionDenied: false };
  }, [commit]);

  const clearAll = useCallback(async () => {
    // 「空にする」ことを先に確定させ、そのとき実際に消えた手紙の予約だけを
    // あとから取り消す。順序を逆にすると、取り消しているあいだに封じられた
    // 手紙まで巻き込んで消してしまう
    let removed: Letter[] = [];
    await commit((current) => {
      removed = current;
      return [];
    });
    setBrokenCount(0);
    // 全消去したのに「読み出せませんでした」が出続けないようにする。
    // いまや保存は確かに空で、それは読めている
    setStorageUnreadable(false);
    // 退避も消す。ここに本文が平文で残っていると、確認画面で告げた
    // 「二度と読めなくなります」が嘘になる
    await storage.clearSalvage();
    for (const letter of removed) await notify.cancel(letter.notificationIds);
  }, [commit]);

  return {
    letters, ready, saveFailed, brokenCount, storageUnreadable, missingCount,
    getBudget, seal, open, applyImport, rescheduleMissing, clearAll,
  };
}
