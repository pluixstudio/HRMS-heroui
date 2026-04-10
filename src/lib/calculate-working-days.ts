/**
 * Working-day math for leave (module-leave.md).
 * Weekends and public holidays (by yyyy-MM-dd key) are excluded.
 */
export {
  countWorkingDays as calculateWorkingDays,
  countWorkingDays,
  holidaySetFromList,
  rangeTouchesBlockedDay,
  isBlockedWeekend,
  startOfDay,
} from "@/lib/leave-working-days";
