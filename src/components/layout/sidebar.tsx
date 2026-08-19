"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icon";
import { NAV_ITEMS } from "@/constants/nav";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { can } = useAuth();
  const items = NAV_ITEMS.filter((item) => can(item.permission) || item.children?.some((c) => can(c.permission)));

  return (
    <aside className="fixed left-0 top-0 z-50 flex h-full w-sidebar-width flex-col overflow-y-auto border-r border-outline-variant/20 bg-primary">
      <div className="flex items-center gap-4 border-b border-outline-variant/20 p-gutter">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-on-primary-fixed-variant">
          <Icon name="local_hospital" filled className="text-on-primary" />
        </div>
        <div>
          <h1 className="font-headline-md text-headline-md font-bold text-on-primary">CMS</h1>
          <p className="font-label-md text-label-md text-on-primary-container">Clinical Admin</p>
        </div>
      </div>
      <nav className="flex flex-1 flex-col gap-1 p-4">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`) || (item.href === "/admin" && ["/users", "/settings", "/audit"].some((p) => pathname.startsWith(p)));
          const href = item.children?.[0]?.href ?? item.href;
          return (
            <Link
              key={item.label}
              href={href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-lg px-4 py-3 duration-150 active:scale-95",
                active
                  ? "border-l-4 border-secondary-fixed bg-on-primary-fixed-variant text-on-secondary-container"
                  : "text-secondary-fixed opacity-80 hover:bg-on-primary-fixed-variant hover:text-on-secondary-container",
              )}
            >
              <Icon name={item.icon} />
              <span className="font-body-md text-body-md">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
