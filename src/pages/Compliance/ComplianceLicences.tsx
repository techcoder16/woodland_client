// Licences: every property's licence certificates (Council, Selective, Additional, HMO, Exemption).
import { useEffect, useMemo, useState } from "react";
import { SortableTh, sortRows, useSort } from "@/components/SortableTh";
import { useNavigate } from "react-router-dom";
import { Download, Eye, FileBadge, Search } from "lucide-react";
import { toast } from "sonner";
import { get } from "@/helper/api";
import { openStoredFile } from "@/helper/fileUpload";
import { AddLicenceButton } from "./AddRecordDialogs";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPropertyReference } from "@/utils/propertyReference";
import { LICENCE_LABELS, LICENCE_TYPES } from "@/pages/Manager/Documents";

type Row = {
  id: string;
  propertyId: string;
  licenceType?: string | null;
  borough?: string | null;
  startDate?: string | null;
  expiryDate?: string | null;
  fileId?: string | null;
  fileName?: string | null;
  property: { id: string; propertyNumber?: number | null; addressLine1?: string | null; postCode?: string | null; councilName?: string | null };
};

const fmt = (v?: string | null) => (v ? new Date(v).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—");

function status(expiry?: string | null) {
  if (!expiry) return { label: "No expiry", className: "bg-slate-100 text-slate-700" };
  const days = Math.ceil((new Date(expiry).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: "Expired", className: "bg-red-100 text-red-700" };
  if (days <= 30) return { label: "Expiring soon", className: "bg-amber-100 text-amber-800" };
  return { label: "Valid", className: "bg-emerald-100 text-emerald-700" };
}

export default function ComplianceLicences() {
  const navigate = useNavigate();
  const [data, setData] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const { sort, toggle } = useSort({ sortBy: "expiry", sortOrder: "asc" });

  const load = () => {
    get<Row[]>("property-records/licences").then(({ data: result, error: err }) => {
      if (err) setError(err.message);
      setData(Array.isArray(result) ? result : []);
    });
  };
  useEffect(load, []);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data || []).filter((r) => {
      const typeOk = !type || r.licenceType === type;
      const p = r.property;
      const termOk = !term || [p?.addressLine1, p?.postCode, r.borough, formatPropertyReference(p?.propertyNumber ?? undefined)]
        .some((v) => String(v || "").toLowerCase().includes(term));
      return typeOk && termOk;
    });
  }, [data, type, search]);
  const sortedRows = useMemo(() => sortRows(rows, sort, (r, k) => ({ property: r.property?.addressLine1, licence: r.licenceType && LICENCE_LABELS[r.licenceType], council: r.borough || r.property?.councilName, start: r.startDate, expiry: r.expiryDate, status: r.expiryDate })[k]), [rows, sort]);

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-[1400px] space-y-5">
        <div className="flex items-start gap-3">
          <FileBadge className="mt-1 h-8 w-8 shrink-0 text-primary" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Licences</h1>
            <p className="text-sm text-muted-foreground">Licence certificates across every property.</p>
          </div>
          <div className="ml-auto"><AddLicenceButton onSaved={load} /></div>
        </div>

        {error && <p className="text-sm text-destructive">Could not load licences: {error}</p>}

        <div className="surface space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[14rem] flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Search by property, postcode or borough…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All licence types</option>
              {LICENCE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-[15px]">
              <thead className="bg-muted/40 text-left text-sm text-muted-foreground">
                <tr>
                  <SortableTh sortKey="property" sort={sort} onSort={toggle} className="px-5 py-3 font-medium">Property</SortableTh>
                  <SortableTh sortKey="licence" sort={sort} onSort={toggle} className="px-5 py-3 font-medium">Licence</SortableTh>
                  <SortableTh sortKey="council" sort={sort} onSort={toggle} className="px-5 py-3 font-medium">Council / Borough</SortableTh>
                  <SortableTh sortKey="start" sort={sort} onSort={toggle} className="px-5 py-3 font-medium">Start</SortableTh>
                  <SortableTh sortKey="expiry" sort={sort} onSort={toggle} className="px-5 py-3 font-medium">Expiry</SortableTh>
                  <SortableTh sortKey="status" sort={sort} onSort={toggle} className="px-5 py-3 font-medium">Status</SortableTh>
                  <th className="px-5 py-3 font-medium">File</th>
                  <th className="px-5 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((r) => {
                  const st = status(r.expiryDate);
                  return (
                    <tr key={r.id} className="border-t hover:bg-muted/30">
                      <td className="px-5 py-3">
                        <span className="block font-medium">{r.property?.addressLine1 || "Unnamed property"}</span>
                        <span className="text-xs text-muted-foreground">{formatPropertyReference(r.property?.propertyNumber ?? undefined)}{r.property?.postCode ? ` · ${r.property.postCode}` : ""}</span>
                      </td>
                      <td className="px-5 py-3">{(r.licenceType && LICENCE_LABELS[r.licenceType]) || "Licence"}</td>
                      <td className="px-5 py-3">{r.borough || r.property?.councilName || "—"}</td>
                      <td className="px-5 py-3 whitespace-nowrap">{fmt(r.startDate)}</td>
                      <td className="px-5 py-3 whitespace-nowrap">{fmt(r.expiryDate)}</td>
                      <td className="px-5 py-3"><Badge className={st.className}>{st.label}</Badge></td>
                      <td className="px-5 py-3">
                        {r.fileId ? (
                          <div className="flex items-center gap-1">
                            <Button size="icon" variant="ghost" className="h-7 w-7" title="View" onClick={() => openStoredFile(r.fileId as string).catch((e) => toast.error(e.message))}><Eye className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" className="h-7 w-7" title="Download" onClick={() => openStoredFile(r.fileId as string, { download: true }).catch((e) => toast.error(e.message))}><Download className="h-4 w-4" /></Button>
                          </div>
                        ) : "—"}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button size="sm" variant="outline" className="h-7" onClick={() => navigate(`/properties/${r.propertyId}?tab=licences`)}>View</Button>
                      </td>
                    </tr>
                  );
                })}
                {!rows.length && (
                  <tr><td colSpan={8} className="px-5 py-8 text-center text-muted-foreground">
                    {data === null ? "Loading…" : data.length ? "No licences match." : "No licences recorded yet."}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
