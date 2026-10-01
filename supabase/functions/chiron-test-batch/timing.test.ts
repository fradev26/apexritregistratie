import { assertEquals } from 'jsr:@std/assert';
import { buildSequentialTestTimes } from './timing.ts';

Deno.test('testritten volgen elkaar zonder overlap en blijven in het verleden', () => {
  const now = Date.parse('2026-01-15T12:00:00Z');
  const times = buildSequentialTestTimes(now, 10);
  assertEquals(times.length, 10);
  times.forEach((time, index) => {
    if (index > 0) {
      assertEquals(time.startTime.getTime() - times[index - 1].endTime.getTime(), 60_000);
    }
    assertEquals(time.endTime.getTime() - time.startTime.getTime(), 4 * 60_000);
    assertEquals(time.endTime.getTime() < now, true);
  });
});