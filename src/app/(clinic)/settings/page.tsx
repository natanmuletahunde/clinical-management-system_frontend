"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { clinic } from "@/data/mock-db";

const tabs = ["Clinic Information", "Departments", "System Preferences", "Security & Access", "Integrations"];

export default function SettingsPage() {
  const [tab, setTab] = useState("Clinic Information");
  const [name, setName] = useState(clinic.name);
  const [compact, setCompact] = useState(true);
  const [lock, setLock] = useState(true);

  return (
    <div>
      <div className="mb-1 font-body-sm text-on-surface-variant">Admin &gt; System Configuration</div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-display text-primary">System Configuration</h2>
          <p className="font-body-md text-on-surface-variant">Manage global clinic parameters, departments, and operational preferences.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">Discard Changes</Button>
          <Button onClick={() => toast.success("Configuration saved")}><Icon name="save" /> Save Configuration</Button>
        </div>
      </div>
      <div className="grid grid-cols-12 gap-4">
        <nav className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest p-2 md:col-span-3">
          {tabs.map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`mb-1 flex w-full items-center gap-2 rounded px-3 py-2 text-left ${tab === t ? "bg-secondary-fixed text-secondary" : "text-on-surface-variant"}`}>
              <Icon name="settings" className="text-[18px]" /> {t}
            </button>
          ))}
        </nav>
        <div className="col-span-12 space-y-4 md:col-span-9">
          {tab === "Clinic Information" && (
            <>
              <section className="rounded-lg border border-outline-variant bg-surface-container-lowest p-5">
                <h3 className="mb-4 flex items-center gap-2 font-headline-md text-primary"><Icon name="local_hospital" className="text-secondary" /> Clinic Profile</h3>
                <Field label="Clinic Name" required><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <Field label="Registration Number"><Input defaultValue={clinic.registrationNumber} /></Field>
                  <Field label="Primary Contact"><Input defaultValue={clinic.phone} /></Field>
                </div>
                <Field className="mt-4" label="Registered Address"><Input defaultValue={clinic.address} /></Field>
              </section>
              <div className="grid gap-4 md:grid-cols-2">
                <section className="rounded-lg border bg-surface-container-lowest p-5">
                  <h3 className="mb-4 flex items-center gap-2 font-headline-md"><Icon name="public" className="text-secondary" /> Regional Defaults</h3>
                  <Field label="Timezone"><select className="h-10 w-full rounded border px-3" defaultValue={clinic.timezone}><option>{clinic.timezone}</option></select></Field>
                  <Field className="mt-3" label="Currency"><select className="h-10 w-full rounded border px-3"><option>{clinic.currency}</option></select></Field>
                </section>
                <section className="rounded-lg border bg-surface-container-lowest p-5">
                  <h3 className="mb-4 flex items-center gap-2 font-headline-md"><Icon name="tune" className="text-secondary" /> Interface Settings</h3>
                  <label className="mb-4 flex items-center justify-between"><span><span className="block font-medium">Compact Table Rows</span><span className="text-body-sm text-on-surface-variant">Increases data density on lists</span></span><input type="checkbox" checked={compact} onChange={(e) => setCompact(e.target.checked)} /></label>
                  <label className="flex items-center justify-between"><span><span className="block font-medium">Auto-lock Session</span><span className="text-body-sm text-on-surface-variant">After 15 mins of inactivity</span></span><input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} /></label>
                </section>
              </div>
            </>
          )}
          {tab !== "Clinic Information" && <div className="rounded-lg border bg-surface-container-lowest p-8 font-body-md text-on-surface-variant">{tab} settings will be connected to the NestJS administration API.</div>}
        </div>
      </div>
    </div>
  );
}
