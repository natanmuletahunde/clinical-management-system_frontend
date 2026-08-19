"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { PageHeader, StatCard } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { Field, Select } from "@/components/ui/field";
import { useAuth } from "@/hooks/use-auth";
import { reportService, type ReportPeriodicity, type ReportType, type GeneratedReport } from "@/services/report.service";

const INITIAL_RECENT_REPORTS: Omit<GeneratedReport, "metricPoints">[] = [
  {
    id: "rep-seed-1",
    reportName: "Monthly Revenue Summary",
    type: "Financial / Revenue",
    dateRange: "Oct 1 - Oct 31, 2023",
    generatedBy: "Admin User",
    totals: { TotalPaid: "$52,420.00" },
  },
  {
    id: "rep-seed-2",
    reportName: "Q3 Patient Demographics",
    type: "Patient Demographics",
    dateRange: "Jul 1 - Sep 30, 2023",
    generatedBy: "Dr. Smith",
    totals: { TriagesCompleted: 312 },
  },
  {
    id: "rep-seed-3",
    reportName: "Cardiology OPD Turnout",
    type: "OPD Turnout",
    dateRange: "Oct 24, 2023",
    generatedBy: "Nurse Joy",
    totals: { OPDTurnoutProxy: 48 },
  },
  {
    id: "rep-seed-4",
    reportName: "Weekly Lab Inventory",
    type: "Lab / Pharmacy",
    dateRange: "Oct 17 - Oct 23, 2023",
    generatedBy: "Lab Tech A",
    totals: { MedicationEvents: 122 },
  },
];

export default function ReportsPage() {
  const { user } = useAuth();

  const [category, setCategory] = useState("Financial");
  const [periodicity, setPeriodicity] = useState<ReportPeriodicity>("Monthly");
  const [reportType, setReportType] = useState<ReportType>("Financial / Revenue");
  const [startDate, setStartDate] = useState("2023-10-01");
  const [endDate, setEndDate] = useState("2023-10-31");
  const [department, setDepartment] = useState("All Departments");
  const [doctor, setDoctor] = useState("Select Doctor...");

  const [recentReports, setRecentReports] = useState<GeneratedReport[]>(() =>
    INITIAL_RECENT_REPORTS.map((r) => ({
      ...r,
      metricPoints: [],
    })),
  );

  const [preview, setPreview] = useState<GeneratedReport | null>(null);

  const reportTone = useMemo(() => {
    if (reportType === "Financial / Revenue") return "progress";
    return "neutral";
  }, [reportType]);

  return (
    <div>
      <PageHeader title="Reports & Analytics" description="Comprehensive data views for clinic operations and financial health." />
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 space-y-4 md:col-span-4">
          <StatCard label="Today's Revenue" value="$12,450" trend={{ up: true, text: "+8.4% vs yesterday" }} />
          <StatCard label="Patient Volume" value="142" trend={{ up: false, text: "-2.1% vs yesterday" }} />
        </div>
        <div className="col-span-12 grid grid-cols-2 gap-3 md:col-span-8 md:grid-cols-4">
          {[
            ["Patient Reports", "Demographics & History", "group"],
            ["OPD / Consult", "Visit Metrics & Outcomes", "medical_services"],
            ["Lab / Pharmacy", "Tests & Prescriptions", "biotech"],
            ["Financial", "Revenue & Billing", "payments"],
          ].map(([title, sub, icon]) => (
            <button key={title} onClick={() => setCategory(title.split(" ")[0])} className={`rounded-lg border p-4 text-left ${category === title.split(" ")[0] || (title === "Financial" && category === "Financial") ? "border-secondary text-secondary" : "border-outline-variant"}`}>
              <Icon name={icon} />
              <p className="mt-2 font-medium">{title}</p>
              <p className="font-body-sm text-on-surface-variant">{sub}</p>
            </button>
          ))}
        </div>
        <div className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest p-4 md:col-span-4">
          <h3 className="mb-4 flex items-center gap-2 font-headline-md text-headline-md text-primary"><Icon name="filter_list" /> Generate Report</h3>
          <div className="space-y-3">
            <Field label="Report Type">
              <Select value={reportType} onChange={(e) => setReportType(e.target.value as ReportType)}>
                <option>Financial / Revenue</option>
                <option>Patient Demographics</option>
                <option>OPD Turnout</option>
                <option>Lab / Pharmacy</option>
              </Select>
            </Field>
            <Field label="Periodicity">
              <Select value={periodicity} onChange={(e) => setPeriodicity(e.target.value as ReportPeriodicity)}>
                <option>Daily</option>
                <option>Weekly</option>
                <option>Monthly</option>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Start Date">
                <input type="date" className="h-10 w-full rounded border px-3" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </Field>
              <Field label="End Date">
                <input type="date" className="h-10 w-full rounded border px-3" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </Field>
            </div>
            <Field label="Department">
              <Select value={department} onChange={(e) => setDepartment(e.target.value)}>
                <option>All Departments</option>
                <option>Cardiology</option>
                <option>Orthopedics</option>
                <option>General Practice</option>
                <option>Neurology</option>
                <option>Pediatrics</option>
                <option>Laboratory</option>
                <option>Pharmacy</option>
                <option>Triage</option>
              </Select>
            </Field>
            <Field label="Doctor (Optional)">
              <Select value={doctor} onChange={(e) => setDoctor(e.target.value)}>
                <option>Select Doctor...</option>
                <option>Dr. Smith</option>
                <option>Dr. Jones</option>
                <option>Dr. Lee</option>
              </Select>
            </Field>
            <div className="flex gap-2">
              <Button
                onClick={async () => {
                  try {
                    const generated = await reportService.generate({
                      startDate,
                      endDate,
                      periodicity,
                      reportType,
                      department,
                      doctor,
                      generatedBy: user?.displayName ?? "Admin User",
                    });
                    setPreview(generated);
                    setRecentReports((prev) => [generated, ...prev].slice(0, 12));
                    toast.success("Report generated");
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Unable to generate report");
                  }
                }}
              >
                <Icon name="play_arrow" /> Generate
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setPreview(null);
                  setStartDate("2023-10-01");
                  setEndDate("2023-10-31");
                  setDepartment("All Departments");
                  setDoctor("Select Doctor...");
                  setReportType("Financial / Revenue");
                  setPeriodicity("Monthly");
                }}
              >
                Clear
              </Button>
            </div>
          </div>

          {preview ? (
            <div className="mt-5 rounded-lg border border-outline-variant bg-surface-container-lowest p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-headline-md text-headline-md text-on-surface">{preview.reportName}</p>
                  <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">{preview.dateRange}</p>
                </div>
                <StatusBadge tone={reportTone}>{preview.type}</StatusBadge>
              </div>

              <div className="mt-4 rounded border border-outline-variant bg-surface-container-low p-3">
                <p className="font-label-md text-label-md text-on-surface-variant">Bucketed trend ({preview.metricPoints.length ? periodicity : "N/A"})</p>
                {preview.metricPoints.length ? (
                  <div className="mt-3 flex h-24 items-end gap-2">
                    {preview.metricPoints.map((p) => (
                      <div key={p.label} className="flex flex-1 flex-col items-center">
                        <div className="w-full rounded bg-secondary-fixed/60" style={{ height: `${Math.max(6, Math.round((p.value / Math.max(...preview.metricPoints.map((x) => x.value), 1)) * 100))}%` }} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 font-body-sm text-body-sm text-on-surface-variant">No bucketed data available for the selected range.</p>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {Object.entries(preview.totals).map(([k, v]) => (
                  <span key={k} className="rounded-full border border-outline-variant bg-surface-container-lowest px-3 py-1 font-body-sm text-body-sm text-on-surface-variant">
                    {k}: {String(v)}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <div className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest p-4 md:col-span-8">
          <h3 className="mb-4 flex items-center gap-2 font-headline-md text-headline-md"><Icon name="history" /> Recently Generated Reports</h3>
          <table className="w-full text-left">
            <thead className="border-b"><tr>{["Report Name","Type","Date Range","Generated By","Actions"].map((h) => <th key={h} className="p-3 font-label-md">{h}</th>)}</tr></thead>
            <tbody>
              {recentReports.map((r) => (
                <tr key={r.id} className="border-b">
                  <td className="p-3 font-medium">{r.reportName}</td>
                  <td className="p-3"><StatusBadge tone={r.type === "Financial / Revenue" ? "progress" : "neutral"}>{r.type}</StatusBadge></td>
                  <td className="p-3">{r.dateRange}</td>
                  <td className="p-3">{r.generatedBy}</td>
                  <td className="p-3 space-x-2">
                    <button
                      className="text-secondary"
                      onClick={() => setPreview(r)}
                      type="button"
                    >
                      View
                    </button>
                    <Icon name="download" className="align-middle text-on-surface-variant" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-center"><button className="text-secondary">View All History</button></p>
        </div>
      </div>
    </div>
  );
}
