// Compliance > Inspections: every property's inspections in one list.
import { useEffect, useMemo, useState } from "react";
import { SortableTh, sortRows, useSort } from "@/components/SortableTh";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, ClipboardCheck, Download, Eye, Search } from "lucide-react";
import { toast } from "sonner";
import { get } from "@/helper/api";
import { openStoredFile } from "@/helper/fileUpload";
import { AddInspectionButton } from "./AddRecordDialogs";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatPropertyReference } from "@/utils/propertyReference";
import { INSPECTION_TYPES, typeOf } from "@/pages/Manager/PropertyInspections";

type Row = {
  id: string;
  propertyId: string;
  inspectionType: string;
  inspectionDate: string;
  fileId?: string | null;
  fileName?: string | null;
  notes?: string | null;
  createdByName?: string | null;
  property: { id: string; propertyNumber?: number | null; addressLine1?: string | null; town?: string | null; postCode?: string | null };
};

const PAGE_SIZE = 15;

export default function ComplianceInspections() {
  const navigate = useNavigate();
  const [data, setData] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [type, setType] = useState("all");
  const { sort, toggle } = useSort({ sortBy: "date", sortOrder: "desc" });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const load = () => {
    get<Row[]>("property-records/inspections").then(({ data: result, error: err }) => {
      if (err) setError(err.message);
      setData(Array.isArray(result) ? result : []);
    });
  };
  useEffect(load, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    return data.filter((r) => {
      // Older "Council warning" rows count as Warning.
      const typeOk = type === "all" || r.inspectionType === type || (type === "WARNING" && r.inspectionType === "COUNCIL_WARNING");
      const p = r.property;
      const termOk = !term || [p?.addressLine1, p?.town, p?.postCode, formatPropertyReference(p?.propertyNumber ?? undefined), r.notes, r.createdByName, r.fileName]
        .some((v) => String(v || "").toLowerCase().includes(term));
      return typeOk && termOk;
    });
  }, [data, type, search]);

  useEffect(() => setPage(1), [type, search, sort]);
  const sortedRows = useMemo(() => sortRows(rows, sort, (r, k) => ({ property: r.property?.addressLine1, type: r.inspectionType, date: r.inspectionDate, notes: r.notes, addedBy: r.createdByName })[k]), [rows, sort]);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const visible = sortedRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of data || []) {
      const key = r.inspectionType === "COUNCIL_WARNING" ? "WARNING" : r.inspectionType;
      c[key] = (c[key] || 0) + 1;
    }
    return c;
  }, [data]);

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-[1400px] space-y-5">
        <div className="flex items-start gap-3">
          <ClipboardCheck className="mt-1 h-8 w-8 shrink-0 text-primary" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Inspections</h1>
            <p className="text-sm text-muted-foreground">All inspections across every property, newest first.</p>
          </div>
          <div className="ml-auto"><AddInspectionButton onSaved={load} /></div>
        </div>

        {error && <p className="text-sm text-destructive">Could not load inspections: {error}</p>}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {INSPECTION_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setType((current) => (current === t.value ? "all" : t.value))}
              className={`surface p-4 text-left transition hover:shadow-sm ${type === t.value ? "ring-2 ring-primary" : ""}`}
            >
              <Badge className={t.className}>{t.label}</Badge>
              <span className="mt-2 block text-2xl font-semibold">{counts[t.value] || 0}</span>
            </button>
          ))}
        </div>

        <div className="surface space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[14rem] flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Search by property, address, postcode or notes…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All inspection types</SelectItem>
                {INSPECTION_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-[15px] leading-relaxed">
              <thead className="bg-muted/40 text-left text-sm text-muted-foreground">
                <tr>
                  <SortableTh sortKey="property" sort={sort} onSort={toggle} className="px-5 py-4 font-medium">Property</SortableTh>
                  <SortableTh sortKey="type" sort={sort} onSort={toggle} className="px-5 py-4 font-medium">Inspection type</SortableTh>
                  <SortableTh sortKey="date" sort={sort} onSort={toggle} className="px-5 py-4 font-medium">Date</SortableTh>
                  <th className="px-5 py-4 font-medium">Report</th>
                  <SortableTh sortKey="notes" sort={sort} onSort={toggle} className="px-5 py-4 font-medium">Notes</SortableTh>
                  <SortableTh sortKey="addedBy" sort={sort} onSort={toggle} className="px-5 py-4 font-medium">Added by</SortableTh>
                  <th className="px-5 py-4 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const t = typeOf(r.inspectionType);
                  return (
                    <tr key={r.id} className="border-t hover:bg-muted/30">
                      <td className="px-5 py-4">
                        <span className="block font-medium">{r.property?.addressLine1 || "Unnamed property"}</span>
                        <span className="text-xs text-muted-foreground">{formatPropertyReference(r.property?.propertyNumber ?? undefined)}{r.property?.postCode ? ` · ${r.property.postCode}` : ""}</span>
                      </td>
                      <td className="px-5 py-4"><Badge className={t?.className}>{t?.label ?? r.inspectionType}</Badge></td>
                      <td className="px-5 py-4 whitespace-nowrap">{new Date(r.inspectionDate).toLocaleDateString("en-GB", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" })}</td>
                      <td className="px-5 py-4">
                        {r.fileId ? (
                          <div className="flex items-center gap-1">
                            <span className="max-w-[12rem] truncate" title={r.fileName || undefined}>{r.fileName || "Report"}</span>
                            <Button size="icon" variant="ghost" className="h-7 w-7" title="View" onClick={() => openStoredFile(r.fileId as string).catch((e) => toast.error(e.message))}><Eye className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" className="h-7 w-7" title="Download" onClick={() => openStoredFile(r.fileId as string, { download: true }).catch((e) => toast.error(e.message))}><Download className="h-4 w-4" /></Button>
                          </div>
                        ) : "—"}
                      </td>
                      <td className="max-w-xs px-5 py-4 whitespace-pre-wrap">{r.notes || "—"}</td>
                      <td className="px-5 py-4 text-muted-foreground">{r.createdByName || "—"}</td>
                      <td className="px-5 py-4 text-right">
                        <Button size="sm" variant="outline" className="h-7" onClick={() => navigate(`/properties/${r.propertyId}?tab=inspections`)}>View</Button>
                      </td>
                    </tr>
                  );
                })}
                {!visible.length && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    {data === null ? "Loading…" : data.length ? "No inspections match." : "No inspections recorded yet."}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>

          {rows.length > PAGE_SIZE && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, rows.length)} of {rows.length}</span>
              <div className="flex items-center gap-2">
                <Button size="icon" variant="outline" className="h-8 w-8" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
                <span>Page {page} of {totalPages}</span>
                <Button size="icon" variant="outline" className="h-8 w-8" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
