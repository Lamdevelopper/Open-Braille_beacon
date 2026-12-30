import assert from "node:assert/strict";
import test from "node:test";
import { batteryLife, countTags, current, tagCost } from "../../site/planner-math.js";

test("costs match the table of the shopping list", () => {
  const table = { 1: [270, 1010], 5: [1340, 2020], 10: [2500, 2460], 25: [5500, 5020], 50: [10990, 9280] };
  for (const [n, [xiao, board]] of Object.entries(table)) {
    const cost = tagCost(Number(n));
    assert.ok(Math.abs(cost.xiao - xiao) <= 10, `${n} XIAO: ${cost.xiao}`);
    assert.ok(Math.abs(cost.board - board) <= 10, `${n} board: ${cost.board}`);
  }
  assert.deepEqual(tagCost(0), { xiao: 0, board: 0 });
});

test("floors multiply only what repeats on each floor", () => {
  const { total, perFloor } = countTags({ floors: 3, exits: 2, info: 1, stairs: 1, elevators: 1, doors: 4, signs: 0 });
  assert.equal(perFloor, 6);
  assert.equal(total, 21);
});

test("current follows the documented estimates", () => {
  for (const [interval, expected] of [[0.25, 57], [0.5, 30], [1, 16], [2, 9]]) assert.ok(Math.abs(current(interval) - expected) < 1);
});

test("guiding shortens battery life and never makes a fast tag slower", () => {
  assert.ok(batteryLife(2, 240).years < batteryLife(2, 0).years);
  assert.ok(batteryLife(0.5, 0).years < batteryLife(2, 0).years);
});
