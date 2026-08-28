/**
 * 封をした一通の手紙。
 *
 * body は openAt を過ぎるまで、いかなる画面・通知にも出してはならない。
 * この不変条件は型では守れないので、UI 側で「封印中の手紙には body を渡さない」ことで守る。
 */
export type Letter = {
  /** uuid v4 */
  id: string;
  /** 見出し。封印中も見える唯一の中身。trim 後 1〜40 文字 */
  title: string;
  /** 本文。trim 後 1〜10000 文字 */
  body: string;
  /** ISO8601。書いて封じた瞬間 */
  writtenAt: string;
  /** ISO8601。開封日の 09:00(端末ローカル時刻) */
  openAt: string;
  /** ISO8601。開封した瞬間。null なら未開封 */
  openedAt: string | null;
  /** 封じたとき予約に成功した通知の identifier。0件もありうる */
  notificationIds: string[];
};
