import { test } from "node:test";
import assert from "node:assert/strict";
import { dayIndex, dayCount, dateKey, onDay, localDay } from "../client/src/engine/calendar.js";

test("turns cross leap days and year boundaries one day at a time", () => {
  assert.equal(dateKey(0), "0001-01-01");
  assert.equal(dateKey(dayCount - 1), "9999-12-31");
  assert.equal(dateKey(dayIndex("2024-03-01") - 1), "2024-02-29");
  assert.equal(dateKey(dayIndex("2025-12-31") + 1), "2026-01-01");
});

test("day selection uses local dates across DST and UTC midnight", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    assert.equal(dateKey(localDay("2024-02-01T02:15:00Z")), "2024-01-31");
    for (const key of ["2024-03-10", "2024-11-03"]) {
      const index = dayIndex(key);
      const when = onDay(index, new Date(2026, 0, 10, 23, 45));
      assert.equal(localDay(when), index);
      assert.equal(new Date(when).getHours(), 23);
      assert.equal(localDay(onDay(index + 1)), index + 1);
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
