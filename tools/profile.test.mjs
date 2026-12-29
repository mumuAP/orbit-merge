import { test } from "node:test";
import assert from "node:assert/strict";
import { streak, milestones } from "../web/profile.ts";
test("streak includes yesterday and today", () => {
  assert.equal(streak(8, 3, 9), 3);
  assert.equal(streak(9, 4, 9), 4);
});
test("a skipped UTC day breaks the displayed streak", () =>
  assert.equal(streak(7, 3, 9), 0));
test("milestone flags follow contract bit order", () => {
  for (let i = 0; i < 16; i++)
    assert.deepEqual(
      milestones(i),
      [0, 1, 2, 3].map((b) => Boolean((i >> b) % 2)),
    );
});
