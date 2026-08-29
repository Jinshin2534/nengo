/** 現在時刻を作ってよいのはここだけ。src/lib は now を引数で受け取る */
export function now(): Date {
  return new Date();
}
