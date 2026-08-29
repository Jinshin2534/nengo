import {
  addMonths,
  addYears,
  addDays,
  atNineAM,
  startOfDay,
  monthsBetween,
  remainingLabel,
} from '../date';

const d = (s: string) => new Date(s);

describe('addMonths', () => {
  it('普通に月を足す', () => {
    expect(addMonths(d('2026-08-28T09:00:00'), 3).toISOString())
      .toBe(d('2026-11-28T09:00:00').toISOString());
  });

  it('行き先の月に日が無ければ月末に寄せる', () => {
    // 1月31日の1ヶ月後は「3月3日」ではなく2月28日
    expect(addMonths(d('2026-01-31T09:00:00'), 1).getMonth()).toBe(1);
    expect(addMonths(d('2026-01-31T09:00:00'), 1).getDate()).toBe(28);
  });

  it('負の月も扱える', () => {
    expect(addMonths(d('2026-03-31T09:00:00'), -1).getDate()).toBe(28);
  });

  it('時刻は変えない', () => {
    const r = addMonths(d('2026-08-28T09:00:00'), 1);
    expect(r.getHours()).toBe(9);
    expect(r.getMinutes()).toBe(0);
  });
});

describe('addYears', () => {
  it('普通に年を足す', () => {
    expect(addYears(d('2026-08-28T09:00:00'), 10).getFullYear()).toBe(2036);
    expect(addYears(d('2026-08-28T09:00:00'), 10).getDate()).toBe(28);
  });

  it('2月29日の3年後は2月28日（3月1日ではない）', () => {
    const r = addYears(d('2028-02-29T09:00:00'), 3);
    expect(r.getFullYear()).toBe(2031);
    expect(r.getMonth()).toBe(1); // 2月
    expect(r.getDate()).toBe(28);
  });

  it('2月29日の4年後は2月29日のまま', () => {
    const r = addYears(d('2028-02-29T09:00:00'), 4);
    expect(r.getFullYear()).toBe(2032);
    expect(r.getMonth()).toBe(1);
    expect(r.getDate()).toBe(29);
  });
});

describe('addDays', () => {
  it('月をまたぐ', () => {
    const r = addDays(d('2026-08-30T09:00:00'), 3);
    expect(r.getMonth()).toBe(8); // 9月
    expect(r.getDate()).toBe(2);
  });
});

describe('atNineAM', () => {
  it('その日の09:00ちょうどに丸める', () => {
    const r = atNineAM(d('2026-08-28T23:45:12'));
    expect(r.getDate()).toBe(28);
    expect(r.getHours()).toBe(9);
    expect(r.getMinutes()).toBe(0);
    expect(r.getSeconds()).toBe(0);
    expect(r.getMilliseconds()).toBe(0);
  });
});

describe('startOfDay', () => {
  it('その日の00:00ちょうどに丸める', () => {
    const r = startOfDay(d('2026-08-28T23:45:12'));
    expect(r.getDate()).toBe(28);
    expect(r.getHours()).toBe(0);
    expect(r.getMinutes()).toBe(0);
    expect(r.getSeconds()).toBe(0);
    expect(r.getMilliseconds()).toBe(0);
  });
});

describe('monthsBetween', () => {
  it('丸1年は12', () => {
    expect(monthsBetween(d('2026-08-28T09:00:00'), d('2027-08-28T09:00:00'))).toBe(12);
  });

  it('1日足りなければ11', () => {
    expect(monthsBetween(d('2026-08-28T09:00:00'), d('2027-08-27T09:00:00'))).toBe(11);
  });

  it('同じ日なら0', () => {
    expect(monthsBetween(d('2026-08-28T09:00:00'), d('2026-08-28T09:00:00'))).toBe(0);
  });

  it('過去向きは0を下回らないことを求めない（負を返す）', () => {
    expect(monthsBetween(d('2027-08-28T09:00:00'), d('2026-08-28T09:00:00'))).toBe(-12);
  });

  it('時刻は無視する（正午に書いて10年後の朝9時なら120ヶ月）', () => {
    expect(monthsBetween(d('2026-08-28T12:00:00'), d('2036-08-28T09:00:00'))).toBe(120);
  });

  it('日付が1日でも足りなければ、時刻に関係なく切り捨てる', () => {
    expect(monthsBetween(d('2026-08-28T00:00:00'), d('2027-08-27T23:59:59'))).toBe(11);
  });
});

describe('remainingLabel', () => {
  const now = d('2026-08-28T09:00:00');

  it('開封日を過ぎていれば開封できますと言う', () => {
    expect(remainingLabel(d('2026-08-28T09:00:00'), now)).toBe('開封できます');
    expect(remainingLabel(d('2026-08-27T09:00:00'), now)).toBe('開封できます');
  });

  it('1年以上は年とヶ月', () => {
    expect(remainingLabel(d('2029-10-28T09:00:00'), now)).toBe('あと3年2ヶ月');
  });

  it('ヶ月が0なら年だけ', () => {
    expect(remainingLabel(d('2029-08-28T09:00:00'), now)).toBe('あと3年');
  });

  it('1年未満1ヶ月以上はヶ月', () => {
    expect(remainingLabel(d('2027-03-28T09:00:00'), now)).toBe('あと7ヶ月');
  });

  it('1ヶ月未満1日以上は日', () => {
    expect(remainingLabel(d('2026-09-15T09:00:00'), now)).toBe('あと18日');
  });

  it('1日未満1時間以上は時間', () => {
    expect(remainingLabel(d('2026-08-28T12:00:00'), now)).toBe('あと3時間');
  });

  it('1時間未満1分以上は分', () => {
    expect(remainingLabel(d('2026-08-28T09:12:00'), now)).toBe('あと12分');
  });

  it('1分未満はまもなく', () => {
    expect(remainingLabel(d('2026-08-28T09:00:30'), now)).toBe('まもなく');
  });

  it('正午に見ても、1年後の朝9時は「あと1年」と出る', () => {
    expect(remainingLabel(d('2027-08-28T09:00:00'), d('2026-08-28T12:00:00'))).toBe('あと1年');
  });
});
