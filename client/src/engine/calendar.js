// An integer identifies a local calendar date, independent of 23/25-hour DST days.
const DAY = 86400000;
const origin = Date.parse("0001-01-01T00:00:00Z");
export const dayCount = (Date.parse("9999-12-31T00:00:00Z") - origin) / DAY + 1;
export const dayIndex = (value) => (Date.parse(value + "T00:00:00Z") - origin) / DAY;
export const dateKey = (index) => new Date(origin + index * DAY).toISOString().slice(0, 10);
const pad = (value) => String(value).padStart(2, "0");
export function localDay(value = new Date()) {
  const date = new Date(value);
  return dayIndex(
    [String(date.getFullYear()).padStart(4, "0"), pad(date.getMonth() + 1), pad(date.getDate())].join("-"),
  );
}
export const spreadOf = (entry) => localDay(entry.createdAt);
export const dayDate = (index) => new Date(dateKey(index) + "T12:00:00");
export function onDay(index, now = new Date()) {
  const date = dayDate(index);
  date.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
  return date.toISOString();
}
export const label = (index) =>
  dayDate(index).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
