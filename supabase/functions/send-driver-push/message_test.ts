import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { buildMessage, classify, envOrder, normalizeLocale } from './message.ts';

Deno.test('title in driver language, NL default', () => {
  assertEquals(buildMessage(normalizeLocale(null), null, null).title, 'Nieuwe rit toegewezen');
  assertEquals(buildMessage('fr', null, null).title, 'Nouvelle course attribuée');
});

Deno.test('body has pickup time in Europe/Brussels and pickup address', () => {
  // 2026-07-01 08:30 UTC = 10:30 Brussels (CEST)
  const m = buildMessage('nl', '2026-07-01T08:30:00Z', 'Kouter 1, 9000 Gent');
  assert(m.body.includes('10:30'), m.body);
  assert(m.body.includes('Kouter 1, 9000 Gent'));
});

Deno.test('unknown env: production first, then sandbox', () => {
  assertEquals(envOrder(null), ['production', 'sandbox']);
  assertEquals(envOrder('sandbox'), ['sandbox']);
});

Deno.test('410 removes token, BadDeviceToken tries other env', () => {
  assertEquals(classify(410, 'Unregistered'), 'remove');
  assertEquals(classify(400, 'BadDeviceToken'), 'try-other-env');
  assertEquals(classify(200, null), 'ok');
});

import { buildOpenRideMessage } from './message.ts';
Deno.test('ride_open push: vaste tekst zonder ritgegevens', () => {
  const m = buildOpenRideMessage('nl');
  if (m.body !== 'Je rit loopt nog – rond hem af in APEX Driver.') throw new Error(m.body);
});
