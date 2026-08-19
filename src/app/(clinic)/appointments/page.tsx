"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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

type ModalMode = "create" | "view" | "edit";

const emptyForm = {
  patientId: "",
  doctorId: "",
  department: "Cardiology",
  date: "",
  time: "09:00",
  type: "Consultation" as Appointment["type"],
  notes: "",
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function toTimeInput(value: string) {
  const raw = value.trim();
  const match24 = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match24) return "09:00";
  let hours = Number(match24[1]);
  const minutes = match24[2];
  if (/pm/i.test(raw) && hours < 12) hours += 12;
  if (/am/i.test(raw) && hours === 12) hours = 0;
  return `${String(hours).padStart(2, "0")}:${minutes}`;
}

function toDateInput(value: string) {
  const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : value;
}

function canChangeBooking(status: Appointment["status"]) {
  return status !== "Cancelled" && status !== "Completed";
}

function formFromAppointment(row: Appointment) {
  return {
    patientId: String(row.patientId ?? ""),
    doctorId: String(row.doctorId ?? ""),
    department: row.department || "Cardiology",
    date: toDateInput(row.date) || todayIso(),
    time: toTimeInput(row.time),
    type: (row.type as Appointment["type"]) || "Consultation",
    notes: row.notes ?? "",
  };
}

export default function AppointmentsPage() {
  const [tab, setTab] = useState("Today");
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("All Departments");
  const [status, setStatus] = useState("Status: All");
  const [page, setPage] = useState(1);
  const [mode, setMode] = useState<ModalMode | null>(null);
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [cancelId, setCancelId] = useState<number | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [result, setResult] = useState<Paginated<Appointment> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [patientOptions, setPatientOptions] = useState<Patient[]>([]);
  const [doctorOptions, setDoctorOptions] = useState<Doctor[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);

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
  useEffect(() => {
    void load();
  }, [tab, query, department, status, page]);

  useEffect(() => {
    if (mode !== "create" && mode !== "edit") return;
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
        setForm((current) => {
          if (mode === "edit") return current;
          return {
            ...current,
            patientId: current.patientId || (list[0] ? String(list[0].id) : ""),
            doctorId: current.doctorId || (doctorList[0] ? String(doctorList[0].id) : ""),
            department: current.department || doctorList[0]?.department || "Cardiology",
            date: current.date || todayIso(),
          };
        });
      } catch {
        toast.error("Unable to load patients or doctors");
      }
    })();
  }, [mode]);

  async function resolveAppointment(row: Appointment) {
    try {
      return await appointmentService.get(row.id);
    } catch {
      return row;
    }
  }

  async function openView(row: Appointment) {
    const detail = await resolveAppointment(row);
    setSelected(detail);
    setMode("view");
  }

  async function openEdit(row: Appointment) {
    if (!canChangeBooking(row.status)) {
      toast.error("This appointment can no longer be edited.");
      return;
    }
    const detail = await resolveAppointment(row);
    setSelected(detail);
    setForm(formFromAppointment(detail));
    setMode("edit");
  }

  function openCreate() {
    setSelected(null);
    setForm({ ...emptyForm, date: todayIso() });
    setMode("create");
  }

  function closeModal() {
    setMode(null);
    setSelected(null);
  }

  async function saveBooking() {
    const patientId = Number(form.patientId);
    if (!patientId) {
      toast.error("Select a patient first");
      return;
    }
    if (!form.date) {
      toast.error("Choose a date");
      return;
    }
    const doctorId = Number(form.doctorId);
    const payload = {
      patientId,
      ...(doctorId >= 1 ? { doctorId } : {}),
      department: form.department,
      date: form.date,
      time: form.time || "09:00",
      type: form.type,
      notes: form.notes,
    };
    try {
      setSaving(true);
      if (mode === "edit" && selected) {
        await appointmentService.update(selected.id, payload);
        toast.success("Appointment updated");
      } else {
        await appointmentService.create(payload);
        toast.success("Appointment booked");
      }
      closeModal();
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : mode === "edit" ? "Failed to update appointment" : "Failed to book appointment");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Appointment List"
        description="Manage and track daily clinical appointments."
        actions={
          <Button variant="black" onClick={openCreate}>
            Book Appointment
          </Button>
        }
      />
      <div className="space-y-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-card">
        <div className="flex gap-6 border-b border-outline-variant">
          {["Today", "Upcoming", "Past"].map((t) => (
            <button
              key={t}
              onClick={() => {
                setTab(t);
                setPage(1);
              }}
              className={`pb-3 font-label-md text-label-md ${tab === t ? "border-b-2 border-secondary text-secondary" : "text-on-surface-variant"}`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-12 gap-4">
          <div className="relative col-span-12 md:col-span-4">
            <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
            <input
              className="w-full rounded-lg border border-outline-variant bg-surface py-2 pl-10 pr-3 font-body-sm"
              placeholder="Search by patient or doctor..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <input type="date" className="col-span-12 rounded-lg border border-outline-variant px-3 py-2 md:col-span-3" />
          <select className="col-span-12 rounded-lg border px-3 py-2 md:col-span-3" value={department} onChange={(e) => setDepartment(e.target.value)}>
            <option>All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <select className="col-span-12 rounded-lg border px-3 py-2 md:col-span-2" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>Status: All</option>
            <option>Confirmed</option>
            <option>Pending</option>
            <option>Completed</option>
            <option>Cancelled</option>
          </select>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-card">
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !result?.data?.length ? (
          <EmptyState title="No appointments found." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-outline-variant bg-surface-container-highest">
                  <tr>
                    {["Appt ID", "Patient Name", "Doctor", "Department", "Date & Time", "Status", "Actions"].map((h) => (
                      <th key={h} className="p-3 font-label-md text-label-md last:text-right">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {result.data.map((a) => (
                    <tr key={a.id} className="hover:bg-surface-bright">
                      <td className="p-3 font-tabular-nums text-on-surface-variant">{a.appointmentNo}</td>
                      <td className="p-3 font-medium">{a.patientName}</td>
                      <td className="p-3 text-on-surface-variant">{a.doctorName}</td>
                      <td className="p-3 text-on-surface-variant">{a.department}</td>
                      <td className="p-3 font-tabular-nums text-on-surface-variant">
                        {a.date.replace("2023-10-24", "Oct 24")}, {a.time}
                      </td>
                      <td className="p-3">
                        <StatusBadge tone={appointmentTone(a.status)}>{a.status}</StatusBadge>
                      </td>
                      <td className="space-x-2 p-3 text-right">
                        <button className="text-secondary" aria-label="View" onClick={() => void openView(a)}>
                          <Icon name="visibility" className="text-[18px]" />
                        </button>
                        {canChangeBooking(a.status) ? (
                          <button className="text-outline" aria-label="Edit" onClick={() => void openEdit(a)}>
                            <Icon name="edit" className="text-[18px]" />
                          </button>
                        ) : (
                          <button className="cursor-not-allowed text-outline opacity-40" aria-label="Edit unavailable" disabled>
                            <Icon name="edit" className="text-[18px]" />
                          </button>
                        )}
                        {canChangeBooking(a.status) ? (
                          <button className="text-error" onClick={() => setCancelId(a.id)}>
                            Cancel
                          </button>
                        ) : null}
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

      {mode === "view" && selected ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-6">
            <div className="mb-4 flex items-start justify-between">
              <h3 className="font-headline-md text-headline-md">Appointment {selected.appointmentNo}</h3>
              <button onClick={closeModal} aria-label="Close">
                <Icon name="close" />
              </button>
            </div>
            <dl className="space-y-3 font-body-sm text-body-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-on-surface-variant">Patient</dt>
                <dd className="text-right font-medium">
                  {selected.patientId ? (
                    <Link href={`/patients/${selected.patientId}`} className="text-secondary underline">
                      {selected.patientName}
                    </Link>
                  ) : (
                    selected.patientName
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-on-surface-variant">Doctor</dt>
                <dd className="text-right">{selected.doctorName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-on-surface-variant">Department</dt>
                <dd className="text-right">{selected.department}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-on-surface-variant">Date & time</dt>
                <dd className="text-right font-tabular-nums">
                  {selected.date} {selected.time}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-on-surface-variant">Visit type</dt>
                <dd className="text-right">{selected.type || "Consultation"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-on-surface-variant">Status</dt>
                <dd>
                  <StatusBadge tone={appointmentTone(selected.status)}>{selected.status}</StatusBadge>
                </dd>
              </div>
              {selected.notes ? (
                <div>
                  <dt className="mb-1 text-on-surface-variant">Notes</dt>
                  <dd>{selected.notes}</dd>
                </div>
              ) : null}
            </dl>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={closeModal}>
                Close
              </Button>
              {canChangeBooking(selected.status) ? (
                <Button
                  onClick={() => {
                    setForm(formFromAppointment(selected));
                    setMode("edit");
                  }}
                >
                  Edit booking
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {mode === "create" || mode === "edit" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-6">
            <h3 className="mb-4 font-headline-md text-headline-md">{mode === "edit" ? "Edit Appointment" : "Book Appointment"}</h3>
            <div className="grid gap-4">
              <Field label="Patient">
                <Select value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
                  <option value="">Select patient</option>
                  {patientOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName || `${p.firstName} ${p.lastName}`}
                    </option>
                  ))}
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
                  {doctorOptions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName || d.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Department">
                <Select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
                  {DEPARTMENTS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Visit type">
                <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Appointment["type"] })}>
                  <option>Consultation</option>
                  <option>Follow-up</option>
                  <option>Routine Check</option>
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date">
                  <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                </Field>
                <Field label="Time">
                  <Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
                </Field>
              </div>
              <Field label="Notes">
                <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </Field>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={closeModal}>
                Cancel
              </Button>
              <Button disabled={saving} onClick={() => void saveBooking()}>
                Save
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmationDialog
        open={!!cancelId}
        title="Cancel appointment?"
        description="This will mark the appointment as cancelled."
        danger
        confirmLabel="Cancel appointment"
        onClose={() => {
          if (!cancelling) setCancelId(null);
        }}
        onConfirm={async () => {
          if (!cancelId || cancelling) return;
          try {
            setCancelling(true);
            await appointmentService.updateStatus(cancelId, "Cancelled");
            toast.success("Appointment cancelled");
            setCancelId(null);
            void load();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Unable to cancel appointment");
          } finally {
            setCancelling(false);
          }
        }}
      />
    </div>
  );
}
