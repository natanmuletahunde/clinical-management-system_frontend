"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, Pagination } from "@/components/shared/page-header";
import { StatusBadge, appointmentTone } from "@/components/ui/status-badge";
import { users } from "@/data/mock-db";
import { initials } from "@/lib/utils";
import type { User } from "@/types";

export default function UsersPage() {
  const [tab, setTab] = useState("All Roles");
  const [selected, setSelected] = useState<User>(users[4] ?? users[0]);
  const filtered = users.filter((u) => {
    if (tab === "Clinical") return ["DOCTOR", "TRIAGE_NURSE", "LAB_STAFF", "PHARMACIST"].includes(u.role);
    if (tab === "Administrative") return !["DOCTOR", "TRIAGE_NURSE", "LAB_STAFF", "PHARMACIST"].includes(u.role);
    return true;
  });

  return (
    <div>
      <div className="mb-1 font-body-sm text-on-surface-variant">Admin &gt; User Management</div>
      <PageHeader title="Staff Roster" description="Manage clinic access, roles, and administrative privileges." actions={<Button variant="black">+ Add New User</Button>} />
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest xl:col-span-8">
          <div className="flex gap-2 p-4">
            {["All Roles", "Clinical", "Administrative"].map((t) => (
              <button key={t} onClick={() => setTab(t)} className={`rounded-full px-3 py-1 font-label-md ${tab === t ? "bg-secondary text-on-secondary" : "bg-surface-container text-on-surface-variant"}`}>{t}</button>
            ))}
          </div>
          <table className="w-full text-left">
            <thead className="border-y bg-surface-container-low"><tr>{["Staff Member","Role","Department","Status","Last Login"].map((h) => <th key={h} className="p-3 font-label-md">{h}</th>)}</tr></thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} onClick={() => setSelected(u)} className={`cursor-pointer border-b ${selected.id === u.id ? "bg-secondary-fixed/40" : ""}`}>
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-fixed">{initials(u.displayName)}</div>
                      <div><div className="font-medium">{u.displayName}</div><div className="text-body-sm text-on-surface-variant">ID: {u.employeeId}</div></div>
                    </div>
                  </td>
                  <td className="p-3">{u.title}</td>
                  <td className="p-3">{u.department}</td>
                  <td className="p-3"><StatusBadge tone={appointmentTone(u.status)}>{u.status}</StatusBadge></td>
                  <td className="p-3 font-body-sm">{u.lastLogin.slice(0,16).replace("T"," ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={1} pageCount={4} total={128} pageSize={4} onPage={() => undefined} />
        </div>
        <aside className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest p-5 xl:col-span-4">
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary-fixed text-headline-md">{initials(selected.displayName)}</div>
            <h2 className="mt-3 font-headline-md text-headline-md">{selected.displayName}</h2>
            <p className="text-on-surface-variant">{selected.title} • {selected.department}</p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 font-body-sm">
            <p>EMP ID: {selected.employeeId}</p>
            <p>AUTH LEVEL: {selected.role}</p>
          </div>
          <div className="mt-4">
            <div className="mb-2 flex justify-between"><h3 className="font-headline-md text-[16px]">Access Permissions</h3><button className="text-secondary">EDIT</button></div>
            <p className="font-label-md text-label-md text-on-surface-variant">CLINICAL RECORDS</p>
            <label className="mt-2 flex gap-2 font-body-sm"><input type="checkbox" defaultChecked /> View Patient Charts</label>
            <label className="mt-2 flex gap-2 font-body-sm"><input type="checkbox" defaultChecked /> Edit Clinical Notes</label>
            <label className="mt-2 flex gap-2 font-body-sm text-on-surface-variant"><input type="checkbox" disabled /> Delete Records (Admin Only)</label>
            <p className="mt-4 font-label-md text-label-md text-on-surface-variant">FINANCIAL & BILLING</p>
            <label className="mt-2 flex gap-2 font-body-sm"><input type="checkbox" /> View Billing Data</label>
            <label className="mt-2 flex gap-2 font-body-sm"><input type="checkbox" /> Process Payments</label>
          </div>
          <div className="mt-6 flex gap-2">
            <Button variant="danger" onClick={() => toast.message("User would be suspended after backend confirmation.")}>Suspend</Button>
            <Button variant="black" onClick={() => toast.success("Password reset sent")}>Reset PW</Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
