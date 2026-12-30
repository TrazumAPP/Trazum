import { recordCounting } from '@trazum/core';
import type { RecordCounting, UsageProfileReport } from '@trazum/core';

import type { CliMessages } from './i18n/types.js';

/**
 * The messages a rendered report counts with, naming what it counts.
 *
 * Every renderer prints the report's `calls`, which count records. A record
 * that sums several requests is a row (#961), so a report made of them is
 * printed with the same sentences and tables, and the noun changed here once
 * rather than in each door. A report of single calls gets the catalogue back
 * untouched, so what it prints cannot move.
 */
export function wordedFor(report: Pick<UsageProfileReport, 'total' | 'unpriced' | 'summedRecords'>, t: CliMessages): CliMessages {
  const counting = recordCounting(report);
  if (counting === 'calls') return t;
  const column = (): string => countColumn(counting, t);
  return {
    ...t,
    profile: {
      ...t.profile,
      calls: (count) => t.profile.calls(count, counting),
      unpriced: (models, count) => t.profile.unpriced(models, count, counting),
      dayTableCalls: column,
    },
    html: { ...t.html, colCalls: column },
    bill: {
      ...t.bill,
      monthsUndated: (count, usd) => t.bill.monthsUndated(count, usd, counting),
      periodsUndated: (count, usd, unit) => t.bill.periodsUndated(count, usd, unit, counting),
    },
  };
}

/** The heading of a column of counts. */
export const countColumn = (counting: RecordCounting, t: CliMessages): string =>
  counting === 'calls' ? t.bill.colCalls() : counting === 'rows' ? t.bill.colRows() : t.bill.colRecords();

/** What a report's summed rows are, or `null` when every record in it is one call. */
export function summedRowsCaveat(report: UsageProfileReport, t: CliMessages): string | null {
  const rows = report.summedRecords ?? 0;
  return rows === 0 ? null : t.bill.summedRows(rows, report.total.calls + report.unpriced.calls);
}
