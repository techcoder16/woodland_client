import type { JobType } from "@/redux/dataStore/jobTypeSlice";

type ReplyFields = Pick<JobType, "landlordReplyUnread" | "landlordInformedAt" | "landlordAuthorisedAt">;

// "Landlord" column on the Jobs list, colour only:
//   red   = the landlord responded (reply logged, or authorisation yes/no recorded);
//   black = landlord emailed, no response yet;
//   empty = landlord not emailed.
export function LandlordReplyCell({ job }: { job: ReplyFields }) {
  const responded = !!job.landlordReplyUnread || !!job.landlordAuthorisedAt;
  const colour = responded ? "bg-red-600" : job.landlordInformedAt ? "bg-black" : "";
  const label = responded ? "Landlord responded" : job.landlordInformedAt ? "Landlord emailed, no response yet" : undefined;
  return (
    <td className="relative w-16 min-w-[4rem] p-0" title={label} aria-label={label}>
      {/* A thick vertical bar down the middle of the cell. */}
      {colour && <span className={`absolute bottom-2 left-1/2 top-2 w-3 -translate-x-1/2 rounded-full ${colour}`} />}
      <span className="sr-only">{label}</span>
    </td>
  );
}

export default LandlordReplyCell;
