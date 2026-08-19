"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { ErrorState, LoadingState } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { appointments, invoices, labOrders, prescriptions, visits } from "@/data/mock-db";
import { initials } from "@/lib/utils";
import { patientService } from "@/services/patient.service";
import type { Patient } from "@/types";

const tabs = ["Overview", "Visits", "Appointments", "Laboratory", "Prescriptions", "Billing"];

export default function PatientProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [tab, setTab] = useState("Overview");
  const [error, setError] = useState("");

  useEffect(() => {
    patientService.get(id).then(setPatient).catch(() => setError("Unable to load patient. Try again."));
  }, [id]);

  if (error) return <ErrorState message={error} />;
  if (!patient) return <LoadingState />;

  return (
    <div className="grid grid-cols-12 gap-4">
      <aside className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest p-5 shadow-sm xl:col-span-4">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-secondary-fixed font-headline-md text-on-secondary-fixed">{initials(patient.fullName)}</div>
          <div>
            <h2 className="font-headline-md text-headline-md">{patient.fullName}</h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">{patient.mrn} • Card {patient.cardNumber}</p>
          </div>
        </div>
        <dl className="mt-5 space-y-3 font-body-sm text-body-sm">
          <div className="flex justify-between"><dt className="text-on-surface-variant">DOB</dt><dd>{patient.dateOfBirth} ({patient.age} Y)</dd></div>
          <div className="flex justify-between"><dt className="text-on-surface-variant">Sex</dt><dd>{patient.gender}</dd></div>
          <div className="flex justify-between"><dt className="text-on-surface-variant">Phone</dt><dd>{patient.phone}</dd></div>
          <div className="flex justify-between"><dt className="text-on-surface-variant">Blood group</dt><dd>{patient.bloodGroup ?? "Unknown"}</dd></div>
          <div className="flex justify-between"><dt className="text-on-surface-variant">Allergies</dt><dd className="text-error">{patient.allergies.join(", ") || "NKDA"}</dd></div>
          <div className="flex justify-between"><dt className="text-on-surface-variant">Status</dt><dd><StatusBadge tone="success">{patient.status}</StatusBadge></dd></div>
        </dl>
        <div className="mt-6 flex gap-2">
          <Link href="/appointments" className="rounded bg-secondary px-3 py-2 font-label-md text-label-md text-on-secondary">Book</Link>
          <Link href={`/triage?patientId=${patient.id}`} className="rounded border border-outline-variant px-3 py-2 font-label-md text-label-md">Triage</Link>
        </div>
      </aside>
      <section className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest shadow-sm xl:col-span-8">
        <div className="flex gap-4 overflow-x-auto border-b border-outline-variant px-4">
          {tabs.map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`whitespace-nowrap py-3 font-label-md text-label-md ${tab === t ? "border-b-2 border-secondary text-secondary" : "text-on-surface-variant"}`}>{t}</button>
          ))}
        </div>
        <div className="p-5">
          {tab === "Overview" && (
            <div className="space-y-4">
              <h3 className="font-headline-md text-headline-md">Medical history</h3>
              <p className="font-body-md text-body-md text-on-surface-variant">{patient.chronicConditions || "No chronic conditions recorded."}</p>
              <h3 className="font-headline-md text-headline-md">Next of kin</h3>
              <p className="font-body-md text-body-md">{patient.nextOfKin ? `${patient.nextOfKin.name} (${patient.nextOfKin.relationship}) • ${patient.nextOfKin.phone}` : "Not recorded"}</p>
              <h3 className="font-headline-md text-headline-md">Insurance</h3>
              <p className="font-body-md text-body-md">{patient.insurance?.provider ? `${patient.insurance.provider} • ${patient.insurance.policyNumber}` : "Self-pay / not recorded"}</p>
            </div>
          )}
          {tab === "Visits" && visits.filter((v) => v.patientId === patient.id).map((v) => <p key={v.id} className="border-b border-outline-variant py-3">{v.department} • {v.type} • {v.status}</p>)}
          {tab === "Appointments" && appointments.filter((a) => a.patientId === patient.id).map((a) => <p key={a.id} className="border-b py-3">{a.appointmentNo} • {a.date} {a.time} • {a.status}</p>)}
          {tab === "Laboratory" && labOrders.filter((o) => o.patientId === patient.id).map((o) => <p key={o.id} className="border-b py-3">{o.orderNo} • {o.tests.join(", ")} • {o.status}</p>)}
          {tab === "Prescriptions" && prescriptions.filter((p) => p.patientId === patient.id).map((p) => <p key={p.id} className="border-b py-3">{p.items.map((i) => i.name).join(", ")} • {p.status}</p>)}
          {tab === "Billing" && invoices.filter((i) => i.patientId === patient.id).map((i) => <p key={i.id} className="border-b py-3">{i.invoiceNo} • ${i.amount.toFixed(2)} • {i.status}</p>)}
        </div>
      </section>
    </div>
  );
}
