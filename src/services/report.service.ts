import { format, getISOWeek, getISOWeekYear, startOfDay } from "date-fns";
import { appointments, invoices, labOrders, patients, prescriptions, triageRecords } from "@/data/mock-db";
import type { DashboardSummary, LabOrder, Patient, Prescription, TriageRecord, Invoice } from "@/types";

export type ReportPeriodicity = "Daily" | "Weekly" | "Monthly";
export type ReportType = "Financial / Revenue" | "Patient Demographics" | "OPD Turnout" | "Lab / Pharmacy";

export type GenerateReportInput = {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  periodicity: ReportPeriodicity;
  reportType: ReportType;
  department?: string;
  doctor?: string;
};

export type ReportMetricPoint = {
  label: string;
  value: number;
};

export type GeneratedReport = {
  id: string;
  reportName: string;
  type: string;
  dateRange: string;
  generatedBy: string;
  metricPoints: ReportMetricPoint[];
  totals: Record<string, string | number>;
};

function toUtcDate(dateStr: string) {
  // Avoid timezone issues by treating date-only as UTC midnight.
  return new Date(`${dateStr}T00:00:00.000Z`);
}

function withinRange(dateStr: string | undefined, start: Date, end: Date) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  return d.getTime() >= start.getTime() && d.getTime() <= end.getTime();
}

function bucketLabel(periodicity: ReportPeriodicity, d: Date) {
  if (periodicity === "Daily") return format(d, "MMM d");
  if (periodicity === "Weekly") {
    const week = getISOWeek(d);
    const year = getISOWeekYear(d);
    return `W${week} ${year}`;
  }
  return format(d, "MMM yyyy");
}

function bucketKey(periodicity: ReportPeriodicity, d: Date) {
  if (periodicity === "Daily") return format(d, "yyyy-MM-dd");
  if (periodicity === "Weekly") return `${getISOWeekYear(d)}-W${getISOWeek(d)}`;
  return format(d, "yyyy-MM");
}

function iterateBuckets(periodicity: ReportPeriodicity, start: Date, end: Date) {
  const buckets: { key: string; label: string; start: Date; end: Date }[] = [];
  const cursor = new Date(start);

  while (cursor.getTime() <= end.getTime()) {
    if (periodicity === "Daily") {
      const s = startOfDay(cursor);
      const e = new Date(s);
      e.setUTCDate(e.getUTCDate() + 1);
      e.setUTCMilliseconds(e.getUTCMilliseconds() - 1);
      buckets.push({ key: bucketKey(periodicity, s), label: bucketLabel(periodicity, s), start: s, end: e });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    } else if (periodicity === "Weekly") {
      // ISO week: bucket by the day cursor belongs to.
      const key = bucketKey(periodicity, cursor);
      const label = bucketLabel(periodicity, cursor);
      // Approx start/end by stepping from cursor's start-of-day to Monday/Sunday in UTC.
      const day = cursor.getUTCDay(); // 0=Sun..6=Sat
      const isoDay = day === 0 ? 7 : day; // 1=Mon..7=Sun
      const weekStart = new Date(cursor);
      weekStart.setUTCDate(cursor.getUTCDate() - (isoDay - 1));
      weekStart.setUTCHours(0, 0, 0, 0);
      const weekEnd = new Date(weekStart);
      weekEnd.setUTCDate(weekEnd.getUTCDate() + 7);
      weekEnd.setUTCMilliseconds(weekEnd.getUTCMilliseconds() - 1);
      buckets.push({ key, label, start: weekStart, end: weekEnd });
      // Move cursor to next week
      cursor.setUTCDate(cursor.getUTCDate() + 7);
    } else {
      // Monthly
      const key = bucketKey(periodicity, cursor);
      const label = bucketLabel(periodicity, cursor);
      const monthStart = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), 1));
      const monthEnd = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0, 23, 59, 59, 999));
      buckets.push({ key, label, start: monthStart, end: monthEnd });
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
  }

  // De-dupe buckets that may be created multiple times due to cursor stepping.
  const seen = new Set<string>();
  return buckets.filter((b) => {
    if (seen.has(b.key)) return false;
    seen.add(b.key);
    return true;
  });
}

function sumBy(buckets: ReturnType<typeof iterateBuckets>, fn: (bucket: (typeof buckets)[number]) => number) {
  return buckets.map((b) => ({ label: b.label, value: fn(b) }));
}

function departmentFilter(patient: Patient, department?: string) {
  if (!department || department === "All Departments") return true;
  return patient.department === department;
}

export const reportService = {
  async generate(input: GenerateReportInput & { generatedBy: string }): Promise<GeneratedReport> {
    const start = toUtcDate(input.startDate);
    const end = toUtcDate(input.endDate);
    end.setUTCDate(end.getUTCDate() + 1);
    end.setUTCMilliseconds(end.getUTCMilliseconds() - 1);

    const buckets = iterateBuckets(input.periodicity, start, end);

    const triages = triageRecords.filter((t) => withinRange(t.completedAt, start, end));
    const consultations = triageRecords.length; // placeholder (we use consultations by consultationDate below)
    const consults = patients; // placeholder

    const metricPoints = sumBy(buckets, (bucket) => {
      if (input.reportType === "Financial / Revenue") {
        const invs = invoices.filter((inv) => {
          const d = new Date(`${inv.date}T00:00:00.000Z`);
          return d.getTime() >= bucket.start.getTime() && d.getTime() <= bucket.end.getTime();
        });
        return invs.reduce((s, inv) => s + (inv.status === "Paid" ? inv.amount : 0), 0);
      }

      if (input.reportType === "Patient Demographics") {
        const relevant = triages.filter((t) => withinRange(t.completedAt, bucket.start, bucket.end));
        if (!input.department) return relevant.length;
        const byDept = relevant.filter((t) => {
          const p = patients.find((p2) => p2.id === t.patientId);
          return p ? departmentFilter(p, input.department) : false;
        });
        return byDept.length;
      }

      if (input.reportType === "OPD Turnout") {
        const consultsInBucket = triageRecords.filter((t) => withinRange(t.completedAt, bucket.start, bucket.end));
        // As OPD records don't currently carry a concrete date on the domain model,
        // we proxy OPD turnout with triage completion in this mock implementation.
        return consultsInBucket.length;
      }

      // Lab / Pharmacy
      const medsInBucket = prescriptions.filter((rx) => withinRange(rx.prescribedAt, bucket.start, bucket.end));
      return medsInBucket.length;
    });

    const totals: Record<string, string | number> = {};
    if (input.reportType === "Financial / Revenue") {
      const totalPaid = invoices
        .filter((inv) => inv.status === "Paid")
        .reduce((s, inv) => {
          const d = new Date(`${inv.date}T00:00:00.000Z`);
          if (d.getTime() < start.getTime() || d.getTime() > end.getTime()) return s;
          return s + inv.amount;
        }, 0);
      totals["Total Paid"] = totalPaid;
    } else if (input.reportType === "Patient Demographics") {
      totals["Triages Completed"] = triages.length;
    } else if (input.reportType === "OPD Turnout") {
      totals["OPD Turnout (proxy)"] = triages.length;
    } else {
      const medsTotal = prescriptions.filter((rx) => withinRange(rx.prescribedAt, start, end)).length;
      totals["Medication events"] = medsTotal;
    }

    const dateRange = `${input.startDate} - ${input.endDate}`;

    return {
      id: `rep-${Date.now()}`,
      reportName: `${input.periodicity} ${input.reportType}`,
      type: input.reportType,
      dateRange,
      generatedBy: input.generatedBy,
      metricPoints,
      totals,
    };
  },
};

