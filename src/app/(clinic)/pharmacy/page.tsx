"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/field";
import { cn, initials } from "@/lib/utils";
import { pharmacyService } from "@/services/clinical.service";
import type { Prescription } from "@/types";

export default function PharmacyPage() {
  const [list, setList] = useState<Prescription[]>([]);
  const [active, setActive] = useState<Prescription | null>(null);
  const [tab, setTab] = useState<"Active" | "Dispensed">("Active");
  const [note, setNote] = useState("");

  useEffect(() => {
    pharmacyService.list().then((data) => {
      setList(data);
      setActive(data[0]);
    });
  }, []);

  if (!active) return <div className="h-40 animate-pulse rounded bg-surface-container" />;
  const visible = list.filter((p) => (tab === "Active" ? p.status !== "Dispensed" : p.status === "Dispensed"));

  return (
    <div className="grid grid-cols-12 gap-4">
      <aside className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest xl:col-span-4">
        <div className="flex items-center justify-between px-4 py-3">
          <h2 className="font-headline-md text-headline-md">Pharmacy Queue</h2>
          <StatusBadge tone="progress">{list.filter((p) => p.status !== "Dispensed").length} Pending</StatusBadge>
        </div>
        <div className="flex gap-4 border-b px-4">
          <button className={`py-2 font-label-md ${tab === "Active" ? "border-b-2 border-secondary text-secondary" : "text-on-surface-variant"}`} onClick={() => setTab("Active")}>Active ({list.filter((p) => p.status !== "Dispensed").length})</button>
          <button className={`py-2 font-label-md ${tab === "Dispensed" ? "border-b-2 border-secondary text-secondary" : "text-on-surface-variant"}`} onClick={() => setTab("Dispensed")}>Dispensed ({list.filter((p) => p.status === "Dispensed").length})</button>
        </div>
        <div className="space-y-3 p-3">
          {visible.map((rx) => (
            <button key={rx.id} onClick={() => setActive(rx)} className={cn("w-full rounded-lg border p-3 text-left", active.id === rx.id ? "border-secondary" : "border-outline-variant")}>
              <div className="flex justify-between"><p className="font-medium">{rx.patientName}</p><StatusBadge tone={rx.priority === "High Priority" ? "danger" : "neutral"}>{rx.priority}</StatusBadge></div>
              <p className="font-body-sm text-on-surface-variant">{rx.mrn} • {rx.prescribedBy}</p>
              <p className="mt-1 font-body-sm">{rx.items.length} Medications</p>
            </button>
          ))}
        </div>
      </aside>
      <section className="col-span-12 space-y-4 xl:col-span-8">
        <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary-fixed">{initials(active.patientName)}</div>
            <div>
              <h2 className="font-headline-lg text-headline-lg">{active.patientName}</h2>
              <p className="font-body-sm text-on-surface-variant">Age: {active.age} • {active.gender} • DOB: 12/05/1978</p>
              {active.allergies.length ? <p className="mt-1 flex items-center gap-1 font-body-sm text-error"><Icon name="warning" className="text-[16px]" /> Allergy: {active.allergies.join(", ")}</p> : null}
              <p className="mt-1 font-body-sm">Prescribed By: {active.prescribedBy}</p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-headline-md text-headline-md"><Icon name="prescriptions" /> Prescription Details</h3>
            <Button variant="outline">Print Label</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b"><tr>{["Medication","Dosage & Frequency","Duration","Stock","Action"].map((h) => <th key={h} className="p-3 font-label-md text-label-md">{h}</th>)}</tr></thead>
              <tbody>
                {active.items.map((item, idx) => (
                  <tr key={item.name} className="border-b">
                    <td className="p-3 font-medium">{item.name}</td>
                    <td className="p-3">{item.dosage}</td>
                    <td className="p-3">{item.duration}</td>
                    <td className="p-3"><StatusBadge tone={item.dispensed ? "neutral" : item.stock < 20 ? "danger" : "success"}>{item.dispensed ? "Dispensed" : `${item.stock} in stock`}</StatusBadge></td>
                    <td className="p-3">{item.dispensed ? <Icon name="check_circle" className="text-on-tertiary-container" /> : <Button className="px-3 py-1" onClick={async () => { const next = await pharmacyService.dispense(active.id, idx); setActive(next); setList((rows) => rows.map((r) => r.id === next.id ? next : r)); toast.success("Item dispensed"); }}>Dispense</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <label className="mt-4 block font-label-md text-label-md">Pharmacist Note</label>
          <Textarea className="mt-2 h-16" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button variant="black" className="mt-4 w-full" onClick={async () => { const next = await pharmacyService.dispense(active.id); setActive(next); toast.success("Prescription completed"); }}>Mark All Dispensed & Complete</Button>
        </div>
        <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4">
          <div className="mb-3 flex justify-between"><h3 className="font-headline-md text-headline-md">Department Inventory Alerts</h3><a className="text-secondary" href="/inventory">View Full Inventory</a></div>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded border border-error p-3"><p className="font-medium">Atorvastatin 20mg</p><p className="text-body-sm text-error">12 units remaining</p></div>
            <div className="rounded border border-outline-variant p-3"><p className="font-medium">Amoxicillin 500mg</p><p className="text-body-sm">Expiring in 30 days</p></div>
            <div className="rounded border border-outline-variant p-3"><p className="font-medium">Today&apos;s Dispense Rate</p><p className="font-headline-md">142 <span className="text-body-sm text-on-tertiary-container">+12%</span></p></div>
          </div>
        </div>
      </section>
    </div>
  );
}
