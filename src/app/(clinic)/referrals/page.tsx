"use client";

import { referrals } from "@/data/mock-db";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, appointmentTone } from "@/components/ui/status-badge";

export default function ReferralsPage() {
  return (
    <div>
      <PageHeader title="Referrals" description="Track internal and specialist referrals across the clinic workflow." />
      <div className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest">
        <table className="w-full text-left">
          <thead className="border-b bg-surface-container-low"><tr>{["Patient","From","To","Reason","Status"].map((h) => <th key={h} className="p-3 font-label-md">{h}</th>)}</tr></thead>
          <tbody>
            {referrals.map((r) => (
              <tr key={r.id} className="border-b">
                <td className="p-3">{r.patientName}</td>
                <td className="p-3">{r.fromDoctor}</td>
                <td className="p-3">{r.toDepartment}</td>
                <td className="p-3">{r.reason}</td>
                <td className="p-3"><StatusBadge tone={appointmentTone(r.status)}>{r.status}</StatusBadge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
