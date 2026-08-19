"use client";

import { PageHeader } from "@/components/shared/page-header";

const schedule = [
  { doctor: "Dr. Cameron Williamson", department: "Cardiology", days: "Mon–Fri", hours: "09:00 – 13:00", slots: "20 min" },
  { doctor: "Dr. Esther Howard", department: "Neurology", days: "Tue / Thu", hours: "10:00 – 16:00", slots: "30 min" },
  { doctor: "Dr. Kristin Watson", department: "Pediatrics", days: "Mon–Wed", hours: "08:30 – 12:30", slots: "15 min" },
];

export default function SchedulePage() {
  return (
    <div>
      <PageHeader title="Doctor Schedule" description="Availability windows. Appointments are booked inside these slots." />
      <div className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest">
        <table className="w-full text-left">
          <thead className="border-b bg-surface-container-low"><tr>{["Doctor","Department","Days","Hours","Slot length"].map((h) => <th key={h} className="p-3 font-label-md">{h}</th>)}</tr></thead>
          <tbody>
            {schedule.map((row) => (
              <tr key={row.doctor} className="border-b">
                <td className="p-3 font-medium">{row.doctor}</td>
                <td className="p-3">{row.department}</td>
                <td className="p-3">{row.days}</td>
                <td className="p-3 font-tabular-nums">{row.hours}</td>
                <td className="p-3">{row.slots}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
