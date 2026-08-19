"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { Input, Select, Textarea } from "@/components/ui/field";
import { cn, initials } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import {
  consultationService,
  OPD_BUSY_MESSAGE,
  opdApiErrorMessage,
  type ConsultationPatch,
  type PatientHistory,
} from "@/services/consultation.service";
import type {
  Consultation,
  Diagnosis,
  LabOrder,
  LaboratoryTest,
  Medicine,
  Prescription,
  VitalFlags,
} from "@/types";

const TABS = ["CONSULTATION", "PRESCRIPTION", "LABORATORY REQUEST"] as const;
type Tab = (typeof TABS)[number];

type RxDraftItem = {
  medicineId: string;
  name: string;
  dosage: string;
  duration: string;
  quantity: number;
  instructions: string;
  stock?: number;
};

function genderLetter(gender?: string) {
  const value = (gender ?? "").trim();
  if (!value) return "?";
  const lower = value.toLowerCase();
  if (lower.startsWith("female")) return "F";
  if (lower.startsWith("male")) return "M";
  if (lower.startsWith("other")) return "O";
  return value[0]?.toUpperCase() ?? "?";
}

function queueBadge(status: Consultation["status"]) {
  if (status === "In Consult") return { text: "IN CONSULT", tone: "progress" as const };
  return { text: "WAITING", tone: "neutral" as const };
}

function formatVital(value: string | number | undefined | null) {
  if (value === undefined || value === null || value === "") return "—";
  return String(value);
}

function vitalIsAlert(consult: Consultation, flag: keyof VitalFlags) {
  if (flag === "bloodPressure") {
    return Boolean(consult.vitals?.flags?.bloodPressure) || Boolean(consult.alert);
  }
  return Boolean(consult.vitals?.flags?.[flag]);
}

export default function OPDPage() {
  const { can } = useAuth();
  const canManage = can("opd.manage");

  const [list, setList] = useState<Consultation[]>([]);
  const [active, setActive] = useState<Consultation | null>(null);
  const [tab, setTab] = useState<Tab>("CONSULTATION");
  const [query, setQuery] = useState("");
  const [icdMatches, setIcdMatches] = useState<Diagnosis[]>([]);
  const [endOpen, setEndOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<PatientHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [completing, setCompleting] = useState(false);

  const pendingPatchRef = useRef<{ id: string; patch: Partial<ConsultationPatch> } | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRef = useRef<Consultation | null>(null);
  activeRef.current = active;

  const applyConsultation = useCallback((saved: Consultation) => {
    setList((rows) => rows.map((row) => (row.id === saved.id ? saved : row)));
    if (activeRef.current?.id === saved.id) setActive(saved);
  }, []);

  const flushSave = useCallback(async () => {
    const pending = pendingPatchRef.current;
    pendingPatchRef.current = null;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (!pending || !canManage) return;
    try {
      const saved = await consultationService.save(pending.id, pending.patch);
      applyConsultation(saved);
    } catch (err) {
      toast.error(opdApiErrorMessage(err, "Unable to save consultation."));
    }
  }, [applyConsultation, canManage]);

  const scheduleSave = useCallback(
    (id: string, patch: Partial<ConsultationPatch>) => {
      if (!canManage) return;
      const current = pendingPatchRef.current;
      pendingPatchRef.current = {
        id,
        patch: current?.id === id ? { ...current.patch, ...patch } : patch,
      };
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void flushSave();
      }, 600);
    },
    [canManage, flushSave],
  );

  const loadQueue = useCallback(async (preferredId?: string) => {
    const data = await consultationService.list();
    setList(data);
    const preferred = preferredId ? data.find((row) => row.id === preferredId) : undefined;
    const next = preferred ?? data[0] ?? null;
    setActive(next);
    return next;
  }, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      await loadQueue(activeRef.current?.id);
    } catch (err) {
      setError(opdApiErrorMessage(err, "Unable to load OPD queue."));
    } finally {
      setLoading(false);
    }
  }, [loadQueue]);

  useEffect(() => {
    void load();
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [load]);

  useEffect(() => {
    if (!query.trim()) {
      setIcdMatches([]);
      return;
    }
    const timer = setTimeout(() => {
      void consultationService
        .searchIcd10(query)
        .then(setIcdMatches)
        .catch(() => setIcdMatches([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  async function selectPatient(row: Consultation) {
    await flushSave();
    setQuery("");
    setIcdMatches([]);

    const inConsult = list.find((item) => item.status === "In Consult");
    if (row.status === "Waiting" && canManage && inConsult && inConsult.id !== row.id) {
      toast.error(OPD_BUSY_MESSAGE);
      return;
    }

    setActive(row);
    try {
      const next =
        row.status === "Waiting" && canManage
          ? await consultationService.start(row.id)
          : await consultationService.get(row.id);
      applyConsultation(next);
      setActive(next);
    } catch (err) {
      toast.error(opdApiErrorMessage(err, "Unable to open consultation."));
    }
  }

  function updateField(patch: Partial<ConsultationPatch>) {
    if (!active) return;
    const next = {
      ...active,
      ...patch,
      diagnoses: patch.diagnoses ?? active.diagnoses,
    };
    setActive(next);
    setList((rows) => rows.map((row) => (row.id === next.id ? next : row)));
    scheduleSave(active.id, patch);
  }

  async function saveDiagnoses(diagnoses: Diagnosis[]) {
    if (!active || !canManage) return;
    await flushSave();
    try {
      const saved = await consultationService.save(active.id, { diagnoses });
      applyConsultation(saved);
      setActive(saved);
    } catch (err) {
      toast.error(opdApiErrorMessage(err, "Unable to save diagnosis."));
    }
  }

  async function openHistory() {
    if (!active) return;
    setHistoryOpen(true);
    setHistory(null);
    setHistoryLoading(true);
    try {
      setHistory(await consultationService.patientHistory(active.patientId));
    } catch (err) {
      toast.error(opdApiErrorMessage(err, "Unable to load patient history."));
      setHistoryOpen(false);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function endConsult() {
    if (!active) return;
    setCompleting(true);
    try {
      await flushSave();
      await consultationService.complete(active.id);
      toast.success("Consultation completed");
      setEndOpen(false);
      await loadQueue();
    } catch (err) {
      toast.error(opdApiErrorMessage(err, "Unable to end consultation."));
    } finally {
      setCompleting(false);
    }
  }

  const waitingCount = list.filter((row) => row.status !== "Completed").length;

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="grid grid-cols-12 gap-4">
      <aside className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest xl:col-span-4">
        <div className="flex items-center justify-between border-b border-outline-variant px-4 py-3">
          <div>
            <h3 className="font-headline-md text-headline-md">Doctor’s Queue</h3>
            <p className="font-body-sm text-body-sm text-on-surface-variant">{waitingCount} Patients Waiting</p>
          </div>
          <button onClick={() => void load()} className="text-on-surface-variant" aria-label="Refresh queue">
            <Icon name="refresh" />
          </button>
        </div>
        <div className="space-y-3 p-3">
          {list.length ? (
            list.map((row) => {
              const badge = queueBadge(row.status);
              return (
                <button
                  key={row.id}
                  onClick={() => void selectPatient(row)}
                  className={cn(
                    "w-full rounded-lg border p-3 text-left",
                    active?.id === row.id ? "border-l-4 border-secondary" : "border-outline-variant",
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium">{row.patientName}</p>
                      <p className="font-body-sm text-body-sm text-on-surface-variant">
                        {row.mrn} • {row.age} Y • {genderLetter(row.gender)}
                      </p>
                    </div>
                    <StatusBadge tone={badge.tone}>{badge.text}</StatusBadge>
                  </div>
                  <p className="mt-1 font-tabular-nums text-body-sm text-on-surface-variant">{row.appointmentTime}</p>
                  {row.alert ? <p className="mt-2 font-body-sm text-body-sm text-error">⚠ {row.alert}</p> : null}
                </button>
              );
            })
          ) : (
            <EmptyState title="No patients waiting." description="New OPD visits appear here after triage or appointment check-in." />
          )}
        </div>
      </aside>

      <section className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest xl:col-span-8">
        {!active ? (
          <EmptyState title="Select a patient from the queue." />
        ) : (
          <>
            <div className="flex flex-col gap-3 border-b border-outline-variant p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded bg-primary-fixed font-headline-md">
                  {initials(active.patientName)}
                </div>
                <div>
                  <h2 className="font-headline-md text-headline-md">{active.patientName}</h2>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Patient ID: {active.mrn} | DOB: {active.dateOfBirth} ({active.age} Y) | {active.gender} |{" "}
                    {active.visitType || "Consultation"}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => void openHistory()} title="Patient history">
                  <Icon name="history" />
                </Button>
                <Button variant="danger" disabled={!canManage} onClick={() => setEndOpen(true)}>
                  END CONSULT
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-surface-container-low p-4 md:grid-cols-5">
              {(
                [
                  ["BP (mmHg)", formatVital(active.vitals?.bloodPressure), vitalIsAlert(active, "bloodPressure")],
                  ["HR (bpm)", formatVital(active.vitals?.heartRate), vitalIsAlert(active, "heartRate")],
                  ["Temp (°C)", formatVital(active.vitals?.temperature), vitalIsAlert(active, "temperature")],
                  ["SpO2 (%)", formatVital(active.vitals?.spo2), vitalIsAlert(active, "spo2")],
                  ["Wt (kg)", formatVital(active.vitals?.weightKg), vitalIsAlert(active, "weightKg")],
                ] as const
              ).map(([label, value, alert]) => (
                <div key={label}>
                  <p className="font-label-md text-label-md text-on-surface-variant">{label}</p>
                  <p className={cn("font-headline-md text-headline-md", alert && "text-error")}>{value}</p>
                </div>
              ))}
            </div>

            <div className="flex gap-6 border-b border-outline-variant px-4">
              {TABS.map((item) => (
                <button
                  key={item}
                  onClick={() => setTab(item)}
                  className={`py-3 font-label-md text-label-md ${tab === item ? "border-b-2 border-secondary text-secondary" : "text-on-surface-variant"}`}
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="space-y-4 p-4">
              {tab === "CONSULTATION" && (
                <>
                  <label className="block font-label-md text-label-md">Presenting Complaints & History</label>
                  <Textarea
                    value={active.chiefComplaint ?? ""}
                    readOnly={!canManage}
                    onChange={(e) => updateField({ chiefComplaint: e.target.value })}
                    placeholder="Enter patient’s symptoms and history..."
                    className="h-24"
                  />
                  <label className="block font-label-md text-label-md">Physical Examination</label>
                  <Textarea
                    value={active.physicalExamination ?? ""}
                    readOnly={!canManage}
                    onChange={(e) => updateField({ physicalExamination: e.target.value })}
                    className="h-24"
                  />
                  <label className="block font-label-md text-label-md">Diagnosis (ICD-10)</label>
                  <div className="relative">
                    <Icon name="search" className="absolute left-3 top-2.5 text-on-surface-variant" />
                    <input
                      className="h-10 w-full rounded border border-outline-variant pl-10 pr-3"
                      value={query}
                      disabled={!canManage}
                      placeholder="Search diagnosis codes or terms..."
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  {query && icdMatches.map((d) => (
                    <button
                      key={d.code}
                      className="mr-2 rounded-full bg-secondary-fixed px-3 py-1 font-body-sm text-on-secondary-fixed"
                      onClick={() => {
                        if (active.diagnoses.some((item) => item.code === d.code)) {
                          setQuery("");
                          return;
                        }
                        void saveDiagnoses([...active.diagnoses, d]);
                        setQuery("");
                      }}
                    >
                      {d.code} - {d.description}
                    </button>
                  ))}
                  <div className="flex flex-wrap gap-2">
                    {active.diagnoses.map((d: Diagnosis) => (
                      <span key={d.code} className="rounded-full bg-secondary-fixed px-3 py-1 font-body-sm text-on-secondary-fixed">
                        {d.code} - {d.description}
                        {canManage ? (
                          <button
                            className="ml-2"
                            onClick={() => void saveDiagnoses(active.diagnoses.filter((x) => x.code !== d.code))}
                          >
                            ×
                          </button>
                        ) : null}
                      </span>
                    ))}
                  </div>
                  <label className="block font-label-md text-label-md">Treatment Plan & Instructions</label>
                  <Textarea
                    value={active.treatmentPlan ?? ""}
                    readOnly={!canManage}
                    onChange={(e) => updateField({ treatmentPlan: e.target.value })}
                    className="h-20"
                  />
                  <div className="rounded bg-surface-container-low p-4">
                    <p className="mb-2 flex items-center gap-2 font-label-md text-label-md">
                      <Icon name="push_pin" /> QUICK INTERNAL NOTES
                    </p>
                    <Textarea
                      value={active.clinicalNotes ?? ""}
                      readOnly={!canManage}
                      onChange={(e) => updateField({ clinicalNotes: e.target.value })}
                      className="h-16 bg-surface-container-lowest"
                    />
                  </div>
                </>
              )}
              {tab === "PRESCRIPTION" && (
                <PrescriptionTab consultation={active} canManage={canManage} />
              )}
              {tab === "LABORATORY REQUEST" && (
                <LaboratoryTab consultation={active} canManage={canManage} />
              )}
            </div>
          </>
        )}
      </section>

      <ConfirmationDialog
        open={endOpen}
        title="End consultation?"
        description="The visit will be marked complete and the patient can proceed to lab, pharmacy, or billing."
        confirmLabel={completing ? "Ending…" : "End consult"}
        danger
        onClose={() => setEndOpen(false)}
        onConfirm={() => {
          if (!completing) void endConsult();
        }}
      />

      {historyOpen && active ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-primary/40 p-4" role="dialog" aria-modal>
          <div className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-lg border border-outline-variant bg-surface-container-lowest p-6 shadow-card">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h3 className="font-headline-md text-headline-md">Patient history</h3>
                <p className="font-body-sm text-on-surface-variant">{active.patientName} • {active.mrn}</p>
              </div>
              <button onClick={() => setHistoryOpen(false)} className="text-on-surface-variant" aria-label="Close">
                <Icon name="close" />
              </button>
            </div>
            {historyLoading ? (
              <LoadingState rows={4} />
            ) : (
              <div className="space-y-3">
                {history?.allergies.length ? (
                  <p className="font-body-sm text-error">Allergies: {history.allergies.join(", ")}</p>
                ) : (
                  <p className="font-body-sm text-on-surface-variant">Allergies: {active.allergies?.join(", ") || "NKDA"}</p>
                )}
                {history?.chronicConditions ? (
                  <p className="font-body-md">{history.chronicConditions}</p>
                ) : null}
                {history?.entries.length ? (
                  history.entries.map((entry) => (
                    <div key={entry.id} className="rounded border border-outline-variant p-3">
                      <p className="font-medium">{entry.visitType || entry.department || "Visit"} {entry.date ? `• ${entry.date}` : ""}</p>
                      {entry.chiefComplaint ? <p className="font-body-sm text-on-surface-variant">{entry.chiefComplaint}</p> : null}
                      {entry.detail ? <p className="font-body-sm">{entry.detail}</p> : null}
                    </div>
                  ))
                ) : (
                  <p className="font-body-md text-on-surface-variant">No previous visits on file.</p>
                )}
                <Link href={`/patients/${active.patientId}`} className="inline-flex text-secondary">
                  Open full patient chart
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PrescriptionTab({ consultation, canManage }: { consultation: Consultation; canManage: boolean }) {
  const [existing, setExisting] = useState<Prescription[]>([]);
  const [medicineQuery, setMedicineQuery] = useState("");
  const [matches, setMatches] = useState<Medicine[]>([]);
  const [items, setItems] = useState<RxDraftItem[]>([]);
  const [priority, setPriority] = useState<Prescription["priority"]>("Standard");
  const [sending, setSending] = useState(false);

  const loadExisting = useCallback(async () => {
    try {
      setExisting(await consultationService.listPrescriptions(consultation.id));
    } catch (err) {
      toast.error(opdApiErrorMessage(err, "Unable to load prescriptions."));
    }
  }, [consultation.id]);

  useEffect(() => {
    void loadExisting();
    setItems([]);
    setMedicineQuery("");
    setMatches([]);
  }, [loadExisting]);

  useEffect(() => {
    if (!medicineQuery.trim()) {
      setMatches([]);
      return;
    }
    const timer = setTimeout(() => {
      void consultationService.searchMedicines(medicineQuery).then(setMatches).catch(() => setMatches([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [medicineQuery]);

  function addMedicine(medicine: Medicine) {
    if (items.some((item) => item.medicineId === medicine.id)) return;
    const name = [medicine.name, medicine.strength].filter(Boolean).join(" ");
    setItems((current) => [
      ...current,
      {
        medicineId: medicine.id,
        name,
        dosage: "1 Tab, PO, Daily",
        duration: "30 days",
        quantity: 30,
        instructions: "",
        stock: medicine.stock,
      },
    ]);
    setMedicineQuery("");
    setMatches([]);
  }

  async function send() {
    if (!items.length) {
      toast.error("Add at least one medicine.");
      return;
    }
    if (items.some((item) => !item.dosage || !item.duration || !item.quantity)) {
      toast.error("Each medicine needs dosage, duration, and quantity.");
      return;
    }
    setSending(true);
    try {
      await consultationService.createPrescription(consultation.id, {
        priority,
        items: items.map(({ medicineId, name, dosage, duration, quantity, instructions }) => ({
          medicineId,
          name,
          dosage,
          duration,
          quantity,
          instructions: instructions || undefined,
        })),
      });
      toast.success("Prescription sent to pharmacy.");
      setItems([]);
      await loadExisting();
    } catch (err) {
      toast.error(opdApiErrorMessage(err, "Unable to create prescription."));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      {existing.length ? (
        <div className="space-y-2">
          {existing.map((rx) => (
            <div key={rx.id} className="rounded border border-outline-variant p-3">
              <div className="flex justify-between">
                <p className="font-medium">{rx.priority} • {rx.status}</p>
                <p className="font-body-sm text-on-surface-variant">{rx.prescribedAt ? new Date(rx.prescribedAt).toLocaleString() : ""}</p>
              </div>
              <p className="font-body-sm">{rx.items.map((item) => item.name).join(", ")}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="font-body-md text-body-md text-on-surface-variant">No prescriptions on this visit yet.</p>
      )}

      {canManage ? (
        <>
          <div className="flex flex-wrap gap-3">
            <label className="font-label-md text-label-md">
              Priority
              <Select className="mt-1" value={priority} onChange={(e) => setPriority(e.target.value as Prescription["priority"])}>
                <option value="Standard">Standard</option>
                <option value="High Priority">High Priority</option>
              </Select>
            </label>
          </div>
          <div className="relative">
            <Icon name="search" className="absolute left-3 top-2.5 text-on-surface-variant" />
            <input
              className="h-10 w-full rounded border border-outline-variant pl-10 pr-3"
              value={medicineQuery}
              placeholder="Search medicines..."
              onChange={(e) => setMedicineQuery(e.target.value)}
            />
          </div>
          {matches.map((medicine) => (
            <button
              key={medicine.id}
              className="mr-2 rounded-full bg-secondary-fixed px-3 py-1 font-body-sm text-on-secondary-fixed"
              onClick={() => addMedicine(medicine)}
            >
              {medicine.name} {medicine.strength} {medicine.stock != null ? `(${medicine.stock})` : ""}
            </button>
          ))}
          {items.map((item, index) => (
            <div key={item.medicineId} className="grid gap-2 rounded border border-outline-variant p-3 md:grid-cols-2">
              <p className="md:col-span-2 font-medium">{item.name}</p>
              <Input value={item.dosage} placeholder="Dosage" onChange={(e) => setItems((rows) => rows.map((row, i) => (i === index ? { ...row, dosage: e.target.value } : row)))} />
              <Input value={item.duration} placeholder="Duration" onChange={(e) => setItems((rows) => rows.map((row, i) => (i === index ? { ...row, duration: e.target.value } : row)))} />
              <Input type="number" min={1} value={item.quantity} placeholder="Quantity" onChange={(e) => setItems((rows) => rows.map((row, i) => (i === index ? { ...row, quantity: Number(e.target.value) || 0 } : row)))} />
              <Input value={item.instructions} placeholder="Instructions (optional)" onChange={(e) => setItems((rows) => rows.map((row, i) => (i === index ? { ...row, instructions: e.target.value } : row)))} />
              <button className="text-left font-body-sm text-error" onClick={() => setItems((rows) => rows.filter((_, i) => i !== index))}>
                Remove
              </button>
            </div>
          ))}
          <Button disabled={sending || !items.length} onClick={() => void send()}>
            {sending ? "Sending…" : "Send to pharmacy"}
          </Button>
        </>
      ) : null}
    </div>
  );
}

function LaboratoryTab({ consultation, canManage }: { consultation: Consultation; canManage: boolean }) {
  const [existing, setExisting] = useState<LabOrder[]>([]);
  const [testQuery, setTestQuery] = useState("");
  const [matches, setMatches] = useState<LaboratoryTest[]>([]);
  const [tests, setTests] = useState<LaboratoryTest[]>([]);
  const [priority, setPriority] = useState<LabOrder["priority"]>("Routine");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [sending, setSending] = useState(false);

  const loadExisting = useCallback(async () => {
    try {
      setExisting(await consultationService.listLabOrders(consultation.id));
    } catch (err) {
      toast.error(opdApiErrorMessage(err, "Unable to load lab orders."));
    }
  }, [consultation.id]);

  useEffect(() => {
    void loadExisting();
    setTests([]);
    setTestQuery("");
    setMatches([]);
    setClinicalNotes("");
    setPriority("Routine");
  }, [loadExisting]);

  useEffect(() => {
    if (!testQuery.trim()) {
      setMatches([]);
      return;
    }
    const timer = setTimeout(() => {
      void consultationService.searchLabTests(testQuery).then(setMatches).catch(() => setMatches([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [testQuery]);

  function addTest(test: LaboratoryTest) {
    if (tests.some((item) => item.id === test.id)) return;
    setTests((current) => [...current, test]);
    setTestQuery("");
  }

  async function send() {
    if (!tests.length) {
      toast.error("Add at least one lab test.");
      return;
    }
    setSending(true);
    try {
      await consultationService.createLabOrder(consultation.id, {
        priority,
        clinicalNotes: clinicalNotes.trim() || undefined,
        tests: tests.map((test) => ({ id: test.id, code: test.code, name: test.name })),
      });
      toast.success("Lab order sent.");
      setTests([]);
      setClinicalNotes("");
      await loadExisting();
    } catch (err) {
      toast.error(opdApiErrorMessage(err, "Unable to create lab order."));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      {existing.length ? (
        <div className="space-y-2">
          {existing.map((order) => (
            <div key={order.id} className="rounded border border-outline-variant p-3">
              <div className="flex justify-between">
                <p className="font-medium">{order.orderNo} • {order.priority} • {order.status}</p>
              </div>
              <p className="font-body-sm">{order.tests.join(", ")}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="font-body-md text-body-md text-on-surface-variant">No lab orders on this visit yet.</p>
      )}

      {canManage ? (
        <>
          <label className="block font-label-md text-label-md">
            Priority
            <Select className="mt-1" value={priority} onChange={(e) => setPriority(e.target.value as LabOrder["priority"])}>
              <option value="Routine">Routine</option>
              <option value="Urgent">Urgent</option>
              <option value="STAT">STAT</option>
            </Select>
          </label>
          <div className="relative">
            <Icon name="search" className="absolute left-3 top-2.5 text-on-surface-variant" />
            <input
              className="h-10 w-full rounded border border-outline-variant pl-10 pr-3"
              value={testQuery}
              placeholder="Search lab tests..."
              onChange={(e) => setTestQuery(e.target.value)}
            />
          </div>
          {matches
            .filter((test) => !tests.some((item) => item.id === test.id))
            .map((test) => (
              <button
                key={test.id}
                className="mr-2 rounded-full bg-secondary-fixed px-3 py-1 font-body-sm text-on-secondary-fixed"
                onClick={() => addTest(test)}
              >
                {test.code} — {test.name}
              </button>
            ))}
          <div className="flex flex-wrap gap-2">
            {tests.map((test) => (
              <span key={test.id} className="rounded-full bg-secondary-fixed px-3 py-1 font-body-sm text-on-secondary-fixed">
                {test.name}
                <button className="ml-2" onClick={() => setTests((rows) => rows.filter((item) => item.id !== test.id))}>
                  ×
                </button>
              </span>
            ))}
          </div>
          <label className="block font-label-md text-label-md">Clinical notes</label>
          <Textarea value={clinicalNotes} onChange={(e) => setClinicalNotes(e.target.value)} className="h-16" placeholder="Indication for tests..." />
          <Button disabled={sending || !tests.length} onClick={() => void send()}>
            {sending ? "Sending…" : "Send lab request"}
          </Button>
        </>
      ) : null}
    </div>
  );
}
