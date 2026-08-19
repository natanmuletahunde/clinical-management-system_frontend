"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "@/components/shared/page-header";
import { Field, Input, Select } from "@/components/ui/field";
import { StatusBadge, appointmentTone } from "@/components/ui/status-badge";
import { DEPARTMENTS } from "@/constants/nav";
import { appointmentService, type Doctor } from "@/services/appointment.service";
import { patientService } from "@/services/patient.service";
import type { Appointment, Paginated, Patient } from "@/types";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function AppointmentsPage() {
  const [tab, setTab] = useState("Today");
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("All Departments");
  const [status, setStatus] = useState("Status: All");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [cancelId, setCancelId] = useState<number | null>(null);
  const [result, setResult] = useState<Paginated<Appointment> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [patientOptions, setPatientOptions] = useState<Patient[]>([]);
  const [doctorOptions, setDoctorOptions] = useState<Doctor[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    patientId: "",
    doctorId: "",
    department: "Cardiology",
    date: todayIso(),
    time: "09:00",
    type: "Consultation" as const,
  });

  async function load() {
    try {
      setLoading(true);
      setError("");
      setResult(await appointmentService.list({ tab, query, department, status, page }));
    } catch {
      setError("Unable to load appointments. Try again.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, [tab, query, department, status, page]);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      try {
        const [patientPage, doctors] = await Promise.all([
          patientService.list({ page: 1, pageSize: 100 }),
          appointmentService.getDoctors().catch(() => [] as Doctor[]),
        ]);
        const list = patientPage?.data ?? [];
        const doctorList = Array.isArray(doctors) ? doctors : [];
        setPatientOptions(list);
        setDoctorOptions(doctorList);
        setForm((current) => ({
          ...current,
          patientId: current.patientId || (list[0] ? String(list[0].id) : ""),
          doctorId: current.doctorId || (doctorList[0] ? String(doctorList[0].id) : ""),
          department: current.department || doctorList[0]?.department || "Cardiology",
          date: current.date || todayIso(),
        }));
      } catch {
        toast.error("Unable to load patients or doctors");
      }
    })();
  }, [open]);

  return (
    <div className="space-y-4">
      <PageHeader title="Appointment List" description="Manage and track daily clinical appointments." actions={<Button variant="black" onClick={() => setOpen(true)}>Book Appointment</Button>} />
      <div className="space-y-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-card">
        <div className="flex gap-6 border-b border-outline-variant">
          {["Today", "Upcoming", "Past"].map((t) => (
            <button key={t} onClick={() => { setTab(t); setPage(1); }} className={`pb-3 font-label-md text-label-md ${tab === t ? "border-b-2 border-secondary text-secondary" : "text-on-surface-variant"}`}>{t}</button>
          ))}
        </div>
        <div className="grid grid-cols-12 gap-4">
          <div className="relative col-span-12 md:col-span-4">
            <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
            <input className="w-full rounded-lg border border-outline-variant bg-surface py-2 pl-10 pr-3 font-body-sm" placeholder="Search by patient or doctor..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <input type="date" className="col-span-12 rounded-lg border border-outline-variant px-3 py-2 md:col-span-3" />
          <select className="col-span-12 rounded-lg border px-3 py-2 md:col-span-3" value={department} onChange={(e) => setDepartment(e.target.value)}>
            <option>All Departments</option>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
          </select>
          <select className="col-span-12 rounded-lg border px-3 py-2 md:col-span-2" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>Status: All</option><option>Confirmed</option><option>Pending</option><option>Completed</option><option>Cancelled</option>
          </select>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-card">
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : !result?.data?.length ? <EmptyState title="No appointments found." /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-outline-variant bg-surface-container-highest">
                  <tr>{["Appt ID","Patient Name","Doctor","Department","Date & Time","Status","Actions"].map((h) => <th key={h} className="p-3 font-label-md text-label-md last:text-right">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {result.data.map((a) => (
                    <tr key={a.id} className="hover:bg-surface-bright">
                      <td className="p-3 font-tabular-nums text-on-surface-variant">{a.appointmentNo}</td>
                      <td className="p-3 font-medium">{a.patientName}</td>
                      <td className="p-3 text-on-surface-variant">{a.doctorName}</td>
                      <td className="p-3 text-on-surface-variant">{a.department}</td>
                      <td className="p-3 font-tabular-nums text-on-surface-variant">{a.date.replace("2023-10-24","Oct 24")}, {a.time}</td>
                      <td className="p-3"><StatusBadge tone={appointmentTone(a.status)}>{a.status}</StatusBadge></td>
                      <td className="space-x-2 p-3 text-right">
                        <button className="text-secondary" aria-label="View"><Icon name="visibility" className="text-[18px]" /></button>
                        <button className="text-outline" aria-label="Edit"><Icon name="edit" className="text-[18px]" /></button>
                        {a.status !== "Cancelled" && a.status !== "Completed" ? <button className="text-error" onClick={() => setCancelId(a.id)}>Cancel</button> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={result.page} pageCount={result.pageCount} total={result.total} pageSize={result.pageSize} onPage={setPage} />
          </>
        )}
      </div>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-6">
            <h3 className="mb-4 font-headline-md text-headline-md">Book Appointment</h3>
            <div className="grid gap-4">
              <Field label="Patient">
                <Select value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
                  <option value="">Select patient</option>
                  {patientOptions.map((p) => <option key={p.id} value={p.id}>{p.fullName || `${p.firstName} ${p.lastName}`}</option>)}
                </Select>
              </Field>
              <Field label="Doctor">
                <Select
                  value={form.doctorId}
                  onChange={(e) => {
                    const doctor = doctorOptions.find((d) => String(d.id) === e.target.value);
                    setForm({ ...form, doctorId: e.target.value, department: doctor?.department || form.department });
                  }}
                >
                  <option value="">Select doctor</option>
                  {doctorOptions.map((d) => <option key={d.id} value={d.id}>{d.fullName || d.name}</option>)}
                </Select>
              </Field>
              <Field label="Department"><Select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</Select></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
                <Field label="Time"><Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></Field>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button disabled={saving} onClick={async () => {
                const patientId = Number(form.patientId);
                if (!patientId) {
                  toast.error("Select a patient first");
                  return;
                }
                if (!form.date) {
                  toast.error("Choose a date");
                  return;
                }
                try {
                  setSaving(true);
                  const doctorId = Number(form.doctorId);
                  await appointmentService.create({
                    patientId,
                    ...(doctorId >= 1 ? { doctorId } : {}),
                    department: form.department,
                    date: form.date,
                    time: form.time || "09:00",
                    type: form.type,
                  });
                  toast.success("Appointment booked");
                  setOpen(false);
                  void load();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Failed to book appointment");
                } finally {
                  setSaving(false);
                }
              }}>Save</Button>
            </div>
          </div>
        </div>
      ) : null}
      <ConfirmationDialog open={!!cancelId} title="Cancel appointment?" description="This will mark the appointment as cancelled." danger confirmLabel="Cancel appointment" onClose={() => setCancelId(null)} onConfirm={async () => { if (cancelId) { await appointmentService.updateStatus(cancelId, "Cancelled"); toast.success("Appointment cancelled"); setCancelId(null); void load(); } }} />
    </div>
  );
}
