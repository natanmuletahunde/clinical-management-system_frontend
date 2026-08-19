import { cn } from "@/lib/utils";

type Tone = "waiting" | "progress" | "success" | "danger" | "neutral" | "urgent" | "stat";

const tones: Record<Tone, string> = {
  waiting: "bg-secondary-fixed text-on-secondary-fixed",
  progress: "border border-secondary/30 bg-secondary/10 text-secondary",
  success: "bg-tertiary-fixed text-on-tertiary-fixed-variant",
  danger: "bg-error-container text-on-error-container",
  neutral: "bg-surface-container text-on-surface-variant border border-outline-variant",
  urgent: "bg-[#fff1e6] text-[#b54708]",
  stat: "bg-error-container text-on-error-container",
};

export function StatusBadge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center rounded px-2 py-0.5 font-label-md text-label-md", tones[tone], className)}>
      {children}
    </span>
  );
}

export function appointmentTone(status: string): Tone {
  if (status === "Confirmed" || status === "Checked-in" || status === "Authorized") return "waiting";
  if (status === "Completed" || status === "Paid" || status === "In Stock" || status === "Active" || status === "Verified" || status === "Released" || status === "Collected") return "success";
  if (status === "Cancelled" || status === "Overdue" || status === "Low Stock" || status === "Suspended") return "danger";
  if (status === "In Progress" || status === "Processing" || status === "Partial") return "progress";
  if (status === "STAT" || status === "Emergency") return "stat";
  if (status === "Urgent" || status === "Expiring Soon") return "urgent";
  return "neutral";
}
