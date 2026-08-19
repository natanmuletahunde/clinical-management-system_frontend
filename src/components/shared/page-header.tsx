import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="font-display text-display text-on-surface">{title}</h2>
        {description ? <p className="mt-1 font-body-md text-body-md text-on-surface-variant">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  accent,
  trend,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: string;
  accent?: "error" | "none";
  trend?: { up?: boolean; text: string; positive?: boolean };
}) {
  const trendPositive = trend ? (trend.positive ?? Boolean(trend.up)) : false;
  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-lg border border-outline-variant bg-surface-container-lowest p-3 shadow-card",
        accent === "error" && "border-l-4 border-l-error",
      )}
    >
      <div className="mb-1 flex items-start justify-between">
        <span className="font-label-md text-label-md text-on-surface-variant">{label}</span>
        {icon ? <Icon name={icon} className={cn("text-[20px]", accent === "error" ? "text-error" : "text-on-surface-variant")} /> : null}
      </div>
      <div className="flex items-end gap-2">
        <span className="font-headline-lg text-headline-lg text-on-surface tabular">{value}</span>
        {trend ? (
          <span className={cn("flex items-center rounded px-1 font-body-sm text-body-sm", trendPositive ? "bg-tertiary-fixed/30 text-on-tertiary-container" : "text-error")}>
            {trend.up !== undefined ? <Icon name={trend.up ? "arrow_upward" : "arrow_downward"} className="text-[14px]" /> : null}
            {trend.text}
          </span>
        ) : null}
        {hint}
      </div>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <Icon name="inbox" className="mb-3 text-4xl text-outline" />
      <p className="font-headline-md text-headline-md text-on-surface">{title}</p>
      {description ? <p className="mt-1 font-body-md text-body-md text-on-surface-variant">{description}</p> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <Icon name="error" className="mb-3 text-4xl text-error" />
      <p className="font-body-md text-body-md text-on-surface">{message}</p>
      {onRetry ? (
        <Button className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function LoadingState({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4" aria-busy>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded bg-surface-container" />
      ))}
    </div>
  );
}

export function Pagination({
  page,
  pageCount,
  total,
  pageSize,
  onPage,
}: {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  onPage: (page: number) => void;
}) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const pages = Array.from({ length: Math.min(pageCount, 5) }, (_, i) => i + 1);
  return (
    <div className="flex flex-col gap-3 border-t border-outline-variant bg-surface-container-lowest px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="font-body-sm text-body-sm text-on-surface-variant">
        Showing <span className="font-medium text-on-surface">{start}</span> to <span className="font-medium text-on-surface">{end}</span> of{" "}
        <span className="font-medium text-on-surface">{total}</span> results
      </p>
      <nav className="inline-flex overflow-hidden rounded-md border border-outline-variant" aria-label="Pagination">
        <button className="px-2 py-2 text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40" disabled={page === 1} onClick={() => onPage(page - 1)}>
          <Icon name="chevron_left" className="text-[20px]" />
        </button>
        {pages.map((p) => (
          <button
            key={p}
            onClick={() => onPage(p)}
            className={cn(
              "border-l border-outline-variant px-4 py-2 text-sm",
              p === page ? "bg-secondary-fixed text-on-secondary-fixed" : "text-on-surface-variant hover:bg-surface-container-low",
            )}
          >
            {p}
          </button>
        ))}
        <button className="border-l border-outline-variant px-2 py-2 text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
          <Icon name="chevron_right" className="text-[20px]" />
        </button>
      </nav>
    </div>
  );
}
