import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyRootOp, defaultRoot, partners, shownName, meatKey, view } from '../public/model.js';

test('a couple splits into two names, sharing the surname when only the second has it', () => {
  assert.deepEqual(partners('אסף ואיימי כהן'), ['אסף כהן', 'איימי כהן']);
  assert.deepEqual(partners('יובל ברוט ועדי זרגרי'), ['יובל ברוט', 'עדי זרגרי']);
  assert.equal(partners('משפחת לוי'), null);
});

test('when one parent comes, only that parent is shown, the first by default', () => {
  const p = { name: 'אסף ואיימי כהן', adults: 1 };
  assert.equal(shownName(p), 'אסף כהן');
  assert.equal(shownName({ ...p, solo: 1 }), 'איימי כהן');
  assert.equal(shownName({ ...p, adults: 2 }), 'אסף ואיימי כהן');
});

test('gear can have several families, and removing one passes it to the next', () => {
  let r = defaultRoot();
  const e = r.events[0].event.id, g = r.events[0].gear[0].id;
  r = applyRootOp(r, { type: 'addPerson', event: e, id: 'a', name: 'א' });
  r = applyRootOp(r, { type: 'addPerson', event: e, id: 'b', name: 'ב' });
  r = applyRootOp(r, { type: 'updateGear', event: e, id: g, fields: { who: 'a', more: ['b'] } });
  assert.throws(() => applyRootOp(r, { type: 'updateGear', event: e, id: g, fields: { more: ['a'] } }));
  r = applyRootOp(r, { type: 'removePerson', event: e, id: 'a' });
  const gear = r.events[0].gear[0];
  assert.equal(gear.who, 'b');
  assert.deepEqual(gear.more, []);
});

test('the meat key turns the last event into grams per adult and per kid', () => {
  let r = defaultRoot();
  const next = r.events[0].event.id;
  r = applyRootOp(r, { type: 'addEvent', id: 'sep', kind: 'zimmer', title: 'כלנית', date: '2026-09-17', end: '2026-09-19' });
  r = applyRootOp(r, { type: 'setEvent', event: 'sep', fields: { adults: 20, kids: 20 } });
  for (const it of r.events[1].lists.meat) r = applyRootOp(r, { type: 'removeItem', event: 'sep', list: 'meat', id: it.id });
  r = applyRootOp(r, { type: 'addItem', event: 'sep', list: 'meat', id: 'm1', name: 'בשר מבוגרים (סטייקים)', qty: '4.8 ק״ג' });
  r = applyRootOp(r, { type: 'addItem', event: 'sep', list: 'meat', id: 'm2', name: 'בשר ילדים (נקניקיות)', qty: '6.5 ק״ג' });
  r = applyRootOp(r, { type: 'updateItem', event: 'sep', list: 'meat', id: 'm2', fields: { fb: 'short' } });
  r = applyRootOp(r, { type: 'addPerson', event: next, id: 'a', name: 'א', adults: 1, coming: 'yes' });
  r = applyRootOp(r, { type: 'updatePerson', event: next, id: 'a', fields: { kids: 2 } });
  const k = meatKey(r, next, '2026-12-01');
  assert.equal(k.adult, 240);
  assert.equal(k.kid, 420); // 6.5 kg ran out → ×1.3, over 20 kids
  assert.equal(k.adultKg, 0.5);
  assert.equal(k.kidKg, 1);
  assert.equal(view(r, next).people[0].adults, 1);
});

test('a job can be marked not needed this time, and cleared again', async () => {
  const { NOT_NEEDED } = await import('../public/model.js');
  let r = defaultRoot();
  const e = r.events[0].event.id;
  r = applyRootOp(r, { type: 'setBuyer', event: e, list: 'dinner', person: NOT_NEEDED });
  assert.equal(r.events[0].buyers.dinner, NOT_NEEDED);
  r = applyRootOp(r, { type: 'setBuyer', event: e, list: 'dinner', person: null });
  assert.equal(r.events[0].buyers.dinner, null);
  assert.throws(() => applyRootOp(r, { type: 'setBuyer', event: e, list: 'dinner', person: 'nobody-like-this' }));
});
