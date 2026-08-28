import * as Crypto from 'expo-crypto';

/** ID を作ってよいのはここだけ */
export function uuid(): string {
  return Crypto.randomUUID();
}
