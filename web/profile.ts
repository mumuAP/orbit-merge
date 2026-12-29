export function streak(last: number, count: number, today: number) {
  return last < today - 1 ? 0 : count;
}
export function milestones(bits: number) {
  return [1, 2, 4, 8].map((mask) => !!(bits & mask));
}
