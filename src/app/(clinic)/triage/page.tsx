"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { PageHeader } from "@/components/shared/page-header";
import { patients } from "@/data/mock-db";
import { triageService } from "@/services/clinical.service";
import { appointmentService, type Doctor } from "@/services/appointment.service";
import { queueService } from "@/services/queue.service";
import { careCourseService } from "@/services/care-course.service";
import { useSearchParams } from "next/navigation";

const schema = z.object({
  patientId: z.string().min(1),
  doctorId: z.string().optional(),
  reasonForVisit: z.string().min(3, "Required"),
  systolic: z.string().optional(),
  diastolic: z.string().optional(),
  heartRate: z.string().optional(),
  temperature: z.string().optional(),
  spo2: z.string().optional(),
  weightKg: z.string().optional(),
  heightCm: z.string().optional(),
  painScore: z.string().optional(),
  allergies: z.string().optional(),
  pregnancyStatus: z.enum(["Yes", "No", "N/A"]),
  priority: z.enum(["Emergency", "Urgent", "Standard", "Non-urgent"]),
  nurseRemarks: z.string().optional(),
  startNDayCourse: z.coerce.boolean().default(true),
  courseDurationDays: z.preprocess((v) => Number(v), z.number().int().min(1).max(365)).default(40),
  medicationName: z.string().min(2).default("Amoxicillin 500mg"),
});

export default function TriagePage() {
  const searchParams = useSearchParams();
  const patientIdParam = searchParams.get("patientId");
  const followUpIdParam = searchParams.get("followUpId");
  const queueIdParam = searchParams.get("queueId");

  const initialPatientId = patientIdParam ?? (patients[0] ? String(patients[0].id) : "");

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      patientId: initialPatientId,
      doctorId: "",
      reasonForVisit: "",
      pregnancyStatus: "N/A" as const,
      priority: "Standard" as const,
      startNDayCourse: true,
      courseDurationDays: 40,
      medicationName: "Amoxicillin 500mg",
    },
  });

  const [done, setDone] = useState(false);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const watch = form.watch();

  useEffect(() => {
    appointmentService.getDoctors().then(setDoctors).catch(() => setDoctors([]));
  }, []);

  useEffect(() => {
    if (patientIdParam && patientIdParam !== form.getValues("patientId")) {
      form.setValue("patientId", patientIdParam);
    }
    // If this triage was opened for a scheduled follow-up, we should not (re)start a new course.
    if (followUpIdParam) form.setValue("startNDayCourse", false);
  }, [patientIdParam, followUpIdParam, form]);

  const bmi = useMemo(() => {
    const w = Number(watch.weightKg);
    const h = Number(watch.heightCm);
    if (!w || !h) return "";
    return (w / ((h / 100) ** 2)).toFixed(1);
  }, [watch.weightKg, watch.heightCm]);

  return (
    <div>
      <PageHeader title="Triage" description="Record vitals and assign OPD priority. Completed patients move into the appropriate queue." />
      <form
        className="rounded-lg border border-outline-variant bg-surface-container-lowest p-6 shadow-sm"
        onSubmit={form.handleSubmit(async (values) => {
          const patient = patients.find((p) => p.id === values.patientId)!;
          await triageService.create({
            visitId: `v-${Date.now()}`,
            patientId: patient.id,
            patientName: patient.fullName,
            reasonForVisit: values.reasonForVisit,
            vitals: {
              bloodPressure: values.systolic && values.diastolic ? `${values.systolic}/${values.diastolic}` : undefined,
              heartRate: Number(values.heartRate) || undefined,
              temperature: Number(values.temperature) || undefined,
              spo2: Number(values.spo2) || undefined,
              weightKg: Number(values.weightKg) || undefined,
              heightCm: Number(values.heightCm) || undefined,
              bmi: bmi ? Number(bmi) : undefined,
              painScore: Number(values.painScore) || undefined,
            },
            allergies: values.allergies ? values.allergies.split(",").map((a) => a.trim()) : patient.allergies,
            pregnancyStatus: values.pregnancyStatus,
            priority: values.priority,
            nurseRemarks: values.nurseRemarks,
          });

          // If the patient came from Queue, close that triage ticket.
          if (queueIdParam) {
            await queueService.complete(queueIdParam);
          }

          if (followUpIdParam) {
            await careCourseService.completeFollowUp(followUpIdParam);
            setDone(true);
            toast.success("Follow-up completed. Medication updated and patient routed to OPD queue.");
            return;
          }

          // Initial triage: optionally start the repeating N-day course.
          if (values.startNDayCourse) {
            await careCourseService.startCourse({
              patientId: patient.id,
              durationDays: values.courseDurationDays,
              medicationName: values.medicationName,
            });
          }

          // Route initial triage completion into OPD queue.
          // doctorId is optional: if omitted, backend assigns a doctor in this department.
          const dept = patient.department ?? "Cardiology";
          await queueService.addTickets([
            {
              patientId: String(patient.id),
              department: dept,
              service: `${dept} OPD`,
              priority: values.priority === "Emergency" ? "Emergency" : values.priority === "Urgent" ? "Urgent" : "Standard",
              ...(values.doctorId ? { doctorId: String(values.doctorId) } : {}),
            },
          ]);

          setDone(true);
          toast.success("Triage completed. Patient routed to OPD queue (and follow-ups scheduled if enabled).");
        })}
      >
        <div className="grid grid-cols-12 gap-6">
          <Field label="Patient" required className="col-span-12 md:col-span-6">
            <Select {...form.register("patientId")}>{patients.map((p) => <option key={p.id} value={p.id}>{p.fullName} • {p.mrn}</option>)}</Select>
          </Field>
          <Field label="Triage Priority" required className="col-span-12 md:col-span-6">
            <Select {...form.register("priority")}><option>Emergency</option><option>Urgent</option><option>Standard</option><option>Non-urgent</option></Select>
          </Field>
          <Field label="Assign OPD doctor" className="col-span-12 md:col-span-6">
            <Select {...form.register("doctorId")}>
              <option value="">Auto-assign (backend)</option>
              {doctors.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {d.fullName || d.name}{d.department ? ` • ${d.department}` : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Reason for Visit" required className="col-span-12" error={form.formState.errors.reasonForVisit?.message}>
            <Textarea {...form.register("reasonForVisit")} />
          </Field>
          <Field label="Systolic" className="col-span-6 md:col-span-2"><Input placeholder="120" {...form.register("systolic")} /></Field>
          <Field label="Diastolic" className="col-span-6 md:col-span-2"><Input placeholder="80" {...form.register("diastolic")} /></Field>
          <Field label="Heart Rate" className="col-span-6 md:col-span-2"><Input {...form.register("heartRate")} /></Field>
          <Field label="Temperature" className="col-span-6 md:col-span-2"><Input {...form.register("temperature")} /></Field>
          <Field label="SpO2" className="col-span-6 md:col-span-2"><Input {...form.register("spo2")} /></Field>
          <Field label="Pain Score" className="col-span-6 md:col-span-2"><Input {...form.register("painScore")} /></Field>
          <Field label="Weight (kg)" className="col-span-6 md:col-span-3"><Input {...form.register("weightKg")} /></Field>
          <Field label="Height (cm)" className="col-span-6 md:col-span-3"><Input {...form.register("heightCm")} /></Field>
          <Field label="BMI" className="col-span-6 md:col-span-3"><Input readOnly value={bmi} /></Field>
          <Field label="Pregnancy Status" className="col-span-6 md:col-span-3"><Select {...form.register("pregnancyStatus")}><option>N/A</option><option>Yes</option><option>No</option></Select></Field>
          <Field label="Allergies" className="col-span-12"><Input placeholder="Separate by comma" {...form.register("allergies")} /></Field>
          <Field label="Nurse Remarks" className="col-span-12"><Textarea {...form.register("nurseRemarks")} /></Field>

          {followUpIdParam ? null : (
            <>
              <div className="col-span-12 mt-2 flex items-center justify-between gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-4">
                <div>
                  <p className="font-label-md text-label-md text-on-surface">Start N-day follow-up course</p>
                  <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">Creates daily triage visits and per-visit prescriptions.</p>
                </div>
                <input
                  type="checkbox"
                  className="h-5 w-5 rounded border-outline-variant accent-secondary"
                  {...form.register("startNDayCourse")}
                  defaultChecked
                />
              </div>
              <Field label="Course duration (N days)" className="col-span-12 md:col-span-6">
                <Input type="number" min={1} max={365} {...form.register("courseDurationDays")} />
              </Field>
              <Field label="Medication name (per follow-up)" className="col-span-12 md:col-span-6">
                <Input {...form.register("medicationName")} />
              </Field>
            </>
          )}
        </div>
        <div className="mt-6 flex items-center justify-between">
          {done ? <p className="font-body-md text-body-md text-on-tertiary-container">Patient moved into the OPD queue.</p> : <span />}
          <Button type="submit" disabled={form.formState.isSubmitting}>Complete Triage</Button>
        </div>
      </form>
    </div>
  );
}
