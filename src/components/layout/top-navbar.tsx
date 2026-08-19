"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { notifications } from "@/data/mock-db";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

const searchPlaceholders: Record<string, string> = {
  "/dashboard": "Search patients, doctors...",
  "/patients": "Search patients, MRN...",
  "/appointments": "Search MediFlow CMS...",
  "/queue": "Search patients, tokens...",
  "/consultations": "Search patient, ID, or phone...",
  "/laboratory": "Search orders, patients...",
  "/pharmacy": "Search Patients or Prescriptions",
  "/billing": "Search patients, invoices...",
  "/inventory": "Search inventory...",
  "/reports": "Search reports...",
  "/users": "Search staff...",
  "/settings": "Search settings...",
  "/audit": "Search logs...",
};

export function TopNavbar({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, can } = useAuth();
  const [openNotes, setOpenNotes] = useState(false);
  const [openUser, setOpenUser] = useState(false);
  const placeholder = useMemo(() => {
    const match = Object.keys(searchPlaceholders).find((key) => pathname.startsWith(key));
    return searchPlaceholders[match ?? "/dashboard"];
  }, [pathname]);

  return (
    <header className="fixed left-0 right-0 top-0 z-40 flex h-16 items-center justify-between border-b border-outline-variant bg-surface-container-lowest px-4 md:left-[260px]">
      <div className="flex flex-1 items-center gap-4">
        <button className="rounded p-2 text-on-surface-variant hover:bg-surface-container-high md:hidden" onClick={onMenu} aria-label="Open menu">
          <Icon name="menu" />
        </button>
        <h2 className="hidden font-headline-lg text-headline-lg text-primary lg:block">MediFlow CMS</h2>
        <div className="relative ml-0 flex max-w-md flex-1 items-center rounded border border-outline-variant bg-surface-container-low focus-within:ring-2 focus-within:ring-secondary lg:ml-8">
          <Icon name="search" className="absolute left-3 text-on-surface-variant" />
          <input className="w-full rounded border-none bg-transparent py-2 pl-10 pr-4 font-body-md text-body-md text-on-surface focus:outline-none focus:ring-0" placeholder={placeholder} />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <div className="relative">
          <button className="relative rounded p-2 text-on-surface-variant hover:bg-surface-container-high" onClick={() => setOpenNotes((v) => !v)} aria-label="Notifications">
            <Icon name="notifications" />
            <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-error" />
          </button>
          {openNotes ? (
            <div className="absolute right-0 top-12 z-50 w-80 rounded-lg border border-outline-variant bg-surface-container-lowest p-3 shadow-card">
              <p className="mb-2 font-headline-md text-[16px] text-on-surface">Notifications</p>
              <div className="space-y-2">
                {notifications.map((n) => (
                  <Link key={n.id} href="/notifications" className="block rounded border border-outline-variant p-2 hover:bg-surface-container-low" onClick={() => setOpenNotes(false)}>
                    <p className="font-body-sm text-body-sm font-medium text-on-surface">{n.title}</p>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">{n.body}</p>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <button className="hidden rounded p-2 text-on-surface-variant hover:bg-surface-container-high sm:block" aria-label="Help">
          <Icon name="help_outline" />
        </button>
        {can("patients.create") ? (
          <Button className="hidden sm:inline-flex" onClick={() => router.push("/patients/register")}>
            <Icon name="add" className="text-[18px]" />
            New Patient
          </Button>
        ) : null}
        <div className="mx-2 hidden h-8 w-px bg-outline-variant sm:block" />
        <div className="relative">
          <button className="flex items-center gap-2" onClick={() => setOpenUser((v) => !v)}>
            <div className={cn("flex h-8 w-8 items-center justify-center rounded-full border border-outline-variant bg-surface-container-high font-label-md text-label-md")}>
              {user?.avatarInitials}
            </div>
            <div className="hidden text-left lg:block">
              <p className="font-body-sm text-body-sm font-medium text-on-surface">{user?.displayName}</p>
              <p className="font-label-md text-[10px] text-on-surface-variant">{user?.title}</p>
            </div>
          </button>
          {openUser ? (
            <div className="absolute right-0 top-12 z-50 w-56 rounded-lg border border-outline-variant bg-surface-container-lowest py-2 shadow-card">
              <Link href="/settings" className="block px-4 py-2 font-body-sm text-body-sm hover:bg-surface-container-low" onClick={() => setOpenUser(false)}>
                Settings
              </Link>
              <button
                className="block w-full px-4 py-2 text-left font-body-sm text-body-sm text-error hover:bg-surface-container-low"
                onClick={() => {
                  logout();
                  router.replace("/login");
                }}
              >
                Sign out
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
