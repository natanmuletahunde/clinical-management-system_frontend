"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { TopNavbar } from "@/components/layout/top-navbar";
import { useAuth } from "@/hooks/use-auth";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-secondary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background font-body-md text-on-background">
      <div className="hidden md:block">
        <Sidebar />
      </div>
      {mobileOpen ? (
        <div className="fixed inset-0 z-[60] md:hidden">
          <button className="absolute inset-0 bg-primary/50" onClick={() => setMobileOpen(false)} aria-label="Close menu" />
          <Sidebar onNavigate={() => setMobileOpen(false)} />
        </div>
      ) : null}
      <TopNavbar onMenu={() => setMobileOpen(true)} />
      <main className="min-h-screen bg-background pt-16 md:ml-[260px]">
        <div className="mx-auto max-w-[1440px] p-4 md:p-gutter">{children}</div>
      </main>
    </div>
  );
}
