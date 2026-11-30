import type { JobType } from "@/redux/dataStore/jobTypeSlice";

type ReplyFields = Pick<JobType, "landlordReplyUnread" | "landlordInformedAt">;

// "Landlord" column on the Jobs list, colour only:
//   red   = the landlord replied and nobody has opened it yet;
//   black = landlord emailed (or their reply has been read);
//   empty = landlord not emailed.
// Opening the job's Landlord emails tab turns red back to black.
export function LandlordReplyCell({ job }: { job: ReplyFields }) {
  const colour = job.landlordReplyUnread ? "bg-red-600" : job.landlordInformedAt ? "bg-black" : "";
  const label = job.landlordReplyUnread ? "Landlord replied: not read yet" : job.landlordInformedAt ? "Landlord emailed" : undefined;
  return (
    <td className="relative w-16 min-w-[4rem] p-0" title={label} aria-label={label}>
      {/* A thick vertical bar down the middle of the cell. */}
      {colour && <span className={`absolute bottom-2 left-1/2 top-2 w-1.5 -translate-x-1/2 rounded-full ${colour}`} />}
      <span className="sr-only">{label}</span>
    </td>
  );
}

export default LandlordReplyCell;
