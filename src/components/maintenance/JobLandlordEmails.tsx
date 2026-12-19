// The email conversation with the landlord about one maintenance job.
// Every subject starts with the job ID ("Job 1A2B3C4D: ..."); a reply that keeps
// it is filed here automatically.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Mail, RefreshCw, Send } from "lucide-react";
import { emailLandlord, logLandlordReply } from "@/pages/Maintenance/jobActions";
import { get, post } from "@/helper/api";
import { formatLondonDateTime } from "@/utils/maintenanceSla";
import { splitQuoted } from "@/utils/splitQuoted";
import { cn } from "@/lib/utils";

interface LandlordCommunication {
  id: string;
  createdAt: string;
  direction?: "IN" | "OUT" | string;
  subject?: string | null;
  body?: string | null;
  toEmails?: string[] | string | null;
  actorName?: string | null;
}

interface CommunicationsResponse {
  items: LandlordCommunication[];
}

const Message = ({ item }: { item: LandlordCommunication }) => {
  const incoming = item.direction === "IN";
  // A sent mail is logged as field lines, then "Message:" and what was typed.
  const [fields, typed] = (item.body ?? "").split(/\r?\nMessage:\r?\n/);
  const [text, quoted] = incoming ? splitQuoted(item.body ?? "") : [typed?.trim() ?? "", ""];
  const details = incoming
    ? []
    : fields.split(/\r?\n/).map((line) => line.match(/^([^:]+):\s*(.*)$/)).filter((m) => m && m[1] !== "To");
  const to = Array.isArray(item.toEmails) ? item.toEmails.join(", ") : item.toEmails;
  const byEmail = item.actorName?.includes("@");
  const name = incoming ? "Landlord" : item.actorName || "Woodland";
  const address = incoming ? (byEmail ? item.actorName : `Logged by ${item.actorName || "staff"}`) : to && `To ${to}`;

  return (
    <article className={cn("px-4 py-4 sm:px-5", incoming && "border-l-4 border-l-primary bg-primary/5")}>
      <header className="flex items-start gap-3">
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
            incoming ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          {name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{name}</div>
          {address && <div className="break-all text-xs text-muted-foreground">{address}</div>}
        </div>
        <time className="shrink-0 text-xs text-muted-foreground">{formatLondonDateTime(item.createdAt)}</time>
      </header>

      <div className="mt-3 space-y-2 sm:pl-12">
        <p className={cn("whitespace-pre-wrap break-words text-sm leading-relaxed", incoming ? "font-semibold text-foreground" : "text-muted-foreground", !text && "font-normal text-muted-foreground")}>
          {text || "Job details sent, with no message."}
        </p>
        {details.length > 0 && (
          <details className="text-xs">
            <summary className="cursor-pointer select-none text-muted-foreground">Job details sent</summary>
            <dl className="mt-2 grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1 rounded-md border bg-muted/30 p-3">
              {details.map((m) => (
                <div key={m![1]} className="contents">
                  <dt className="text-muted-foreground">{m![1]}</dt>
                  <dd className="break-words">{m![2]}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
        {quoted && (
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer select-none">Show earlier text</summary>
            <p className="mt-2 whitespace-pre-wrap break-words border-l-2 border-border pl-3">{quoted}</p>
          </details>
        )}
      </div>
    </article>
  );
};

const JobLandlordEmails = ({ jobId, reloadKey, canManage = false, onSent }: { jobId: string; reloadKey?: unknown; canManage?: boolean; onSent?: () => void }) => {
  const [items, setItems] = useState<LandlordCommunication[] | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [localKey, setLocalKey] = useState(0);
  const [loggingReply, setLoggingReply] = useState(false);
  const [reply, setReply] = useState("");
  const [savingReply, setSavingReply] = useState(false);
  const [checking, setChecking] = useState(false);
  const jobRef = jobId.slice(-8).toUpperCase();

  // Fetch new replies from the mailbox. `quiet` is the automatic check on opening.
  const checkReplies = useCallback(async (quiet: boolean) => {
    setChecking(true);
    const { data, error } = await post<{ imported: number }>("vendor-mail/sync", {});
    setChecking(false);
    if (error) {
      if (!quiet) toast.error(error.message);
      return;
    }
    if (data?.imported) setLocalKey((k) => k + 1);
    if (!quiet) toast.success(data?.imported ? `New replies: ${data.imported}` : "No new replies");
  }, []);

  useEffect(() => {
    void checkReplies(true);
    const timer = setInterval(() => {
      void checkReplies(true);
    }, 10000);
    return () => clearInterval(timer);
  }, [checkReplies]);

  const saveReply = async () => {
    setSavingReply(true);
    try {
      await logLandlordReply(jobId, reply.trim());
      toast.success("Landlord reply logged");
      setReply("");
      setLoggingReply(false);
      setLocalKey((k) => k + 1);
      onSent?.();
    } catch (error) {
      toast.error(error?.message || "Failed to log the reply");
    } finally {
      setSavingReply(false);
    }
  };

  const send = async () => {
    setSending(true);
    try {
      const result = await emailLandlord(jobId, undefined, message.trim() || undefined);
      toast.success(result?.message || "Email sent to the landlord");
      setMessage("");
      setLocalKey((k) => k + 1);
      onSent?.();
    } catch (error) {
      toast.error(error?.message || "Failed to email the landlord");
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const query = new URLSearchParams({ jobTypeId: jobId, page: "1", limit: "100" });
      const { data, error } = await get<CommunicationsResponse>(`property-management/landlord-communications?${query.toString()}`);
      if (cancelled) return;
      if (error) {
        toast.error(error.message || "Failed to load landlord emails");
        setItems([]);
        return;
      }
      setItems(data?.items ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, [jobId, reloadKey, localKey]);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3">
        <div className="min-w-0">
          <div className="font-semibold">Landlord emails</div>
          <div className="text-xs text-muted-foreground">
            Job {jobRef}
            {items && ` · ${items.length} ${items.length === 1 ? "message" : "messages"}`}
          </div>
        </div>
        <Button size="sm" variant="outline" disabled={checking} onClick={() => void checkReplies(false)}>
          <RefreshCw className={cn("h-4 w-4 mr-1.5", checking && "animate-spin")} />Check replies
        </Button>
      </div>

      {canManage && (
        <div className="space-y-2 border-b border-border/70 bg-muted/20 p-4 sm:px-5">
          <Textarea
            rows={3}
            className="bg-background"
            placeholder="Write a message to the landlord. The job details are added below it."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="text-xs text-muted-foreground underline-offset-2 hover:underline" onClick={() => setLoggingReply((c) => !c)}>
              {loggingReply ? "Close" : "Log a reply by hand"}
            </button>
            <Button size="sm" disabled={sending} onClick={() => void send()}>
              <Send className="h-4 w-4 mr-1.5" />{sending ? "Sending…" : "Send email"}
            </Button>
          </div>
          {loggingReply && (
            <div className="space-y-2 rounded-md border bg-background p-3">
              <p className="text-xs text-muted-foreground">For a reply received another way, such as by phone.</p>
              <Textarea rows={3} placeholder="Landlord's reply" value={reply} onChange={(e) => setReply(e.target.value)} />
              <div className="flex justify-end">
                <Button size="sm" variant="outline" disabled={savingReply || !reply.trim()} onClick={() => void saveReply()}>{savingReply ? "Saving…" : "Save reply"}</Button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="divide-y divide-border/70">
        {items === null ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading...</p>
        ) : items.length === 0 ? (
          <div className="py-8 text-center">
            <Mail className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No emails with the landlord about this job yet.</p>
          </div>
        ) : (
          items.map((item) => <Message key={item.id} item={item} />)
        )}
      </div>
    </Card>
  );
};

export default JobLandlordEmails;
