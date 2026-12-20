import type { JobType } from "@/redux/dataStore/jobTypeSlice";

type ReplyFields = Pick<JobType, "landlordReplyUnread" | "landlordInformedAt" | "landlordAuthorisedAt"> & { status?: string };

// "Landlord" column on the Jobs list, colour only:
//   red   = the landlord responded (reply logged, or authorisation yes/no recorded);
//   black = landlord emailed, no response yet;
//   empty = landlord not emailed, or the job is finished (nothing left to wait for).
export function LandlordReplyCell({ job }: { job: ReplyFields }) {
  const finished = job.status === "COMPLETED" || job.status === "CANCELLED";
  const responded = !finished && (!!job.landlordReplyUnread || !!job.landlordAuthorisedAt);
  const waiting = !finished && !responded && !!job.landlordInformedAt;
  const colour = responded ? "bg-red-600" : waiting ? "bg-black" : "";
  const label = responded ? "Landlord responded" : waiting ? "Landlord emailed, no response yet" : undefined;
  return (
    <td className="relative w-16 min-w-[4rem] p-0" title={label} aria-label={label}>
      {/* A thick vertical bar at the left of the cell. */}
      {colour && <span className={`absolute bottom-2 left-1 top-2 w-3 rounded-full ${colour}`} />}
      <span className="sr-only">{label}</span>
    </td>
  );
}

export default LandlordReplyCell;
