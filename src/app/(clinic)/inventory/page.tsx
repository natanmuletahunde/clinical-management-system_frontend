"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { PageHeader, Pagination, StatCard } from "@/components/shared/page-header";
import { StatusBadge, appointmentTone } from "@/components/ui/status-badge";
import { inventoryService } from "@/services/clinical.service";
import type { InventoryItem, StockTransaction } from "@/types";

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [tx, setTx] = useState<StockTransaction[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<"IN" | "OUT" | "ADJUSTMENT" | null>(null);

  useEffect(() => {
    inventoryService.list().then((d) => {
      setItems(d.items);
      setTx(d.transactions);
    });
  }, []);

  const filtered = items.filter((i) => i.name.toLowerCase().includes(query.toLowerCase()) || i.code.toLowerCase().includes(query.toLowerCase()));

  return (
    <div>
      <PageHeader title="Inventory Management" description="Manage clinic supplies, track medications, and monitor stock levels." actions={
        <>
          <Button variant="outline" onClick={() => setOpen("OUT")}><Icon name="remove" /> Stock Out</Button>
          <Button variant="outline" onClick={() => setOpen("ADJUSTMENT")}><Icon name="swap_horiz" /> Adjustment</Button>
          <Button onClick={() => setOpen("IN")}><Icon name="add" /> Stock In</Button>
        </>
      } />
      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <StatCard label="Total Unique Items" value="1,248" hint={<span className="text-body-sm text-on-surface-variant">+12 this month</span>} icon="inventory_2" />
        <StatCard label="Low Stock Alerts" value={<span className="text-error">24</span>} hint={<span className="text-body-sm">Requires immediate reorder</span>} icon="warning" accent="error" />
        <StatCard label="Expiring < 30 Days" value="8" hint={<span className="text-body-sm">Across 3 batches</span>} icon="event_busy" />
      </div>
      <div className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest">
        <div className="flex flex-wrap gap-3 p-4">
          <select className="rounded border px-3 py-2"><option>All Categories</option></select>
          <select className="rounded border px-3 py-2"><option>All Status</option></select>
          <input className="rounded border px-3 py-2" placeholder="Filter table..." value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-y bg-surface-container-low"><tr>{["Item Code","Item Name","Category","Stock Level","Reorder Pt.","Status","Actions"].map((h) => <th key={h} className="p-3 font-label-md">{h}</th>)}</tr></thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} className="border-b">
                  <td className="p-3 font-tabular-nums">{item.code}</td>
                  <td className="p-3">
                    <div className="font-medium">{item.name}</div>
                    {item.expiryNote ? <p className="text-body-sm text-error">{item.expiryNote}</p> : null}
                  </td>
                  <td className="p-3">{item.category}</td>
                  <td className={`p-3 ${item.status === "Low Stock" ? "text-error" : ""}`}>{item.currentStock} {item.unit}</td>
                  <td className="p-3">{item.reorderPoint}</td>
                  <td className="p-3"><StatusBadge tone={appointmentTone(item.status)}>{item.status}</StatusBadge></td>
                  <td className="p-3"><Icon name="edit" className="text-secondary" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={1} pageCount={2} total={1248} pageSize={3} onPage={() => undefined} />
      </div>
      <div className="mt-4 rounded-lg border border-outline-variant bg-surface-container-lowest p-4">
        <h3 className="mb-3 font-headline-md text-headline-md">Stock transactions</h3>
        {tx.map((t) => <p key={t.id} className="border-b py-2 font-body-sm">{t.at.slice(0,10)} • {t.type} • {t.itemName} • {t.quantity} • {t.batchNumber} • {t.performedBy}</p>)}
      </div>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-surface-container-lowest p-6">
            <h3 className="mb-4 font-headline-md">Record stock {open}</h3>
            <p className="mb-4 font-body-sm text-on-surface-variant">Creates a stock transaction. Current stock is derived from transaction history plus batch quantities.</p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(null)}>Close</Button>
              <Button onClick={() => { toast.success("Stock transaction recorded"); setOpen(null); }}>Save</Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
