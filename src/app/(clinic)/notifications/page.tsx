"use client";

import { notifications } from "@/data/mock-db";
import { PageHeader } from "@/components/shared/page-header";

export default function NotificationsPage() {
  return (
    <div>
      <PageHeader title="Notifications" description="Clinic alerts, critical results, and operational messages." />
      <div className="space-y-3">
        {notifications.map((n) => (
          <div key={n.id} className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4">
            <p className="font-medium">{n.title}</p>
            <p className="font-body-sm text-on-surface-variant">{n.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
