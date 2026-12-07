// Mail with the landlord about one maintenance job, newest first.
// Every subject starts with the job ID ("Job 1A2B3C4D: ..."); a reply that keeps
// it is filed here automatically.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Mail, RefreshCw, Reply, Send } from "lucide-react";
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

const JobLandlordEmails = ({ jobId, reloadKey, canManage = false, onSent }: { jobId: string; reloadKey?: unknown; canManage?: boolean; onSent?: () => void }) => {
  const [items, setItems] = useState<LandlordCommunication[] | null>(null);
  const [composing, setComposing] = useState(false);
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
    }, 60000);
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
      setComposing(false);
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
    <Card className="p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-semibold">Landlord emails</div>
          <div className="text-xs text-muted-foreground">Job {jobRef} · replies that keep this ID in the subject appear here</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={checking} onClick={() => void checkReplies(false)}>
            <RefreshCw className={cn("h-4 w-4 mr-1.5", checking && "animate-spin")} />Check replies
          </Button>
          {canManage && (
            <>
              <Button size="sm" variant="ghost" onClick={() => setLoggingReply((c) => !c)}>
                <Reply className="h-4 w-4 mr-1.5" />{loggingReply ? "Close" : "Log reply by hand"}
              </Button>
              <Button size="sm" onClick={() => setComposing((c) => !c)}>
                <Mail className="h-4 w-4 mr-1.5" />{composing ? "Close" : "Email landlord"}
              </Button>
            </>
          )}
        </div>
      </div>
      {composing && (
        <div className="space-y-2 rounded-md border bg-muted/30 p-3">
          <p className="text-sm text-muted-foreground">Sends the landlord the job details, with your message above them.</p>
          <Textarea rows={5} placeholder="Message to the landlord (optional)" value={message} onChange={(e) => setMessage(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" disabled={sending} onClick={() => setComposing(false)}>Cancel</Button>
            <Button size="sm" disabled={sending} onClick={() => void send()}>
              <Send className="h-4 w-4 mr-1.5" />{sending ? "Sending…" : "Send email"}
            </Button>
          </div>
        </div>
      )}
      {loggingReply && (
        <div className="space-y-2 rounded-md border bg-muted/30 p-3">
          <p className="text-sm text-muted-foreground">For a reply received another way, such as by phone. The job is marked red on the Jobs list until someone opens this tab.</p>
          <Textarea rows={4} placeholder="Landlord's reply" value={reply} onChange={(e) => setReply(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" disabled={savingReply} onClick={() => setLoggingReply(false)}>Cancel</Button>
            <Button size="sm" disabled={savingReply || !reply.trim()} onClick={() => void saveReply()}>{savingReply ? "Saving…" : "Save reply"}</Button>
          </div>
        </div>
      )}
      {items === null ? (
        <p className="text-sm text-muted-foreground py-4 text-center">Loading...</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">No emails to or from the landlord about this job yet.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const incoming = item.direction === "IN";
            // A sent mail is logged as field lines, then "Message:" and what was typed.
            const [fields, typed] = (item.body ?? "").split(/\r?\nMessage:\r?\n/);
            const [text, quoted] = incoming ? splitQuoted(item.body ?? "") : [typed ?? "", fields.trim()];
            const to = Array.isArray(item.toEmails) ? item.toEmails.join(", ") : item.toEmails;
            return (
              <article key={item.id} className={cn("rounded-lg border p-4 space-y-2", incoming ? "border-primary/40 bg-primary/5" : "border-border/70")}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium", incoming ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                    {incoming ? "Landlord reply" : "Sent"}
                  </span>
                  <span className="text-xs text-muted-foreground">{formatLondonDateTime(item.createdAt)}</span>
                </div>
                <div className="text-sm font-medium">{item.subject || "(no subject)"}</div>
                <div className="text-xs text-muted-foreground">
                  {incoming
                    ? item.actorName?.includes("@") ? `From ${item.actorName}` : `Logged by ${item.actorName || "staff"}`
                    : `${item.actorName ? `By ${item.actorName}` : "By Woodland"}${to ? ` · To ${to}` : ""}`}
                </div>
                {text && <div className="whitespace-pre-wrap break-words text-sm">{text}</div>}
                {quoted && (
                  <details className="text-xs text-muted-foreground">
                    <summary className="cursor-pointer">{incoming ? "Show earlier text" : "Show job details sent"}</summary>
                    <p className="mt-2 whitespace-pre-wrap break-words border-l-2 border-border pl-3">{quoted}</p>
                  </details>
                )}
              </article>
            );
          })}
        </div>
      )}
    </Card>
  );
};

export default JobLandlordEmails;
