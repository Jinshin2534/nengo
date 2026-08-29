import { presets } from '../presets';

const NOW = new Date('2026-08-28T12:34:56');

describe('presets', () => {
  it('本番では4つ', () => {
    expect(presets(false).map((p) => p.label)).toEqual(['1年後', '3年後', '5年後', '10年後']);
  });

  it('開発では短いものが足される', () => {
    const labels = presets(true).map((p) => p.label);
    expect(labels).toHaveLength(6);
    expect(labels).toContain('1分後（開発）');
    expect(labels).toContain('5分後（開発）');
  });

  it('年のプリセットは同月同日の09:00になる', () => {
    const d = presets(false)[3].toDate(NOW); // 10年後
    expect(d.getFullYear()).toBe(2036);
    expect(d.getMonth()).toBe(7);
    expect(d.getDate()).toBe(28);
    expect(d.getHours()).toBe(9);
    expect(d.getMinutes()).toBe(0);
  });

  it('開発プリセットは分単位で先に進む', () => {
    const d = presets(true).find((p) => p.label === '1分後（開発）')!.toDate(NOW);
    expect(d.getTime() - NOW.getTime()).toBe(60_000);
  });

  it('どのプリセットも現在より未来になる', () => {
    for (const p of presets(true)) {
      expect(p.toDate(NOW).getTime()).toBeGreaterThan(NOW.getTime());
    }
  });
});
