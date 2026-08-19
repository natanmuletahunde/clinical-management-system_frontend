"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { patientService } from "@/services/patient.service";

const schema = z.object({
  firstName: z.string().min(1, "Required"),
  middleName: z.string().optional(),
  lastName: z.string().min(1, "Required"),
  dateOfBirth: z.string().min(1, "Required"),
  gender: z.enum(["Female", "Male", "Other"]),
  nationalId: z.string().optional(),
  occupation: z.string().optional(),
  bloodGroup: z.string().optional(),
  allergies: z.string().optional(),
  chronicConditions: z.string().optional(),
  phone: z.string().min(7, "Required"),
  email: z.string().email().optional().or(z.literal("")),
  emergencyContact: z.string().optional(),
  address: z.string().optional(),
  kinName: z.string().min(1, "Required"),
  kinRelationship: z.string().min(1, "Required"),
  kinPhone: z.string().min(7, "Required"),
  kinAddress: z.string().optional(),
  insuranceProvider: z.string().optional(),
  policyNumber: z.string().optional(),
  groupNumber: z.string().optional(),
  insuranceExpiry: z.string().optional(),
  bloodPressure: z.string().optional(),
  heartRate: z.string().optional(),
  temperature: z.string().optional(),
  spo2: z.string().optional(),
  weightKg: z.string().optional(),
  heightCm: z.string().optional(),
});

type Values = z.infer<typeof schema>;
const steps = [
  { id: 0, label: "Personal Details" },
  { id: 1, label: "Contact Info" },
  { id: 2, label: "Next of Kin" },
  { id: 3, label: "Insurance" },
  { id: 4, label: "Initial Vitals" },
];

export default function RegisterPatientPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { firstName: "", lastName: "", dateOfBirth: "", gender: undefined, phone: "", kinName: "", kinRelationship: "", kinPhone: "" },
  });

  const nextLabel = useMemo(() => (step < 4 ? `Next: ${steps[step + 1].label}` : "Complete Registration"), [step]);

  async function submit(values: Values, goTriage = false, force = false) {
    try {
      const age = values.dateOfBirth ? Math.floor((Date.now() - new Date(values.dateOfBirth).getTime()) / 3.15576e10) : 0;
      const patient = await patientService.create({
        firstName: values.firstName,
        middleName: values.middleName,
        lastName: values.lastName,
        dateOfBirth: values.dateOfBirth,
        age,
        gender: values.gender,
        nationalId: values.nationalId,
        occupation: values.occupation,
        phone: values.phone,
        email: values.email,
        address: values.address,
        bloodGroup: values.bloodGroup || undefined,
        allergies: values.allergies ? values.allergies.split(",").map((a) => a.trim()).filter(Boolean) : [],
        chronicConditions: values.chronicConditions,
        nextOfKin: { name: values.kinName, relationship: values.kinRelationship, phone: values.kinPhone, address: values.kinAddress },
        insurance: { provider: values.insuranceProvider, policyNumber: values.policyNumber, groupNumber: values.groupNumber, expirationDate: values.insuranceExpiry },
        status: "Active",
        initialVitals: {
          bloodPressure: values.bloodPressure || undefined,
          heartRate: values.heartRate ? Number(values.heartRate) : undefined,
          temperature: values.temperature ? Number(values.temperature) : undefined,
          spo2: values.spo2 ? Number(values.spo2) : undefined,
          weightKg: values.weightKg ? Number(values.weightKg) : undefined,
          heightCm: values.heightCm ? Number(values.heightCm) : undefined,
        },
      }, force);
      toast.success("Patient registered");
      router.push(goTriage ? `/triage?patientId=${patient.id}` : `/patients/${patient.id}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to register patient";
      if (message === "409_CONFLICT") {
        const confirmForce = window.confirm("A patient with this name and phone already exists. Register anyway?");
        if (confirmForce) {
          await submit(values, goTriage, true);
        }
      } else {
        toast.error(message);
      }
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2 font-body-sm text-body-sm text-on-surface-variant">
            <button onClick={() => router.push("/patients")} className="hover:text-secondary">Patients</button>
            <Icon name="chevron_right" className="text-[16px]" />
            <span className="font-medium text-on-surface">Register New Patient</span>
          </div>
          <h2 className="font-headline-lg text-headline-lg font-semibold tracking-tight text-on-surface">Patient Registration</h2>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => router.push("/patients")}>Cancel</Button>
          <Button variant="secondary" onClick={form.handleSubmit((v) => submit(v, false))}>Save & Close</Button>
          <Button onClick={form.handleSubmit((v) => submit(v, true))}>Save & Triage</Button>
        </div>
      </div>
      <div className="flex flex-1 flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest shadow-sm">
        <div className="flex shrink-0 flex-wrap border-b border-outline-variant bg-surface-bright px-2 sm:px-6">
          {steps.map((s) => (
            <button key={s.id} onClick={() => setStep(s.id)} className={cn("flex items-center gap-2 px-4 py-4 font-label-md text-label-md", step === s.id ? "border-b-2 border-secondary font-bold text-secondary" : "text-on-surface-variant")}>
              <span className={cn("flex h-5 w-5 items-center justify-center rounded-full text-[10px]", step === s.id ? "bg-secondary text-on-secondary" : "border border-outline-variant")}>{s.id + 1}</span>
              {s.label}
            </button>
          ))}
        </div>
        <form className="flex-1 overflow-y-auto p-6 md:p-8" onSubmit={form.handleSubmit((v) => submit(v, false))}>
          {step === 0 && (
            <div className="grid grid-cols-12 gap-x-6 gap-y-8">
              <div className="col-span-12 border-b border-surface-variant pb-2">
                <h3 className="font-headline-md text-headline-md">Basic Information</h3>
                <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">Provide the patient&apos;s primary identification details.</p>
              </div>
              <Field label="First Name" required className="col-span-12 md:col-span-4" error={form.formState.errors.firstName?.message}><Input placeholder="e.g. Jane" {...form.register("firstName")} /></Field>
              <Field label="Middle Name" className="col-span-12 md:col-span-4"><Input placeholder="Optional" {...form.register("middleName")} /></Field>
              <Field label="Last Name" required className="col-span-12 md:col-span-4" error={form.formState.errors.lastName?.message}><Input placeholder="e.g. Doe" {...form.register("lastName")} /></Field>
              <Field label="Date of Birth" required className="col-span-6 md:col-span-3" error={form.formState.errors.dateOfBirth?.message}><Input type="date" {...form.register("dateOfBirth")} /></Field>
              <Field label="Gender" required className="col-span-6 md:col-span-3" error={form.formState.errors.gender?.message}>
                <Select {...form.register("gender")}><option value="">Select Gender</option><option>Female</option><option>Male</option><option>Other</option></Select>
              </Field>
              <Field label="National ID / SSN" className="col-span-6 md:col-span-3"><Input placeholder="XXX-XX-XXXX" {...form.register("nationalId")} /></Field>
              <Field label="Occupation" className="col-span-6 md:col-span-3"><Input placeholder="e.g. Teacher" {...form.register("occupation")} /></Field>
              <div className="col-span-12 mt-4 border-b border-surface-variant pb-2">
                <h3 className="font-headline-md text-headline-md">Medical Baseline</h3>
              </div>
              <Field label="Blood Group" className="col-span-12 md:col-span-3">
                <Select {...form.register("bloodGroup")}><option value="">Select Type</option>{["A+","A-","B+","B-","O+","O-","AB+","AB-","Unknown"].map((g) => <option key={g}>{g}</option>)}</Select>
              </Field>
              <Field label="Known Allergies" className="col-span-12 md:col-span-9"><Input placeholder="e.g. Penicillin, Peanuts" {...form.register("allergies")} /></Field>
              <Field label="Pre-existing Chronic Conditions" className="col-span-12"><Textarea {...form.register("chronicConditions")} /></Field>
            </div>
          )}
          {step === 1 && (
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-12 border-b border-surface-variant pb-2"><h3 className="font-headline-md text-headline-md">Contact Information</h3></div>
              <Field label="Primary Phone" required className="col-span-12 md:col-span-6" error={form.formState.errors.phone?.message}><Input type="tel" {...form.register("phone")} /></Field>
              <Field label="Email" className="col-span-12 md:col-span-6"><Input type="email" {...form.register("email")} /></Field>
              <Field label="Emergency Contact" className="col-span-12 md:col-span-6"><Input {...form.register("emergencyContact")} /></Field>
              <Field label="Residential Address" className="col-span-12"><Textarea {...form.register("address")} /></Field>
            </div>
          )}
          {step === 2 && (
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-12 border-b border-surface-variant pb-2"><h3 className="font-headline-md text-headline-md">Next of Kin</h3></div>
              <Field label="Name" required className="col-span-12 md:col-span-6" error={form.formState.errors.kinName?.message}><Input {...form.register("kinName")} /></Field>
              <Field label="Relationship" required className="col-span-12 md:col-span-6" error={form.formState.errors.kinRelationship?.message}><Input {...form.register("kinRelationship")} /></Field>
              <Field label="Phone" required className="col-span-12 md:col-span-6" error={form.formState.errors.kinPhone?.message}><Input type="tel" {...form.register("kinPhone")} /></Field>
              <Field label="Address" className="col-span-12"><Textarea {...form.register("kinAddress")} /></Field>
            </div>
          )}
          {step === 3 && (
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-12 border-b border-surface-variant pb-2"><h3 className="font-headline-md text-headline-md">Insurance Details</h3></div>
              <Field label="Provider Name" className="col-span-12 md:col-span-6"><Input {...form.register("insuranceProvider")} /></Field>
              <Field label="Policy Number" className="col-span-12 md:col-span-6"><Input {...form.register("policyNumber")} /></Field>
              <Field label="Group Number" className="col-span-12 md:col-span-6"><Input {...form.register("groupNumber")} /></Field>
              <Field label="Expiration Date" className="col-span-12 md:col-span-6"><Input type="date" {...form.register("insuranceExpiry")} /></Field>
            </div>
          )}
          {step === 4 && (
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-12 border-b border-surface-variant pb-2"><h3 className="font-headline-md text-headline-md">Initial Vitals</h3></div>
              <Field label="BP (mmHg)" className="col-span-6 md:col-span-4"><Input placeholder="120/80" {...form.register("bloodPressure")} /></Field>
              <Field label="Heart Rate (bpm)" className="col-span-6 md:col-span-4"><Input type="number" {...form.register("heartRate")} /></Field>
              <Field label="Temperature (°C)" className="col-span-6 md:col-span-4"><Input {...form.register("temperature")} /></Field>
              <Field label="SpO2 (%)" className="col-span-6 md:col-span-4"><Input {...form.register("spo2")} /></Field>
              <Field label="Weight (kg)" className="col-span-6 md:col-span-4"><Input {...form.register("weightKg")} /></Field>
              <Field label="Height (cm)" className="col-span-6 md:col-span-4"><Input {...form.register("heightCm")} /></Field>
            </div>
          )}
          <div className="mt-8 flex justify-end">
            {step > 0 ? <Button type="button" variant="outline" className="mr-auto" onClick={() => setStep(step - 1)}>Back</Button> : null}
            {step < 4 ? (
              <Button type="button" onClick={() => setStep(step + 1)}>
                {nextLabel} <Icon name="arrow_forward" className="text-[18px]" />
              </Button>
            ) : (
              <Button type="submit" disabled={form.formState.isSubmitting}>Complete Registration</Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
