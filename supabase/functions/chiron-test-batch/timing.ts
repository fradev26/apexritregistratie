export function buildSequentialTestTimes(nowMs: number, count = 10) {
  const rideMinutes = 4;
  const gapMinutes = 1;
  const totalMinutes = count * rideMinutes + (count - 1) * gapMinutes;
  const firstStart = nowMs - (totalMinutes + 5) * 60_000;
  return Array.from({ length: count }, (_, index) => {
    const startMs = firstStart + index * (rideMinutes + gapMinutes) * 60_000;
    return { startTime: new Date(startMs), endTime: new Date(startMs + rideMinutes * 60_000) };
  });
}