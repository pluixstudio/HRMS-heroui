import {
  eachDayOfInterval,
  format,
  isSaturday,
  isSunday,
  isWeekend,
  parseISO,
  startOfDay,
} from "date-fns";

export function isBlockedWeekend(date: Date): boolean {
  return isWeekend(date);
}

/** Count working days in [start, end] inclusive, excluding weekends and holiday dates. */
export function countWorkingDays(
  start: Date,
  end: Date,
  holidayDates: Set<string>
): number {
  const s = startOfDay(start);
  const e = startOfDay(end);
  if (e < s) return 0;
  const days = eachDayOfInterval({ start: s, end: e });
  let n = 0;
  for (const d of days) {
    if (isSaturday(d) || isSunday(d)) continue;
    const key = format(d, "yyyy-MM-dd");
    if (holidayDates.has(key)) continue;
    n += 1;
  }
  return n;
}

export function holidaySetFromList(
  holidays: { date: Date | string }[]
): Set<string> {
  const set = new Set<string>();
  for (const h of holidays) {
    const d = typeof h.date === "string" ? parseISO(h.date) : h.date;
    set.add(format(startOfDay(d), "yyyy-MM-dd"));
  }
  return set;
}

/** True if range contains any weekend or public holiday (for blocking selection). */
export function rangeTouchesBlockedDay(
  start: Date,
  end: Date,
  holidayDates: Set<string>
): boolean {
  const s = startOfDay(start);
  const e = startOfDay(end);
  if (e < s) return true;
  for (const d of eachDayOfInterval({ start: s, end: e })) {
    if (isSaturday(d) || isSunday(d)) return true;
    if (holidayDates.has(format(d, "yyyy-MM-dd"))) return true;
  }
  return false;
}

export function hoursBetween(clockIn: Date, clockOut: Date): number {
  const ms = clockOut.getTime() - clockIn.getTime();
  if (ms <= 0) return 0;
  return Math.round((ms / 3600000) * 100) / 100;
}

export { startOfDay };
