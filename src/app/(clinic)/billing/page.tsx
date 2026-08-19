"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { PageHeader, Pagination, StatCard } from "@/components/shared/page-header";
import { StatusBadge, appointmentTone } from "@/components/ui/status-badge";
import { formatCurrency } from "@/lib/utils";
import { billingService } from "@/services/clinical.service";
import type { Invoice, Payment } from "@/types";

export default function BillingPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [amount, setAmount] = useState("");

  useEffect(() => {
    billingService.invoices().then((data) => {
      setInvoices(data.invoices);
      setPayments(data.payments);
    });
  }, []);

  const filtered = invoices.filter((i) => i.invoiceNo.toLowerCase().includes(query.toLowerCase()) || i.patientName.toLowerCase().includes(query.toLowerCase()));
  const outstanding = invoices.reduce((s, i) => s + i.balance, 0);
  const today = payments.reduce((s, p) => s + p.amount, 0);

  return (
    <div>
      <PageHeader title="Billing & Payments" description="Manage clinic revenue, invoices, and transactions." actions={<Button variant="outline"><Icon name="download" /> Export Report</Button>} />
      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <StatCard label="Total Revenue (YTD)" value={formatCurrency(1245000)} icon="show_chart" />
        <StatCard label="Outstanding Balances" value={formatCurrency(outstanding || 42350.5)} icon="warning" accent="error" />
        <StatCard label="Today's Collections" value={formatCurrency(today || 5120)} icon="account_balance_wallet" />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 rounded-lg border border-outline-variant bg-surface-container-lowest xl:col-span-8">
          <div className="flex flex-wrap gap-3 p-4">
            <select className="rounded border px-3 py-2"><option>Last 30 Days</option></select>
            <select className="rounded border px-3 py-2"><option>All Statuses</option></select>
            <select className="rounded border px-3 py-2"><option>All Departments</option></select>
            <div className="relative flex-1">
              <Icon name="search" className="absolute left-3 top-2.5 text-on-surface-variant" />
              <input className="w-full rounded border py-2 pl-10 pr-3" placeholder="Search Invoice ID..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-y bg-surface-container-low"><tr>{["Invoice ID","Patient Name","Date","Amount","Status","Actions"].map((h) => <th key={h} className="p-3 font-label-md text-label-md">{h}</th>)}</tr></thead>
              <tbody>
                {filtered.map((inv) => (
                  <tr key={inv.id} className="border-b">
                    <td className="p-3"><button className="text-secondary" onClick={() => setSelected(inv)}>{inv.invoiceNo}</button></td>
                    <td className="p-3">{inv.patientName}</td>
                    <td className="p-3">{inv.date}</td>
                    <td className="p-3">{formatCurrency(inv.amount)}</td>
                    <td className="p-3"><StatusBadge tone={appointmentTone(inv.status)}>{inv.status}</StatusBadge></td>
                    <td className="space-x-2 p-3">
                      <button aria-label="View" onClick={() => setSelected(inv)}><Icon name="visibility" className="text-secondary" /></button>
                      {inv.balance > 0 ? <button aria-label="Take payment" onClick={() => { setSelected(inv); setPayOpen(true); setAmount(String(inv.balance)); }}><Icon name="credit_card" /></button> : <Icon name="print" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={1} pageCount={3} total={245} pageSize={10} onPage={() => undefined} />
        </div>
        <div className="col-span-12 space-y-4 xl:col-span-4">
          <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4">
            <h3 className="mb-4 border-b pb-2 font-headline-md text-headline-md text-primary">Quick Actions</h3>
            <Button className="mb-2 w-full"><Icon name="add" /> Create New Invoice</Button>
            <Button variant="outline" className="mb-2 w-full">Process Refund</Button>
            <Button variant="outline" className="w-full">Generate Statement</Button>
          </div>
          <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4">
            <h3 className="mb-4 border-b pb-2 font-headline-md text-headline-md text-primary">Recent Activity</h3>
            <div className="space-y-3">
              <p className="flex gap-2 font-body-sm"><Icon name="check_circle" className="text-on-tertiary-container" /> Payment Received - $450.00 • Sarah Jenkins</p>
              <p className="flex gap-2 font-body-sm"><Icon name="description" /> Invoice Created - INV-2023-1044 • James Wilson</p>
            </div>
          </div>
        </div>
      </div>
      {selected ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-surface-container-lowest p-6">
            <div className="mb-4 flex justify-between"><h3 className="font-headline-md">Invoice {selected.invoiceNo}</h3><button onClick={() => { setSelected(null); setPayOpen(false); }}><Icon name="close" /></button></div>
            <p className="mb-3">{selected.patientName} • {selected.date}</p>
            <table className="mb-4 w-full text-left text-body-sm">
              <thead><tr><th>Item</th><th>Qty</th><th>Total</th></tr></thead>
              <tbody>{selected.items.map((it) => <tr key={it.description}><td>{it.description}</td><td>{it.quantity}</td><td>{formatCurrency(it.total)}</td></tr>)}</tbody>
            </table>
            <p>Charged: {formatCurrency(selected.amount)}</p>
            <p>Received: {formatCurrency(selected.paidAmount)}</p>
            <p className="font-medium">Balance: {formatCurrency(selected.balance)}</p>
            {payOpen ? (
              <div className="mt-4 space-y-2">
                <label className="font-label-md text-label-md">Payment amount</label>
                <input className="h-10 w-full rounded border px-3" value={amount} onChange={(e) => setAmount(e.target.value)} />
                <Button onClick={() => { toast.success(`Payment recorded. Receipt generated.`); setPayOpen(false); setSelected(null); }}>Record payment</Button>
              </div>
            ) : selected.balance > 0 ? <Button className="mt-4" onClick={() => setPayOpen(true)}>Take payment</Button> : <p className="mt-4 font-body-sm">Receipt RCT-88421</p>}
          </div>
        </div>
      ) : null}
    </div>
  );
}
