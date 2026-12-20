import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Loader2, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SortableTh, sortRows, useSort } from "@/components/SortableTh";
import { get } from "@/helper/api";
import { formatPropertyReference } from "@/utils/propertyReference";
import { currentPeriod, formatPeriod, money, OccupancyOption, RATE_SHORT } from "./incomingPaymentShared";

// The "what's due" side of Incoming Payments:
//  - Private: every private/company occupancy's rent for the month, flagged
//    due today / overdue / upcoming / paid, with a calendar to pick a day.
//  - Council: the councils that have live occupancies; open one to see the
//    month's rent for each of its occupancies.

type DueState = "OVERDUE" | "TODAY" | "UPCOMING" | "PAID";
type CouncilOption = { id: string; name: string; email?: string | null; occupancyCount: number };

const STATE_LABEL: Record<DueState, string> = { OVERDUE: "Overdue", TODAY: "Due today", UPCOMING: "Upcoming", PAID: "Paid" };
const STATE_BADGE: Record<DueState, string> = {
  OVERDUE: "bg-red-100 text-red-700",
  TODAY: "bg-amber-100 text-amber-700",
  UPCOMING: "bg-blue-100 text-blue-700",
  PAID: "bg-emerald-100 text-emerald-700",
};
const STATE_ORDER: DueState[] = ["OVERDUE", "TODAY", "UPCOMING", "PAID"];

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const shiftPeriod = (period: string, by: number) => {
  const [y, m] = period.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

// A monthly rent falls due on the day of the month the tenancy started (in the
// move-in month, on move-in itself). Weekly / nightly rents are due from the 1st.
export function dueDateOf(o: Pick<OccupancyOption, "moveInDate" | "rateFrequency">, period: string): string {
  const [y, m] = period.split("-").map(Number);
  const moveIn = new Date(o.moveInDate);
  if (moveIn.getUTCFullYear() === y && moveIn.getUTCMonth() + 1 === m) return moveIn.toISOString().slice(0, 10);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const day = o.rateFrequency === "MONTHLY" ? Math.min(moveIn.getUTCDate(), last) : 1;
  return `${period}-${String(day).padStart(2, "0")}`;
}

export function dueStateOf(o: OccupancyOption, dueDate: string, today: string): DueState {
  if (o.outstanding <= 0.005 && o.arrears <= 0.005) return "PAID";
  if (o.arrears > 0.005 || dueDate < today) return "OVERDUE";
  return dueDate === today ? "TODAY" : "UPCOMING";
}

const dmy = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB");

function useOccupancies(period: string, search: string, councilId?: string, enabled = true) {
  const [rows, setRows] = useState<OccupancyOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!enabled) { setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ period, search: search.trim() });
      if (councilId) params.set("councilCustomerId", councilId);
      get<OccupancyOption[]>(`incoming-payments/occupancies?${params}`).then(({ data, error: err }) => {
        if (cancelled) return;
        setLoading(false);
        setError(err?.message || "");
        setRows(Array.isArray(data) ? data : []);
      });
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [period, search, councilId, enabled]);
  return { rows, loading, error };
}

function MonthPicker({ period, onChange }: { period: string; onChange: (p: string) => void }) {
  return (
    <div className="flex items-center gap-1">
      <Button size="icon" variant="outline" className="h-9 w-9" onClick={() => onChange(shiftPeriod(period, -1))} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></Button>
      <div className="min-w-[9rem] text-center text-sm font-medium">{formatPeriod(period)}</div>
      <Button size="icon" variant="outline" className="h-9 w-9" onClick={() => onChange(shiftPeriod(period, 1))} aria-label="Next month"><ChevronRight className="h-4 w-4" /></Button>
      <Button size="sm" variant="ghost" onClick={() => onChange(currentPeriod())}>This month</Button>
    </div>
  );
}

function PrivateDue() {
  const navigate = useNavigate();
  const today = todayIso();
  const [period, setPeriod] = useState(currentPeriod());
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"ALL" | DueState>("ALL");
  const [day, setDay] = useState("");
  const { sort, toggle } = useSort();
  const { rows, loading, error } = useOccupancies(period, search);

  const items = useMemo(
    () => rows
      .filter((o) => !o.tenancyType.startsWith("Council"))
      .filter((o) => o.rentDue > 0 || o.arrears > 0.005)
      .map((o) => {
        const dueDate = dueDateOf(o, period);
        return { o, dueDate, state: dueStateOf(o, dueDate, today) };
      }),
    [rows, period, today],
  );

  const counts = useMemo(() => {
    const c: Record<DueState, { n: number; amount: number }> = {
      OVERDUE: { n: 0, amount: 0 }, TODAY: { n: 0, amount: 0 }, UPCOMING: { n: 0, amount: 0 }, PAID: { n: 0, amount: 0 },
    };
    for (const i of items) {
      c[i.state].n += 1;
      c[i.state].amount += i.state === "PAID" ? i.o.previouslyReceived : Math.max(0, i.o.outstanding) + Math.max(0, i.o.arrears);
    }
    return c;
  }, [items]);

  const visible = sortRows(
    items.filter((i) => (filter === "ALL" || i.state === filter) && (!day || i.dueDate === day)),
    sort.sortBy ? sort : { sortBy: "due", sortOrder: "asc" },
    (i, k) => {
      switch (k) {
        case "ref": return i.o.reference;
        case "tenant": return i.o.tenantName;
        case "property": return i.o.property?.addressLine1;
        case "due": return i.dueDate;
        case "rent": return i.o.rentDue;
        case "received": return i.o.previouslyReceived;
        case "outstanding": return i.o.outstanding;
        case "arrears": return i.o.arrears;
        case "state": return STATE_ORDER.indexOf(i.state);
        default: return null;
      }
    },
  );

  const record = (id: string) => navigate(`/finance/incoming-payments/new?kind=INDIVIDUAL&period=${period}&occupancyId=${id}`);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STATE_ORDER.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(filter === s ? "ALL" : s)}
            className={`surface p-4 text-left transition hover:shadow-md ${filter === s ? "ring-2 ring-primary" : ""}`}
          >
            <p className="text-xs text-muted-foreground">{STATE_LABEL[s]}</p>
            <p className="text-2xl font-semibold">{counts[s].n}</p>
            <p className="text-xs text-muted-foreground">{s === "PAID" ? "received " : "to collect "}{money(counts[s].amount)}</p>
          </button>
        ))}
      </div>

      <div className="surface overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 border-b p-4">
          <MonthPicker period={period} onChange={(p) => { setPeriod(p); setDay(""); }} />
          <div className="relative min-w-[14rem] flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-8" placeholder="Search tenant, property, occupancy…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div>
            <Label className="flex items-center gap-1 text-xs"><CalendarDays className="h-3 w-3" />Due on</Label>
            <Input
              className="w-40"
              type="date"
              value={day}
              onChange={(e) => {
                setDay(e.target.value);
                if (e.target.value) setPeriod(e.target.value.slice(0, 7));
              }}
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {(["ALL", ...STATE_ORDER] as const).map((s) => (
              <Button key={s} size="sm" variant={filter === s ? "default" : "outline"} onClick={() => setFilter(s)}>
                {s === "ALL" ? "All" : STATE_LABEL[s]}
              </Button>
            ))}
          </div>
          {(day || filter !== "ALL" || search) && <Button variant="ghost" onClick={() => { setDay(""); setFilter("ALL"); setSearch(""); }}>Clear</Button>}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <SortableTh sortKey="ref" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Occupancy</SortableTh>
                <SortableTh sortKey="tenant" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Tenant</SortableTh>
                <SortableTh sortKey="property" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Property</SortableTh>
                <SortableTh sortKey="due" sort={sort.sortBy ? sort : { sortBy: "due", sortOrder: "asc" }} onSort={toggle} className="px-4 py-3 font-medium">Due date</SortableTh>
                <SortableTh sortKey="rent" sort={sort} onSort={toggle} className="px-4 py-3 text-right font-medium">Rent due</SortableTh>
                <SortableTh sortKey="received" sort={sort} onSort={toggle} className="px-4 py-3 text-right font-medium">Received</SortableTh>
                <SortableTh sortKey="outstanding" sort={sort} onSort={toggle} className="px-4 py-3 text-right font-medium">Outstanding</SortableTh>
                <SortableTh sortKey="arrears" sort={sort} onSort={toggle} className="px-4 py-3 text-right font-medium">Arrears</SortableTh>
                <SortableTh sortKey="state" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Status</SortableTh>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={10} className="p-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>}
              {!loading && error && <tr><td colSpan={10} className="p-8 text-center text-destructive">{error}</td></tr>}
              {!loading && !error && !visible.length && <tr><td colSpan={10} className="p-8 text-center text-muted-foreground">No rent due matches these filters.</td></tr>}
              {!loading && visible.map(({ o, dueDate, state }) => (
                <tr key={o.id} className="border-t hover:bg-muted/30">
                  <td className="px-4 py-3 font-mono text-xs">{o.reference}</td>
                  <td className="px-4 py-3">{o.tenantName}<div className="text-xs text-muted-foreground">{money(o.rateAmount)} {RATE_SHORT[o.rateFrequency]}</div></td>
                  <td className="px-4 py-3">{formatPropertyReference(o.property.propertyNumber)} · {o.property.addressLine1}</td>
                  <td className="whitespace-nowrap px-4 py-3">{dmy(dueDate)}</td>
                  <td className="px-4 py-3 text-right">{money(o.rentDue)}</td>
                  <td className="px-4 py-3 text-right">{money(o.previouslyReceived)}</td>
                  <td className={`px-4 py-3 text-right font-medium ${o.outstanding > 0.005 ? "text-amber-700" : ""}`}>{money(o.outstanding)}</td>
                  <td className={`px-4 py-3 text-right ${o.arrears > 0.005 ? "text-destructive" : "text-muted-foreground"}`}>{o.arrears > 0.005 ? money(o.arrears) : "-"}</td>
                  <td className="px-4 py-3"><Badge className={STATE_BADGE[state]}>{STATE_LABEL[state]}</Badge></td>
                  <td className="px-4 py-3 text-right">
                    {state !== "PAID" && <Button size="sm" onClick={() => record(o.id)}>Record payment</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function CouncilDue() {
  const navigate = useNavigate();
  const [councils, setCouncils] = useState<CouncilOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [council, setCouncil] = useState<CouncilOption | null>(null);
  const [period, setPeriod] = useState(currentPeriod());
  const { sort: listSort, toggle: toggleList } = useSort();
  const { sort, toggle } = useSort();
  const today = todayIso();
  const { rows, loading: rowsLoading, error } = useOccupancies(period, "", council?.id, !!council);

  useEffect(() => {
    get<CouncilOption[]>("incoming-payments/councils").then(({ data }) => {
      setLoading(false);
      if (Array.isArray(data)) setCouncils(data);
    });
  }, []);

  if (!council) {
    const shown = sortRows(
      councils.filter((c) => c.name.toLowerCase().includes(search.toLowerCase())),
      listSort,
      (c, k) => (k === "name" ? c.name : k === "count" ? c.occupancyCount : k === "email" ? c.email : null),
    );
    return (
      <div className="surface overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 border-b p-4">
          <div className="relative min-w-[14rem] flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-8" placeholder="Search councils…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <p className="text-sm text-muted-foreground">Councils with live occupancies. Open one to see this month's rent.</p>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <SortableTh sortKey="name" sort={listSort} onSort={toggleList} className="px-4 py-3 font-medium">Council</SortableTh>
              <SortableTh sortKey="count" sort={listSort} onSort={toggleList} className="px-4 py-3 font-medium">Live occupancies</SortableTh>
              <SortableTh sortKey="email" sort={listSort} onSort={toggleList} className="px-4 py-3 font-medium">Email</SortableTh>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={4} className="p-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>}
            {!loading && !shown.length && <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No councils with live occupancies.</td></tr>}
            {shown.map((c) => (
              <tr key={c.id} className="cursor-pointer border-t hover:bg-muted/30" onClick={() => setCouncil(c)}>
                <td className="px-4 py-3 font-medium text-primary">{c.name}</td>
                <td className="px-4 py-3">{c.occupancyCount}</td>
                <td className="px-4 py-3 text-muted-foreground">{c.email || "-"}</td>
                <td className="px-4 py-3 text-right"><ChevronRight className="inline h-4 w-4 text-muted-foreground" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const items = rows
    .filter((o) => o.rentDue > 0 || o.arrears > 0.005)
    .map((o) => {
      const dueDate = dueDateOf(o, period);
      return { o, dueDate, state: dueStateOf(o, dueDate, today) };
    });
  const totals = items.reduce(
    (t, i) => ({ due: t.due + i.o.rentDue, received: t.received + i.o.previouslyReceived, outstanding: t.outstanding + Math.max(0, i.o.outstanding), arrears: t.arrears + i.o.arrears }),
    { due: 0, received: 0, outstanding: 0, arrears: 0 },
  );
  const visible = sortRows(items, sort, (i, k) => {
    switch (k) {
      case "ref": return i.o.reference;
      case "tenant": return i.o.tenantName;
      case "property": return i.o.property?.addressLine1;
      case "due": return i.dueDate;
      case "rent": return i.o.rentDue;
      case "received": return i.o.previouslyReceived;
      case "outstanding": return i.o.outstanding;
      case "arrears": return i.o.arrears;
      case "state": return STATE_ORDER.indexOf(i.state);
      default: return null;
    }
  });

  return (
    <div className="space-y-4">
      <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setCouncil(null)}><ArrowLeft className="mr-2 h-4 w-4" />All councils</Button>
          <div>
            <h2 className="text-lg font-semibold">{council.name}</h2>
            <p className="text-xs text-muted-foreground">{council.occupancyCount} live occupanc{council.occupancyCount === 1 ? "y" : "ies"}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MonthPicker period={period} onChange={setPeriod} />
          <Button onClick={() => navigate(`/finance/incoming-payments/new?kind=BULK&period=${period}&councilId=${council.id}`)}>
            <Plus className="mr-2 h-4 w-4" />Record council payment
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface p-4"><p className="text-xs text-muted-foreground">Rent due {formatPeriod(period)}</p><p className="text-xl font-semibold">{money(totals.due)}</p></div>
        <div className="surface p-4"><p className="text-xs text-muted-foreground">Received</p><p className="text-xl font-semibold text-emerald-700">{money(totals.received)}</p></div>
        <div className="surface p-4"><p className="text-xs text-muted-foreground">Outstanding</p><p className="text-xl font-semibold text-amber-700">{money(totals.outstanding)}</p></div>
        <div className="surface p-4"><p className="text-xs text-muted-foreground">Arrears from earlier months</p><p className="text-xl font-semibold text-destructive">{money(totals.arrears)}</p></div>
      </div>

      <div className="surface overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <SortableTh sortKey="ref" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Occupancy</SortableTh>
              <SortableTh sortKey="tenant" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Tenant</SortableTh>
              <SortableTh sortKey="property" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Property</SortableTh>
              <SortableTh sortKey="due" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Due date</SortableTh>
              <SortableTh sortKey="rent" sort={sort} onSort={toggle} className="px-4 py-3 text-right font-medium">Rent due</SortableTh>
              <SortableTh sortKey="received" sort={sort} onSort={toggle} className="px-4 py-3 text-right font-medium">Received</SortableTh>
              <SortableTh sortKey="outstanding" sort={sort} onSort={toggle} className="px-4 py-3 text-right font-medium">Outstanding</SortableTh>
              <SortableTh sortKey="arrears" sort={sort} onSort={toggle} className="px-4 py-3 text-right font-medium">Arrears</SortableTh>
              <SortableTh sortKey="state" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Status</SortableTh>
            </tr>
          </thead>
          <tbody>
            {rowsLoading && <tr><td colSpan={9} className="p-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>}
            {!rowsLoading && error && <tr><td colSpan={9} className="p-8 text-center text-destructive">{error}</td></tr>}
            {!rowsLoading && !error && !visible.length && <tr><td colSpan={9} className="p-8 text-center text-muted-foreground">No rent due for {formatPeriod(period)}.</td></tr>}
            {!rowsLoading && visible.map(({ o, dueDate, state }) => (
              <tr key={o.id} className="border-t hover:bg-muted/30">
                <td className="px-4 py-3 font-mono text-xs">{o.reference}</td>
                <td className="px-4 py-3">{o.tenantName}</td>
                <td className="px-4 py-3">{formatPropertyReference(o.property.propertyNumber)} · {o.property.addressLine1}</td>
                <td className="whitespace-nowrap px-4 py-3">{dmy(dueDate)}</td>
                <td className="px-4 py-3 text-right">{money(o.rentDue)}</td>
                <td className="px-4 py-3 text-right">{money(o.previouslyReceived)}</td>
                <td className={`px-4 py-3 text-right font-medium ${o.outstanding > 0.005 ? "text-amber-700" : ""}`}>{money(o.outstanding)}</td>
                <td className={`px-4 py-3 text-right ${o.arrears > 0.005 ? "text-destructive" : "text-muted-foreground"}`}>{o.arrears > 0.005 ? money(o.arrears) : "-"}</td>
                <td className="px-4 py-3"><Badge className={STATE_BADGE[state]}>{STATE_LABEL[state]}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function IncomingDue({ kind }: { kind: "private" | "council" }) {
  return kind === "private" ? <PrivateDue /> : <CouncilDue />;
}
