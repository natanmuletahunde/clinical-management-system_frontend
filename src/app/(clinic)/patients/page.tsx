"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "@/components/shared/page-header";
import { DEPARTMENTS } from "@/constants/nav";
import { initials } from "@/lib/utils";
import { patientService } from "@/services/patient.service";
import type { Paginated, Patient } from "@/types";

export default function PatientsPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("All Departments");
  const [status, setStatus] = useState("All Status");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paginated<Patient> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    try {
      setLoading(true);
      setError("");
      setResult(await patientService.list({ page, query, department, status }));
    } catch {
      setError("Unable to load patients. Try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [page, query, department, status]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Patient List"
        description="Manage and view all registered patients."
        actions={
          <>
            <Button variant="outline">
              <Icon name="download" className="text-[18px]" /> Export <Icon name="arrow_drop_down" className="text-[18px]" />
            </Button>
            <Button onClick={() => router.push("/patients/register")}>
              <Icon name="person_add" className="text-[18px]" /> Register New Patient
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
        <div className="min-w-[200px] flex-1">
          <label className="mb-1 block font-label-md text-label-md text-on-surface-variant">Search</label>
          <div className="relative">
            <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant" />
            <input className="w-full rounded-lg border border-outline-variant bg-surface-container-low py-2 pl-9 pr-3 text-body-md" placeholder="MRN, Name, Phone..." value={query} onChange={(e) => { setPage(1); setQuery(e.target.value); }} />
          </div>
        </div>
        <div className="w-48">
          <label className="mb-1 block font-label-md text-label-md text-on-surface-variant">Department</label>
          <select className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2" value={department} onChange={(e) => setDepartment(e.target.value)}>
            <option>All Departments</option>
            {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <div className="w-40">
          <label className="mb-1 block font-label-md text-label-md text-on-surface-variant">Status</label>
          <select className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>All Status</option>
            <option>Active</option>
            <option>Discharged</option>
          </select>
        </div>
        <div className="w-48">
          <label className="mb-1 block font-label-md text-label-md text-on-surface-variant">Date Range</label>
          <input type="date" className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2" />
        </div>
        <button className="flex items-center gap-2 rounded-lg px-4 py-2 font-label-md text-label-md text-secondary">
          <Icon name="filter_list" className="text-[18px]" /> More Filters
        </button>
      </div>
      <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : !result?.data?.length ? <EmptyState title="No patients found." description="Try a different search or register a new patient." /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface-container-low">
                    {["Patient ID (MRN)", "Full Name", "Age / Sex", "Contact", "Last Visit", "Action"].map((h) => (
                      <th key={h} className="p-3 font-label-md text-label-md font-semibold text-on-surface-variant last:text-right">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/50">
                  {result.data.map((p) => (
                    <tr key={p.id} className="group hover:bg-surface-container-low">
                      <td className="p-3 font-tabular-nums text-tabular-nums">{p.mrn}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-3 font-medium text-on-surface">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-fixed font-label-md text-on-primary-fixed">{initials(p.fullName)}</div>
                          {p.fullName}
                        </div>
                      </td>
                      <td className="p-3 text-on-surface-variant">{p.age} / {p.gender[0]}</td>
                      <td className="p-3 font-tabular-nums text-on-surface-variant">{p.phone}</td>
                      <td className="p-3 text-on-surface-variant">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-tertiary-container" />
                          {p.lastVisit ?? "—"}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex justify-end gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                          <Link href={`/patients/${p.id}`} className="rounded-md p-1.5 text-on-surface-variant hover:bg-secondary-fixed hover:text-secondary" title="View Chart"><Icon name="visibility" className="text-[20px]" /></Link>
                          <Link href={`/patients/${p.id}`} className="rounded-md p-1.5 text-on-surface-variant hover:bg-secondary-fixed hover:text-secondary"><Icon name="edit" className="text-[20px]" /></Link>
                        </div>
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
    </div>
  );
}
