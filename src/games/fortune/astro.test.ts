import { describe, expect, it } from 'vitest';
import { CAN, CHI, NAP_AM, ELEMENTS, chineseProfile, chiRelation, compat, dayCanChi, elementRelation, hourRange, jdFromDate, luckyHours, napAmOf, solarToLunar, westernSign, yearCan, yearChi } from './astro';

describe('lunar calendar', () => {
  it('finds Tết (lunar 1/1) on the known dates', () => {
    const tet: [number, number, number][] = [[10, 2, 2024], [29, 1, 2025], [17, 2, 2026], [22, 1, 2023], [1, 2, 2022], [12, 2, 2021], [25, 1, 2020], [5, 2, 2019], [16, 2, 2018], [5, 2, 2000], [27, 1, 1990], [2, 2, 1984], [31, 1, 1976]];
    for (const [d, m, y] of tet) expect(solarToLunar(d, m, y), `${d}/${m}/${y}`).toMatchObject({ day: 1, month: 1, year: y, leap: false });
  });
  it('the lunar year changes at Tết, not on 1 January', () => {
    expect(solarToLunar(9, 2, 2024).year).toBe(2023);
    expect(solarToLunar(1, 1, 2024).year).toBe(2023);
    expect(solarToLunar(10, 2, 2024).year).toBe(2024);
    expect(solarToLunar(4, 2, 2000).year).toBe(1999);
  });
  it('counts days inside a month', () => {
    expect(solarToLunar(24, 2, 2024)).toMatchObject({ day: 15, month: 1, year: 2024 }); // Rằm tháng Giêng
  });
});

describe('Can Chi', () => {
  it('names the year', () => {
    expect(`${CAN[yearCan(2024)]} ${CHI[yearChi(2024)]}`).toBe('Giáp Thìn');
    expect(`${CAN[yearCan(1998)]} ${CHI[yearChi(1998)]}`).toBe('Mậu Dần');
    expect(`${CAN[yearCan(1984)]} ${CHI[yearChi(1984)]}`).toBe('Giáp Tý');
    expect(`${CAN[yearCan(2000)]} ${CHI[yearChi(2000)]}`).toBe('Canh Thìn');
  });
  it('names the day', () => {
    const a = dayCanChi(1, 1, 2000);
    expect(`${CAN[a.can]} ${CHI[a.chi]}`).toBe('Mậu Ngọ');
    const b = dayCanChi(10, 2, 2024);
    expect(`${CAN[b.can]} ${CHI[b.chi]}`).toBe('Giáp Thìn');
  });
  it('nạp âm and the element', () => {
    expect(NAP_AM[napAmOf(1998)][0]).toBe('Thành Đầu Thổ');
    expect(NAP_AM[napAmOf(2024)][0]).toBe('Phúc Đăng Hỏa');
    expect(NAP_AM[napAmOf(1984)][0]).toBe('Hải Trung Kim');
    expect(NAP_AM[napAmOf(1985)][0]).toBe('Hải Trung Kim');
    expect(ELEMENTS[NAP_AM[napAmOf(1998)][1]]).toBe('Thổ');
    // every nạp âm name ends with its element
    for (const [name, el] of NAP_AM) expect(name.endsWith(ELEMENTS[el])).toBe(true);
  });
  it('profile of a January birth uses the previous lunar year', () => {
    expect(chineseProfile(15, 1, 2000)).toMatchObject({ lunarYear: 1999, chi: yearChi(1999) });
    expect(chineseProfile(15, 3, 2000)).toMatchObject({ lunarYear: 2000, chi: yearChi(2000) });
  });
  it('lucky hours: six per day, and the table is consistent', () => {
    for (let c = 0; c < 12; c++) expect(luckyHours(c)).toHaveLength(6);
    expect(luckyHours(6)).toEqual(luckyHours(0)); // Ngọ day = Tý day
    expect(luckyHours(2)).toEqual([0, 1, 4, 5, 7, 10]); // Dần day: Tý Sửu Thìn Tỵ Mùi Tuất
    expect(hourRange(0)).toBe('23:00-01:00');
    expect(hourRange(6)).toBe('11:00-13:00');
  });
  it('julian day of 2000-01-01', () => expect(jdFromDate(1, 1, 2000)).toBe(2451545));
});

describe('Western zodiac', () => {
  it('uses the usual boundaries', () => {
    const cases: [number, number, number][] = [
      [3, 21, 0], [3, 20, 11], [4, 19, 0], [4, 20, 1], [5, 21, 2], [6, 21, 3], [7, 23, 4], [8, 23, 5], [9, 23, 6], [10, 23, 7], [11, 22, 8],
      [12, 21, 8], [12, 22, 9], [12, 31, 9], [1, 1, 9], [1, 19, 9], [1, 20, 10], [2, 18, 10], [2, 19, 11],
    ];
    for (const [m, d, sign] of cases) expect(westernSign(m, d), `${d}/${m}`).toBe(sign);
  });
  it('gives every day of the year a sign', () => {
    for (let m = 1; m <= 12; m++) for (let d = 1; d <= new Date(2024, m, 0).getDate(); d++) expect(westernSign(m, d)).toBeGreaterThanOrEqual(0);
  });
});

describe('relations', () => {
  it('Chi relations', () => {
    expect(chiRelation(0, 4)).toBe('tamhop'); // Tý Thìn
    expect(chiRelation(8, 0)).toBe('tamhop'); // Thân Tý
    expect(chiRelation(0, 1)).toBe('luchop'); // Tý Sửu
    expect(chiRelation(0, 6)).toBe('xung'); // Tý Ngọ
    expect(chiRelation(3, 3)).toBe('same');
    expect(chiRelation(0, 2)).toBe('none');
  });
  it('element relations (Kim 0, Mộc 1, Thủy 2, Hỏa 3, Thổ 4)', () => {
    expect(elementRelation(0, 2)).toBe('sinh'); // Kim sinh Thủy
    expect(elementRelation(2, 0)).toBe('sinh');
    expect(elementRelation(1, 3)).toBe('sinh'); // Mộc sinh Hỏa
    expect(elementRelation(0, 1)).toBe('khac'); // Kim khắc Mộc
    expect(elementRelation(4, 2)).toBe('khac'); // Thổ khắc Thủy
    expect(elementRelation(3, 3)).toBe('same');
  });
  it('compatibility is symmetric and stays between 15 and 99', () => {
    for (let a = 0; a < 12; a++)
      for (let b = 0; b < 12; b++) {
        const x = compat({ sign: a, chi: b, napAm: (a * 3 + b) % 30 }, { sign: b, chi: a, napAm: (b * 5 + a) % 30 });
        const y = compat({ sign: b, chi: a, napAm: (b * 5 + a) % 30 }, { sign: a, chi: b, napAm: (a * 3 + b) % 30 });
        expect(x.score).toBe(y.score);
        expect(x.score).toBeGreaterThanOrEqual(15);
        expect(x.score).toBeLessThanOrEqual(99);
      }
  });
});
