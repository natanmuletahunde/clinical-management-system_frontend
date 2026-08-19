"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState, StatCard } from "@/components/shared/page-header";
import { StatusBadge, appointmentTone } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { labApiErrorMessage, laboratoryService, type LabStats } from "@/services/laboratory.service";
import type { LabOrder } from "@/types";

const emptyStats: LabStats = {
  pendingOrders: 0,
  pendingTrendPercent: 0,
  pendingTrendUp: false,
  samplesCollected: 0,
  processing: 0,
  resultsReady: 0,
};

export default function LaboratoryPage() {
  const [orders, setOrders] = useState<LabOrder[]>([]);
  const [stats, setStats] = useState<LabStats>(emptyStats);
  const [active, setActive] = useState<LabOrder | null>(null);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<"draft" | "verify" | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [list, nextStats] = await Promise.all([laboratoryService.list(), laboratoryService.stats()]);
      setOrders(list);
      setStats(nextStats);
      setActive((current) => (current ? list.find((o) => o.id === current.id) : null) ?? list[0] ?? null);
    } catch (err) {
      setError(labApiErrorMessage(err, "Unable to load laboratory orders."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setNotes(active?.technicianNotes ?? "");
  }, [active?.id, active?.technicianNotes]);

  function selectOrder(order: LabOrder) {
    setActive(order);
    setNotes(order.technicianNotes ?? "");
  }

  function applyOrder(updated: LabOrder) {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    setActive(updated);
    setNotes(updated.technicianNotes ?? notes);
  }

  async function saveDraft() {
    if (!active) return;
    try {
      setSaving("draft");
      applyOrder(await laboratoryService.saveDraft(active.id, active.results, notes));
      toast.success("Draft saved");
    } catch (err) {
      toast.error(labApiErrorMessage(err, "Unable to save draft."));
    } finally {
      setSaving(null);
    }
  }

  async function verifyAndRelease() {
    if (!active) return;
    try {
      setSaving("verify");
      applyOrder(await laboratoryService.verify(active.id, active.results, notes));
      const nextStats = await laboratoryService.stats().catch(() => null);
      if (nextStats) setStats(nextStats);
      toast.success("Results verified and released");
    } catch (err) {
      toast.error(labApiErrorMessage(err, "Unable to verify results."));
    } finally {
      setSaving(null);
    }
  }

  if (loading) return <LoadingState rows={8} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          label="Pending Orders"
          value={stats.pendingOrders}
          trend={{ up: stats.pendingTrendUp, text: `${stats.pendingTrendPercent}%` }}
        />
        <StatCard label="Samples Collected" value={stats.samplesCollected} />
        <StatCard label="Processing" value={stats.processing} />
        <StatCard label="Results Ready" value={<span className="text-secondary">{stats.resultsReady}</span>} />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest xl:col-span-8">
          <div className="flex items-center justify-between px-4 py-3">
            <h2 className="font-headline-md text-headline-md">Laboratory Orders</h2>
            <div className="flex gap-2">
              <Button variant="outline">Filter</Button>
              <Button variant="outline">Sort</Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            {orders.length === 0 ? (
              <EmptyState title="No laboratory orders" description="New orders from OPD will appear here after authorization." />
            ) : (
              <table className="w-full text-left">
                <thead className="border-y border-outline-variant bg-surface-container-low">
                  <tr>
                    {["Order ID", "Patient", "Test Type", "Status", "Priority", "Action"].map((h) => (
                      <th key={h} className="p-3 font-label-md text-label-md">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr
                      key={o.id}
                      onClick={() => selectOrder(o)}
                      className={cn(
                        "cursor-pointer border-b hover:bg-surface-container-low",
                        active?.id === o.id && "border-l-4 border-l-secondary bg-secondary-fixed/40",
                      )}
                    >
                      <td className="p-3 font-tabular-nums">{o.orderNo}</td>
                      <td className="p-3">
                        <div className="font-medium">{o.patientName}</div>
                        <div className="text-body-sm text-on-surface-variant">{o.patientMeta}</div>
                      </td>
                      <td className="p-3">{o.tests.join(", ")}</td>
                      <td className="p-3">
                        <StatusBadge tone={appointmentTone(o.status)}>{o.status}</StatusBadge>
                      </td>
                      <td className="p-3">
                        <StatusBadge tone={appointmentTone(o.priority)}>{o.priority}</StatusBadge>
                      </td>
                      <td className="p-3">
                        <Icon name="chevron_right" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
        <aside className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest p-4 xl:col-span-4">
          {!active ? (
            <EmptyState title="Select an order" description="Choose a laboratory order to enter or review results." />
          ) : (
            <>
              <div className="mb-3 flex items-start justify-between">
                <StatusBadge tone={appointmentTone(active.priority)}>{active.priority}</StatusBadge>
                <button aria-label="Close" onClick={() => setActive(null)}>
                  <Icon name="close" />
                </button>
              </div>
              <h2 className="font-headline-md text-headline-md">{active.patientName}</h2>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {active.orderNo} • {active.tests[0]}
              </p>
              <p className="mt-1 font-body-sm text-body-sm">
                Ordered By: {active.orderedBy} • Collected: {active.collectedAt ?? "—"}
              </p>
              <div className="mt-4 flex items-center justify-between">
                <h3 className="font-medium">Result Entry</h3>
                <span className="font-label-md text-label-md text-secondary">Auto-analyzer connected</span>
              </div>
              <div className="mt-3 space-y-3">
                {(active.results ?? []).map((r) => (
                  <div
                    key={r.analyte}
                    className={cn(
                      "rounded border p-3",
                      r.flag === "Low" || r.flag === "High" || r.flag === "Critical"
                        ? "border-error bg-error-container/40"
                        : "border-outline-variant",
                    )}
                  >
                    <div className="flex justify-between">
                      <span className="font-label-md text-label-md">{r.analyte}</span>
                      {r.flag === "Low" || r.flag === "High" || r.flag === "Critical" ? (
                        <Icon name="warning" className="text-error" />
                      ) : null}
                    </div>
                    <p className="font-headline-md">
                      {r.value || "—"} <span className="text-body-sm text-on-surface-variant">{r.unit}</span>
                    </p>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">Ref: {r.reference}</p>
                  </div>
                ))}
              </div>
              <label className="mt-4 block font-label-md text-label-md">Technician Notes</label>
              <Textarea
                className="mt-2 h-20"
                placeholder="Enter clinical remarks or flags..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <div className="mt-4 flex gap-2">
                <Button variant="outline" disabled={saving !== null} onClick={() => void saveDraft()}>
                  {saving === "draft" ? "Saving..." : "Save Draft"}
                </Button>
                <Button disabled={saving !== null} onClick={() => void verifyAndRelease()}>
                  <Icon name="verified_user" /> {saving === "verify" ? "Releasing..." : "Verify & Release"}
                </Button>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
