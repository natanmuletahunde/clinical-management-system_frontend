"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { PageHeader, StatCard, ErrorState, LoadingState } from "@/components/shared/page-header";
import { StatusBadge, appointmentTone } from "@/components/ui/status-badge";
import { appointments } from "@/data/mock-db";
import { dashboardService } from "@/services/auth.service";
import { queueService } from "@/services/queue.service";
import type { DashboardSummary, QueueTicket } from "@/types";
import { formatCurrency } from "@/lib/utils";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [activity, setActivity] = useState<{ icon: string; tone: string; text: string; meta: string }[]>([]);
  const [liveQueue, setLiveQueue] = useState<QueueTicket[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      setLoading(true);
      setError("");
      const [summary, feed] = await Promise.all([dashboardService.getSummary(), dashboardService.getActivity()]);
      setData(summary);
      setActivity(feed);
      try {
        const queue = await queueService.list();
        setLiveQueue(queue.tickets.slice(0, 4));
      } catch {
        setLiveQueue([]);
      }
    } catch {
      setError("Unable to load dashboard. Try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading) return <LoadingState rows={8} />;
  if (error || !data) return <ErrorState message={error || "Unable to load dashboard. Try again."} onRetry={load} />;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Clinic Dashboard" description="Overview of today's clinic operations" />
        <div className="mb-4 flex items-center gap-3">
          <div className="flex items-center rounded border border-outline-variant bg-surface-container-lowest px-3 py-1.5 shadow-sm">
            <Icon name="calendar_today" className="mr-2 text-[18px] text-on-surface-variant" />
            <span className="font-tabular-nums text-tabular-nums text-on-surface">Nov 14, 2023</span>
          </div>
          <select className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body-sm text-body-sm shadow-sm">
            <option>All Departments</option>
            <option>Cardiology</option>
            <option>Orthopedics</option>
            <option>General Practice</option>
          </select>
          <button className="rounded border border-outline-variant bg-surface-container-lowest p-2 text-on-surface-variant" onClick={load} aria-label="Refresh">
            <Icon name="refresh" className="text-[20px]" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Today's Visits" value={data.todayVisits} icon="groups" trend={{ up: true, text: ` ${data.visitsTrend}%` }} />
        <StatCard label="Patients Waiting" value={data.patientsWaiting} icon="hourglass_bottom" accent="error" hint={<span className="font-body-sm text-body-sm text-error">High Volume</span>} />
        <StatCard label="Appointments" value={data.appointments} icon="event_available" hint={<span className="font-body-sm text-body-sm text-on-surface-variant">{data.appointmentsCompleted} completed</span>} />
        <StatCard label="Today's Revenue" value={formatCurrency(data.revenue)} icon="payments" trend={{ up: true, text: ` ${data.revenueTrend}%` }} />
        <StatCard
          label="Lab Tests"
          value={
            <>
              {data.labPending}
              <span className="text-body-lg text-on-surface-variant">/{data.labTotal}</span>
            </>
          }
          icon="biotech"
          hint={<span className="font-body-sm text-body-sm text-secondary">Pending</span>}
        />
        <StatCard label="Pharmacy" value={data.pharmacyDispensed} icon="medication" hint={<span className="font-body-sm text-body-sm text-on-surface-variant">Dispensed</span>} />
      </div>

      <div className="flex items-center gap-6 overflow-x-auto rounded border border-outline-variant bg-surface-container-lowest p-3 shadow-sm">
        <div className="flex shrink-0 items-center gap-2">
          <Icon name="warning" className="text-error" />
          <span className="font-label-md text-label-md text-on-surface">Attention Required:</span>
        </div>
        <div className="h-6 w-px shrink-0 bg-outline-variant" />
        <div className="flex shrink-0 gap-4">
          {data.alerts.map((alert) => (
            <span
              key={alert.label}
              className={
                alert.tone === "critical"
                  ? "flex items-center gap-2 rounded bg-error-container px-3 py-1 font-body-sm text-body-sm text-on-error-container"
                  : "flex items-center gap-2 rounded border border-outline-variant bg-surface-variant px-3 py-1 font-body-sm text-body-sm text-on-surface"
              }
            >
              <span className={`h-2 w-2 rounded-full ${alert.tone === "critical" ? "bg-error" : "bg-outline"}`} />
              {alert.label}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 flex flex-col gap-4 xl:col-span-8">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
              <h3 className="mb-2 font-headline-md text-headline-md text-on-surface">Patient Flow</h3>
              <div className="flex h-32 items-end justify-between gap-2 border-b border-outline-variant pb-2">
                {data.patientFlow.map((bar) => (
                  <div key={bar.stage} className="flex h-full flex-1 flex-col items-center justify-end">
                    <div className={`w-full max-w-[40px] rounded-t ${bar.color}`} style={{ height: `${bar.value}%` }} />
                    <span className="mt-2 font-label-md text-label-md text-on-surface-variant">{bar.stage}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2 rounded border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
              <h3 className="font-headline-md text-headline-md text-on-surface">Department Activity</h3>
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="font-label-md text-label-md text-on-surface-variant">Lab Load</span>
                  <span className="font-tabular-nums text-tabular-nums">
                    {data.labLoad.pending} / {data.labLoad.total}
                  </span>
                </div>
                <div className="flex h-2 overflow-hidden rounded bg-surface-variant">
                  <div className="h-full bg-secondary" style={{ width: "25%" }} />
                  <div className="h-full bg-secondary-container" style={{ width: "45%" }} />
                </div>
                <div className="mt-2 flex gap-4">
                  <span className="flex items-center gap-1 font-body-sm text-body-sm text-on-surface-variant">
                    <span className="h-2 w-2 rounded-full bg-secondary" /> Pending
                  </span>
                  <span className="flex items-center gap-1 font-body-sm text-body-sm text-on-surface-variant">
                    <span className="h-2 w-2 rounded-full bg-secondary-container" /> Processing
                  </span>
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="font-label-md text-label-md text-on-surface-variant">Pharmacy Load</span>
                  <span className="font-tabular-nums text-tabular-nums">
                    {data.pharmacyLoad.dispensed} / {data.pharmacyLoad.total}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded bg-surface-variant">
                  <div className="h-full bg-tertiary-fixed-dim" style={{ width: "75%" }} />
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded border border-outline-variant bg-surface-container-lowest shadow-sm">
            <div className="flex items-center justify-between border-b border-outline-variant px-4 py-2">
              <h3 className="font-headline-md text-headline-md text-on-surface">Live Queue</h3>
              <Link href="/queue" className="px-2 font-label-md text-label-md text-secondary hover:underline">
                View All
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-outline-variant">
                  <tr>
                    {["#", "Card No", "Patient Name", "Service", "Wait Time", "Status", "Action"].map((h) => (
                      <th key={h} className="p-3 text-right font-label-md text-label-md text-on-surface-variant first:text-left [&:nth-child(-n+6)]:text-left">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {liveQueue.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center font-body-sm text-body-sm text-on-surface-variant">No patients in queue.</td>
                    </tr>
                  ) : liveQueue.map((row, idx) => (
                    <tr key={row.id} className="border-b border-outline-variant/50 hover:bg-surface-container-low">
                      <td className="p-3 font-tabular-nums text-on-surface-variant">{idx + 1}</td>
                      <td className="p-3 font-tabular-nums text-on-surface-variant">{row.patientId.toUpperCase()}</td>
                      <td className="p-3 font-medium text-on-surface">
                        <span className="inline-flex items-center gap-2">
                          {row.patientName}
                          {row.priority === "Emergency" ? <span className="h-2 w-2 rounded-full bg-error" /> : null}
                        </span>
                      </td>
                      <td className="p-3 text-on-surface-variant">{row.service}</td>
                      <td className={`p-3 font-tabular-nums ${row.waitMinutes > 30 ? "font-medium text-error" : "text-on-surface-variant"}`}>{row.waitMinutes} min</td>
                      <td className="p-3">
                        <StatusBadge tone={appointmentTone(row.status)}>{row.status}</StatusBadge>
                      </td>
                      <td className="p-3 text-right text-on-surface-variant">
                        <Icon name="more_vert" className="text-[20px]" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-span-12 flex flex-col gap-4 xl:col-span-4">
          <div className="rounded border border-outline-variant bg-surface-container-lowest shadow-sm">
            <div className="flex items-center justify-between border-b border-outline-variant px-4 py-2">
              <h3 className="font-headline-md text-headline-md text-on-surface">Today&apos;s Appointments</h3>
              <Link href="/appointments" className="font-label-md text-label-md text-secondary hover:underline">
                View All
              </Link>
            </div>
            <div className="flex flex-col gap-2 p-3">
              {appointments.slice(0, 3).map((appt) => (
                <div key={appt.id} className={`cursor-pointer rounded border border-outline-variant border-l-4 p-3 hover:bg-surface-container-low ${appt.status === "Checked-in" ? "border-l-secondary" : "border-l-outline-variant"} ${appt.status === "Completed" ? "opacity-60" : ""}`}>
                  <div className="mb-1 flex justify-between">
                    <h4 className={`font-body-md text-body-md font-medium text-on-surface ${appt.status === "Completed" ? "line-through" : ""}`}>{appt.patientName}</h4>
                    <span className="font-tabular-nums text-tabular-nums">{appt.time}</span>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {appt.doctorName} • {appt.department}
                  </p>
                  <div className="mt-2 flex justify-between">
                    <StatusBadge tone={appointmentTone(appt.status)}>{appt.status}</StatusBadge>
                    <span className="text-xs text-on-surface-variant">{appt.type}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded border border-outline-variant bg-surface-container-lowest shadow-sm">
            <div className="border-b border-outline-variant px-4 py-2">
              <h3 className="font-headline-md text-headline-md text-on-surface">Recent Activity</h3>
            </div>
            <div className="flex flex-col gap-3 p-3">
              {activity.map((item) => (
                <div key={item.text} className="flex gap-3">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      item.tone === "blue" ? "bg-secondary/10 text-secondary" : item.tone === "green" ? "bg-tertiary-fixed/30 text-on-tertiary-container" : item.tone === "red" ? "bg-error/10 text-error" : "bg-surface-container-highest text-on-surface-variant"
                    }`}
                  >
                    <Icon name={item.icon} className="text-[16px]" />
                  </div>
                  <div>
                    <p className="font-body-sm text-body-sm text-on-surface">{item.text}</p>
                    <p className="mt-0.5 font-label-md text-label-md text-on-surface-variant">{item.meta}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
