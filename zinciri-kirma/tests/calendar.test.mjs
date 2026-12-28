import test from 'node:test';
import assert from 'node:assert/strict';
import { WEEKS, key, dayOf, weekOf, countWeek, totals, layout } from '../calendar.js';

test('halkalar 4 Ocak ile 27 Aralık pazartesileri arasında', () => {
  assert.equal(key(dayOf(0, 0)), '2027-01-04');
  assert.equal(key(dayOf(51, 0)), '2027-12-27');
  for (let w = 0; w < WEEKS; w++) assert.equal(dayOf(w, 0).getDay(), 1);
});
test('tarih doğru halkaya düşer', () => {
  assert.equal(weekOf(new Date(2027, 0, 3, 23, 59)), -1);
  assert.equal(weekOf(new Date(2027, 0, 4)), 0);
  assert.equal(weekOf(new Date(2027, 0, 10, 23, 59)), 0);
  assert.equal(weekOf(new Date(2027, 0, 11)), 1);
  assert.equal(weekOf(new Date(2028, 0, 2)), 51);
  for (let w = 0; w < WEEKS; w++) for (let d = 0; d < 7; d++) assert.equal(weekOf(dayOf(w, d)), w);
});
test('dört gün güneş yapar, üç gün yapmaz', () => {
  const days = new Set([0, 2, 4, 6].map(d => key(dayOf(0, d))).concat([0, 1, 2].map(d => key(dayOf(1, d)))));
  assert.equal(countWeek(days, 0), 4);
  assert.deepEqual(totals(days), { suns: 1, marked: 7 });
});
test('halkalar üst üste binmez', () => {
  for (const tall of [false, true]) {
    const p = layout(tall);
    for (let i = 0; i < WEEKS; i++) for (let j = 0; j < i; j++)
      assert.ok(Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) > 42, `${i}-${j}`);
  }
});
