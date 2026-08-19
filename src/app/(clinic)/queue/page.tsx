"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState, PageHeader, StatCard } from "@/components/shared/page-header";
import { StatusBadge, appointmentTone } from "@/components/ui/status-badge";
import { queueApiErrorMessage, queueService, type QueueSummary } from "@/services/queue.service";
import type { QueueTicket } from "@/types";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";

const deptIcon: Record<string, string> = { Cardiology: "medical_services", Laboratory: "biotech", Triage: "health_and_safety", Pharmacy: "medication", Orthopedics: "orthopedics" };

const emptySummary: QueueSummary = {
  totalWaiting: 0,
  averageWaitMinutes: 0,
  longestWaitMinutes: 0,
  longestWaitToken: "",
  waitingChangePercent: 0,
  averageWaitDeltaMinutes: 0,
};

export default function QueuePage() {
  const [items, setItems] = useState<QueueTicket[]>([]);
  const [summary, setSummary] = useState<QueueSummary>(emptySummary);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actingId, setActingId] = useState<string | null>(null);
  const router = useRouter();
  const { can } = useAuth();
  const canManage = can("queue.manage");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const result = await queueService.list();
      setItems(result.tickets);
      setSummary(result.summary);
    } catch {
      setError("Unable to load queue. Try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function runAction(id: string, action: () => Promise<unknown>, success: string) {
    try {
      setActingId(id);
      await action();
      toast.success(success);
      await load();
    } catch (err) {
      toast.error(queueApiErrorMessage(err, "Unable to update queue ticket."));
    } finally {
      setActingId(null);
    }
  }

  async function openTriage(row: QueueTicket) {
    try {
      setActingId(row.id);
      if (row.status === "Waiting") await queueService.startTriage(row.id);
      const params = new URLSearchParams();
      params.set("patientId", row.patientId);
      params.set("queueId", row.id);
      if (row.followUpVisitId) params.set("followUpId", row.followUpVisitId);
      if (row.careCourseId) params.set("careCourseId", row.careCourseId);
      router.push(`/triage?${params.toString()}`);
      toast.success("Triage opened");
    } catch (err) {
      toast.error(queueApiErrorMessage(err, "Unable to start triage."));
    } finally {
      setActingId(null);
    }
  }

  const waitingChange = summary.waitingChangePercent;
  const avgWaitDelta = summary.averageWaitDeltaMinutes;

  return (
    <div>
      <PageHeader title="Queue Management" description="Real-time view of unified patient queue" actions={
        <>
          <Button variant="outline"><Icon name="filter_list" className="text-[16px]" /> Filter</Button>
          <Button variant="outline" onClick={load}><Icon name="refresh" className="text-[16px]" /> Refresh</Button>
        </>
      } />
      <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        <StatCard
          label="TOTAL WAITING"
          value={summary.totalWaiting}
          icon="groups"
          trend={{ up: waitingChange > 0, positive: waitingChange <= 0, text: `${Math.abs(waitingChange)}% vs last hr` }}
        />
        <StatCard
          label="AVERAGE WAIT TIME"
          value={<>{summary.averageWaitMinutes}<span className="ml-1 font-headline-md text-headline-md text-on-surface-variant">m</span></>}
          icon="schedule"
          trend={{ up: avgWaitDelta > 0, positive: avgWaitDelta <= 0, text: `${Math.abs(avgWaitDelta)}m vs avg` }}
        />
        <StatCard
          label="LONGEST WAIT"
          value={<>{summary.longestWaitMinutes}<span className="ml-1 font-headline-md text-on-surface-variant">m</span></>}
          icon="warning"
          accent="error"
          hint={summary.longestWaitToken ? <span className="font-label-md text-label-md text-on-surface-variant">Token #{summary.longestWaitToken}</span> : undefined}
        />
      </div>
      <div className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest shadow-card">
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : !items.length ? <EmptyState title="No patients in queue." /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface-container-low">
                    {["Token #", "Patient Name", "Department", "Status", "Wait Time", ...(canManage ? ["Actions"] : [])].map((h) => (
                      <th key={h} className="p-3 font-label-md text-label-md uppercase tracking-wider text-on-surface-variant last:text-right">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id} className="border-b border-outline-variant hover:bg-surface-bright">
                      <td className="p-3 font-semibold">{row.token}</td>
                      <td className="p-3">
                        <div className="font-medium">{row.patientName}</div>
                        <div className="font-body-sm text-body-sm text-on-surface-variant">ID: {row.patientId.toUpperCase()}</div>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2"><Icon name={deptIcon[row.department] ?? "groups"} className="text-[18px] text-secondary" />{row.department}</div>
                      </td>
                      <td className="p-3"><StatusBadge tone={appointmentTone(row.status)}>{row.status}</StatusBadge></td>
                      <td className={`p-3 ${row.waitMinutes > 30 ? "font-medium text-error" : ""}`}>{row.waitMinutes}m</td>
                      {canManage ? (
                        <td className="p-3 text-right">
                          <div className="flex justify-end gap-2">
                            {row.status === "Waiting" ? (
                              <Button variant="black" className="px-3 py-1" disabled={actingId === row.id} onClick={() => void runAction(row.id, () => queueService.call(row.id), "Patient called")}>Call</Button>
                            ) : null}
                            {row.status === "Sample Collection" ? (
                              <Button variant="outline" className="px-3 py-1" disabled={actingId === row.id} onClick={() => void runAction(row.id, () => queueService.complete(row.id), "Completed")}>Complete</Button>
                            ) : null}
                            {row.department === "Triage" && (row.status === "Waiting" || row.status === "In-Triage") ? (
                              <Button variant="black" className="px-3 py-1" disabled={actingId === row.id} onClick={() => void openTriage(row)}>Triage</Button>
                            ) : null}
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-outline-variant bg-surface-container-low px-6 py-4">
              <span className="font-body-sm text-body-sm text-on-surface-variant">Showing {items.length} of {summary.totalWaiting} waiting patients</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
