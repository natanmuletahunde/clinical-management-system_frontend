import { patients } from "@/data/mock-db";
import type { CareCourse, FollowUpVisit } from "@/types";
import { pharmacyService } from "@/services/clinical.service";
import { queueService } from "@/services/queue.service";
import { mockRequest } from "@/lib/api-client";

let careCourseStore: CareCourse[] = [];
let followUpStore: FollowUpVisit[] = [];

function addDaysIso(iso: string, days: number) {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

function createCareCourse(input: {
  patientId: string;
  durationDays: number;
  intervalDays: number;
  medicationName: string;
}) {
  const course: CareCourse = {
    id: `course-${Date.now()}`,
    patientId: input.patientId,
    patientName: patients.find((p) => p.id === input.patientId)?.fullName ?? "Unknown Patient",
    medicationName: input.medicationName,
    durationDays: input.durationDays,
    intervalDays: input.intervalDays,
    startedAt: new Date().toISOString(),
    status: "Active",
  };
  careCourseStore = [course, ...careCourseStore];
  return course;
}

export const careCourseService = {
  async startCourse(input: {
    patientId: string;
    durationDays: number;
    intervalDays?: number; // defaults to daily
    medicationName: string;
  }) {
    const intervalDays = Math.max(1, input.intervalDays ?? 1);
    const durationDays = Math.max(1, Math.floor(input.durationDays));

    const course = createCareCourse({
      patientId: input.patientId,
      durationDays,
      intervalDays,
      medicationName: input.medicationName,
    });

    const patient = patients.find((p) => p.id === input.patientId);
    if (!patient) throw new Error("Patient not found");

    // Follow-up visit day indexes: day 1..(durationDays-1). (Day 0 = current triage)
    const followUps: FollowUpVisit[] = [];
    const start = course.startedAt;

    for (let day = intervalDays; day < durationDays; day += intervalDays) {
      const idx = Math.floor(day / intervalDays);
      const scheduledAt = addDaysIso(start, day);

      followUps.push({
        id: `fu-${course.id}-${idx}`,
        careCourseId: course.id,
        patientId: patient.id,
        scheduledAt,
        status: "Scheduled",
      });
    }

    // Persist follow-ups + create triage queue tickets for each future visit.
    followUpStore = [...followUps, ...followUpStore];

    const tickets = followUps.map((fu) => ({
      patientId: String(fu.patientId),
      department: "Triage",
      service: "Triage",
      priority: "Standard" as const,
      careCourseId: course.id,
      followUpVisitId: fu.id,
      scheduledAt: fu.scheduledAt,
    }));

    await queueService.addTickets(tickets);
    return mockRequest(course, 400);
  },

  async completeFollowUp(followUpVisitId: string) {
    const fu = followUpStore.find((x) => x.id === followUpVisitId);
    if (!fu) throw new Error("Follow-up not found");
    if (fu.status === "Completed") return mockRequest(fu);

    const course = careCourseStore.find((c) => c.id === fu.careCourseId);
    if (!course) throw new Error("Care course not found");

    const patient = patients.find((p) => p.id === fu.patientId);
    if (!patient) throw new Error("Patient not found");

    // 1) Mark follow-up completed
    followUpStore = followUpStore.map((x) => (x.id === fu.id ? { ...x, status: "Completed", triageRecordId: x.triageRecordId } : x));

    // 2) Create a per-visit prescription (dispensing happens later in Pharmacy)
    const rx = await pharmacyService.createPrescription({
      patientId: patient.id,
      patientName: patient.fullName,
      mrn: patient.mrn,
      allergies: patient.allergies,
      department: patient.department ?? "General Practice",
      prescribedBy: "OPD Doctor",
      medicationName: course.medicationName,
      age: patient.age,
      gender: patient.gender,
    });

    followUpStore = followUpStore.map((x) => (x.id === fu.id ? { ...x, prescriptionId: rx.id } : x));

    // 3) Route back into OPD queue after the triage/assessment.
    const dept = patient.department ?? "Cardiology";

    await queueService.addTickets([
      {
        patientId: String(patient.id),
        department: dept,
        service: `${dept} OPD`,
        priority: "Standard",
      },
    ]);

    return mockRequest({ followUp: fu, prescriptionId: rx.id });
  },

  async listFollowUpsForCourse(courseId: string) {
    return mockRequest(followUpStore.filter((f) => f.careCourseId === courseId));
  },
};

