// Assigned and past jobs for one contractor, shown on the contractor page.
import { SortableTh, sortRows, useSort } from "@/components/SortableTh";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { InfoHint } from "@/components/ui/hint";
import { get } from "@/helper/api";
import type { JobType, ReportingStatus } from "@/redux/dataStore/jobTypeSlice";
import { priorityBadgeClass, statusBadgeClass } from "@/utils/priorityStyle";
import { formatLondonDate, formatLondonDateTime, isJobOverdue, jobDueValue } from "@/utils/maintenanceSla";
import { formatJobAddress, formatVisit } from "@/pages/Maintenance/jobActions";

const STATUS_LABELS: Partial<Record<ReportingStatus, string>> = {
  OPEN: "Open",
  WAITING_AUTHORIZATION: "Awaiting Authorisation",
  QUOTING: "Quoting",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In Progress",
  CONTRACTOR_DONE: "Pending",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const listJobs = async (query: string): Promise<JobType[]> => {
  const { data } = await get<{ jobTypes?: JobType[]; items?: JobType[] }>(`property-management/job-type?${query}`);
  return data?.jobTypes ?? data?.items ?? [];
};

const byDueAsc = (a: JobType, b: JobType) => {
  const ta = new Date(jobDueValue(a) ?? 0).getTime() || 0;
  const tb = new Date(jobDueValue(b) ?? 0).getTime() || 0;
  return ta - tb;
};

const byDueDesc = (a: JobType, b: JobType) => byDueAsc(b, a);

function JobTable({ jobs, empty }: { jobs: JobType[]; empty: string }) {
  const { sort: sort, toggle: toggle } = useSort();
  if (jobs.length === 0) return <p className="text-sm text-muted-foreground py-4 text-center">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full border-collapse table-auto text-sm">
        <thead className="bg-background">
          <tr className="border-b border-border/70">
            <SortableTh sortKey="created" sort={sort} onSort={toggle} className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Created</SortableTh>
            <SortableTh sortKey="job" sort={sort} onSort={toggle} className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Job</SortableTh>
            <SortableTh sortKey="property" sort={sort} onSort={toggle} className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Property</SortableTh>
            <SortableTh sortKey="visit" sort={sort} onSort={toggle} className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Visit</SortableTh>
            <SortableTh sortKey="due" sort={sort} onSort={toggle} className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Due</SortableTh>
            <SortableTh sortKey="priority" sort={sort} onSort={toggle} className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Priority</SortableTh>
            <SortableTh sortKey="status" sort={sort} onSort={toggle} className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Status</SortableTh>
          </tr>
        </thead>
        <tbody>
          {sortRows(jobs, sort, (j: any, k) => k==='created' ? j.createdAt : k==='job' ? j.jobType : k==='property' ? formatJobAddress(j.property) : k==='visit' ? j.visitDate : k==='due' ? (j.dueAt ?? jobDueValue(j)) : k==='priority' ? j.priority : k==='status' ? j.status : null).map((job) => {
            const overdue = isJobOverdue(job);
            return (
              <tr key={job.id} className="border-b border-border/50 align-top hover:bg-muted/40">
                <td className="px-3 py-2 whitespace-nowrap">{formatLondonDate(job.createdAt)}</td>
                <td className="px-3 py-2">
                  <Link to={`/maintenance/${job.id}`} className="font-medium text-primary hover:underline">
                    {job.jobType}
                  </Link>
                  {job.description && <div className="text-xs text-muted-foreground truncate max-w-xs">{job.description}</div>}
                </td>
                <td className="px-3 py-2 min-w-[10rem]">{formatJobAddress(job.property)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{formatVisit(job)}</td>
                <td className={`px-3 py-2 whitespace-nowrap ${overdue ? "text-red-600 font-semibold" : ""}`}>
                  {job.dueAt ? formatLondonDateTime(job.dueAt) : formatLondonDate(jobDueValue(job))}
                  {overdue && <div className="text-xs">Overdue</div>}
                </td>
                <td className="px-3 py-2">
                  {job.priority ? <Badge variant="outline" className={priorityBadgeClass(job.priority)}>{job.priority}</Badge> : "-"}
                </td>
                <td className="px-3 py-2">
                  <Badge variant="outline" className={statusBadgeClass(job.status)}>{STATUS_LABELS[job.status] ?? job.status}</Badge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function ContractorJobHistory({ contractorId }: { contractorId: string }) {
  const [assigned, setAssigned] = useState<JobType[] | null>(null);
  const [past, setPast] = useState<JobType[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [active, completed, cancelledJobs] = await Promise.all([
          listJobs(`contractorId=${contractorId}&status=ACTIVE&page=1&limit=500`),
          listJobs(`contractorId=${contractorId}&status=COMPLETED&page=1&limit=500`),
          listJobs(`contractorId=${contractorId}&status=CANCELLED&page=1&limit=500`),
        ]);
        if (cancelled) return;
        setAssigned([...active].sort(byDueAsc));
        setPast([...completed, ...cancelledJobs].sort(byDueDesc));
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [contractorId]);

  if (error) {
    return <Card><CardContent className="p-4 text-sm text-muted-foreground">Could not load this contractor's jobs.</CardContent></Card>;
  }

  return (
    <Tabs defaultValue="current">
      <TabsList>
        <TabsTrigger value="current">Current jobs{assigned ? ` (${assigned.length})` : ""}</TabsTrigger>
        <TabsTrigger value="history">Job history{past ? ` (${past.length})` : ""}</TabsTrigger>
      </TabsList>
      <TabsContent value="current">
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="font-semibold">Current jobs<InfoHint text="Open jobs for this contractor, earliest deadline first." /></div>
          {assigned === null ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Loading...</p>
          ) : (
            <JobTable jobs={assigned} empty="No open jobs for this contractor." />
          )}
        </CardContent>
      </Card>
      </TabsContent>
      <TabsContent value="history">
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="font-semibold">Job history<InfoHint text="Completed and cancelled jobs, most recent deadline first." /></div>
          {past === null ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Loading...</p>
          ) : (
            <JobTable jobs={past} empty="No completed or cancelled jobs yet." />
          )}
        </CardContent>
      </Card>
      </TabsContent>
    </Tabs>
  );
}
