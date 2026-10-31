import { noticeDeadline } from './deadline.ts';

const notice = '2026-10-31T10:10:00.000Z';
const minimum = '2026-11-14T10:10:00.000Z';
function equal(actual: string, expected: string) {
  if (actual !== expected) throw new Error(`Expected ${expected}, got ${actual}`);
}
Deno.test('notice without override gives exactly fourteen days', () => equal(noticeDeadline(notice, null), minimum));
Deno.test('old override cannot shorten the written fourteen-day notice', () => equal(noticeDeadline(notice, '2026-10-01T00:00:00.000Z'), minimum));
Deno.test('override thirteen days after notice clamps to fourteen days', () => equal(noticeDeadline(notice, '2026-11-13T10:10:00.000Z'), minimum));
Deno.test('later override is retained in the written notice', () => equal(noticeDeadline(notice, '2026-11-20T10:10:00.000Z'), '2026-11-20T10:10:00.000Z'));