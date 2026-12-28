/**
 * DukaanOS Date & Timezone utilities for Analytics & Reporting.
 * Default timezone: Asia/Kolkata (UTC +05:30)
 */

export interface DateRangeResult {
  period: string;
  label: string;
  startDate: Date;
  endDate: Date;
  compStartDate: Date;
  compEndDate: Date;
  comparisonLabel: string;
  daysInPeriod: number;
}

// Default IST offset in minutes (+5.5 hours = +330 min)
const DEFAULT_TZ_OFFSET_MIN = 330;

/**
 * Returns a Date object whose UTC fields represent the current wall-clock time in the target timezone.
 * Note: Date.now() is already UTC epoch ms; do NOT add getTimezoneOffset() here.
 */
function getNowInTz(offsetMin = DEFAULT_TZ_OFFSET_MIN): Date {
  return new Date(Date.now() + offsetMin * 60000);
}

/**
 * Convert local year, month, date into UTC Date corresponding to that local midnight
 */
function toUtcBoundary(
  year: number,
  month: number,
  date: number,
  hours: number,
  minutes: number,
  seconds: number,
  ms: number,
  offsetMin = DEFAULT_TZ_OFFSET_MIN
): Date {
  // First create a UTC timestamp for given local components
  const utcMs = Date.UTC(year, month, date, hours, minutes, seconds, ms);
  // Subtract the local timezone offset to get actual UTC time
  return new Date(utcMs - offsetMin * 60000);
}

export function parseReportDateRange(
  period = 'today',
  customStart?: string,
  customEnd?: string,
  offsetMin = DEFAULT_TZ_OFFSET_MIN
): DateRangeResult {
  const localNow = getNowInTz(offsetMin);
  const curY = localNow.getUTCFullYear();
  const curM = localNow.getUTCMonth();
  const curD = localNow.getUTCDate();

  let startDate: Date;
  let endDate: Date;
  let compStartDate: Date;
  let compEndDate: Date;
  let label = 'Today';
  let comparisonLabel = 'Yesterday';

  const normalized = (period || 'today').toLowerCase();

  switch (normalized) {
    case 'yesterday': {
      label = 'Yesterday';
      comparisonLabel = 'Day Before Yesterday';
      startDate = toUtcBoundary(curY, curM, curD - 1, 0, 0, 0, 0, offsetMin);
      endDate = toUtcBoundary(curY, curM, curD - 1, 23, 59, 59, 999, offsetMin);
      compStartDate = toUtcBoundary(curY, curM, curD - 2, 0, 0, 0, 0, offsetMin);
      compEndDate = toUtcBoundary(curY, curM, curD - 2, 23, 59, 59, 999, offsetMin);
      break;
    }
    case 'last7days': {
      label = 'Last 7 Days';
      comparisonLabel = 'Previous 7 Days';
      startDate = toUtcBoundary(curY, curM, curD - 6, 0, 0, 0, 0, offsetMin);
      endDate = toUtcBoundary(curY, curM, curD, 23, 59, 59, 999, offsetMin);
      compStartDate = toUtcBoundary(curY, curM, curD - 13, 0, 0, 0, 0, offsetMin);
      compEndDate = toUtcBoundary(curY, curM, curD - 7, 23, 59, 59, 999, offsetMin);
      break;
    }
    case 'last30days': {
      label = 'Last 30 Days';
      comparisonLabel = 'Previous 30 Days';
      startDate = toUtcBoundary(curY, curM, curD - 29, 0, 0, 0, 0, offsetMin);
      endDate = toUtcBoundary(curY, curM, curD, 23, 59, 59, 999, offsetMin);
      compStartDate = toUtcBoundary(curY, curM, curD - 59, 0, 0, 0, 0, offsetMin);
      compEndDate = toUtcBoundary(curY, curM, curD - 30, 23, 59, 59, 999, offsetMin);
      break;
    }
    case 'thismonth': {
      label = 'This Month';
      comparisonLabel = 'Last Month';
      startDate = toUtcBoundary(curY, curM, 1, 0, 0, 0, 0, offsetMin);
      endDate = toUtcBoundary(curY, curM, curD, 23, 59, 59, 999, offsetMin);
      compStartDate = toUtcBoundary(curY, curM - 1, 1, 0, 0, 0, 0, offsetMin);
      // Last month comparison for same days or end of last month
      const daysInPrevMonth = new Date(Date.UTC(curY, curM, 0)).getUTCDate();
      const compEndDay = Math.min(curD, daysInPrevMonth);
      compEndDate = toUtcBoundary(curY, curM - 1, compEndDay, 23, 59, 59, 999, offsetMin);
      break;
    }
    case 'lastmonth': {
      label = 'Last Month';
      comparisonLabel = 'Month Before Last';
      startDate = toUtcBoundary(curY, curM - 1, 1, 0, 0, 0, 0, offsetMin);
      const daysInPrevMonth = new Date(Date.UTC(curY, curM, 0)).getUTCDate();
      endDate = toUtcBoundary(curY, curM - 1, daysInPrevMonth, 23, 59, 59, 999, offsetMin);

      compStartDate = toUtcBoundary(curY, curM - 2, 1, 0, 0, 0, 0, offsetMin);
      const daysInPrevPrev = new Date(Date.UTC(curY, curM - 1, 0)).getUTCDate();
      compEndDate = toUtcBoundary(curY, curM - 2, daysInPrevPrev, 23, 59, 59, 999, offsetMin);
      break;
    }
    case 'thisyear':
    case 'yearly': {
      label = 'This Year';
      comparisonLabel = 'Last Year';
      startDate = toUtcBoundary(curY, 0, 1, 0, 0, 0, 0, offsetMin);
      endDate = toUtcBoundary(curY, curM, curD, 23, 59, 59, 999, offsetMin);
      compStartDate = toUtcBoundary(curY - 1, 0, 1, 0, 0, 0, 0, offsetMin);
      compEndDate = toUtcBoundary(curY - 1, curM, curD, 23, 59, 59, 999, offsetMin);
      break;
    }
    case 'custom': {
      if (customStart && customEnd) {
        const s = new Date(customStart);
        const e = new Date(customEnd);
        if (!isNaN(s.getTime()) && !isNaN(e.getTime())) {
          startDate = new Date(s.getFullYear(), s.getMonth(), s.getDate(), 0, 0, 0, 0);
          endDate = new Date(e.getFullYear(), e.getMonth(), e.getDate(), 23, 59, 59, 999);
          const diffMs = endDate.getTime() - startDate.getTime();
          compEndDate = new Date(startDate.getTime() - 1);
          compStartDate = new Date(compEndDate.getTime() - diffMs);
          label = `Custom (${startDate.toISOString().slice(0, 10)} to ${endDate.toISOString().slice(0, 10)})`;
          comparisonLabel = 'Prior Period';
          break;
        }
      }
      // Fallback to today if custom range was invalid
      label = 'Today';
      comparisonLabel = 'Yesterday';
      startDate = toUtcBoundary(curY, curM, curD, 0, 0, 0, 0, offsetMin);
      endDate = toUtcBoundary(curY, curM, curD, 23, 59, 59, 999, offsetMin);
      compStartDate = toUtcBoundary(curY, curM, curD - 1, 0, 0, 0, 0, offsetMin);
      compEndDate = toUtcBoundary(curY, curM, curD - 1, 23, 59, 59, 999, offsetMin);
      break;
    }
    case 'today':
    default: {
      label = 'Today';
      comparisonLabel = 'Yesterday';
      startDate = toUtcBoundary(curY, curM, curD, 0, 0, 0, 0, offsetMin);
      endDate = toUtcBoundary(curY, curM, curD, 23, 59, 59, 999, offsetMin);
      compStartDate = toUtcBoundary(curY, curM, curD - 1, 0, 0, 0, 0, offsetMin);
      compEndDate = toUtcBoundary(curY, curM, curD - 1, 23, 59, 59, 999, offsetMin);
      break;
    }
  }

  const daysInPeriod = Math.max(
    1,
    Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
  );

  return {
    period: normalized,
    label,
    startDate,
    endDate,
    compStartDate,
    compEndDate,
    comparisonLabel,
    daysInPeriod,
  };
}

/**
 * Format a Date to YYYY-MM-DD in IST
 */
export function formatLocalIsoDate(date: Date, offsetMin = DEFAULT_TZ_OFFSET_MIN): string {
  const local = new Date(date.getTime() + offsetMin * 60000);
  return local.toISOString().slice(0, 10);
}
