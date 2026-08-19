"use client";

import { auditLogs } from "@/data/mock-db";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { PageHeader, Pagination } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";

export default function AuditPage() {
  return (
    <div>
      <div className="mb-1 font-body-sm text-on-surface-variant">Admin &gt; Security & Audit</div>
      <PageHeader title="Security & Audit Logs" description="Monitor system activity and configure security policies (HIPAA/SOC2 Compliant)." actions={
        <>
          <Button variant="outline"><Icon name="download" /> Export Log</Button>
          <Button variant="black"><Icon name="settings" /> Security Settings</Button>
        </>
      } />
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 space-y-4 md:col-span-4">
          <section className="rounded-lg border border-outline-variant bg-surface-container-lowest p-5">
            <h3 className="mb-3 flex items-center gap-2 font-headline-md"><Icon name="shield" /> System Health</h3>
            <div className="mb-4 flex items-center gap-3">
              <Icon name="verified_user" className="text-4xl text-on-tertiary-container" />
              <div><p className="font-headline-md text-on-tertiary-container">Secure</p><p className="text-body-sm text-on-surface-variant">All protocols active</p></div>
            </div>
            <p className="flex justify-between border-t py-2 font-body-sm">Encryption (In Transit) <StatusBadge tone="success">TLS 1.3</StatusBadge></p>
            <p className="flex justify-between border-t py-2 font-body-sm">Encryption (At Rest) <StatusBadge tone="success">AES-256</StatusBadge></p>
            <p className="flex justify-between border-t py-2 font-body-sm">Last Penetration Test <span>14 Days Ago</span></p>
          </section>
          <section className="rounded-lg border bg-surface-container-lowest p-5">
            <h3 className="mb-3 font-headline-md">Enforced Policies</h3>
            <div className="space-y-3">
              <p className="flex gap-2 font-body-sm"><Icon name="password" className="text-secondary" /><span><strong>Password Complexity</strong><br />12+ characters, rotation every 90 days.</span></p>
              <p className="flex gap-2 font-body-sm"><Icon name="timer" className="text-secondary" /><span><strong>Session Timeout</strong><br />15-minute auto-logout.</span></p>
              <p className="flex gap-2 font-body-sm"><Icon name="phonelink_lock" className="text-secondary" /><span><strong>2FA Requirement</strong><br />Mandatory multi-factor authentication.</span></p>
            </div>
          </section>
        </div>
        <section className="col-span-12 rounded-lg border bg-surface-container-lowest md:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 p-4">
            <h3 className="font-headline-md">Recent Audit Events</h3>
            <div className="flex gap-2">
              <select className="rounded border px-3 py-2"><option>All Event Types</option></select>
              <select className="rounded border px-3 py-2"><option>Last 24 Hours</option></select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-y bg-surface-container-low"><tr>{["Timestamp","User ID","Event Type","Resource / Detail","IP Address"].map((h) => <th key={h} className="p-3 font-label-md">{h}</th>)}</tr></thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id} className={cn("border-b", log.severity === "critical" && "bg-error-container/50")}>
                    <td className="p-3 font-tabular-nums">{log.timestamp}</td>
                    <td className="p-3">{log.userId} ({log.userName})</td>
                    <td className="p-3">{log.eventType}</td>
                    <td className="p-3">{log.resource}</td>
                    <td className="p-3 font-tabular-nums">{log.ipAddress}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={1} pageCount={3} total={1245} pageSize={7} onPage={() => undefined} />
        </section>
      </div>
    </div>
  );
}
