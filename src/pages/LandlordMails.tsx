import { useCallback, useEffect, useRef, useState } from "react";
import { Mail, RefreshCw, Search, Send } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { get, post } from "@/helper/api";
import { cn } from "@/lib/utils";

interface Thread {
  id: string;
  firstName: string | null;
  lastName: string | null;
  companyName: string | null;
  email: string;
  unread: number;
  last: { subject: string; direction: "IN" | "OUT"; sentAt: string } | null;
}

interface MailMessage {
  id: string;
  direction: "IN" | "OUT";
  subject: string;
  body: string;
  sentAt: string;
}

const nameOf = (t: Thread) =>
  t.companyName || [t.firstName, t.lastName].filter(Boolean).join(" ") || t.email;

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

const LandlordMails = () => {
  const [configured, setConfigured] = useState(true);
  const [mailbox, setMailbox] = useState<string | null>(null);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const selectedRef = useRef<string | null>(null);

  const selected = threads.find((t) => t.id === selectedId);

  const loadThreads = useCallback(async () => {
    const { data, error } = await get<Thread[]>("vendor-mail/threads");
    if (error) toast.error(error.message);
    else setThreads(data ?? []);
  }, []);

  const loadMessages = useCallback(
    async (id: string) => {
      const { data, error } = await get<MailMessage[]>(`vendor-mail/${id}`);
      // Ignore a slow response for a landlord that is no longer open.
      if (selectedRef.current !== id) return;
      if (error) return void toast.error(error.message);
      setMessages(data ?? []);
      await post(`vendor-mail/${id}/read`, {});
      loadThreads();
    },
    [loadThreads],
  );

  useEffect(() => {
    get<{ configured: boolean; mailbox: string | null }>("vendor-mail/status").then(({ data }) => {
      if (!data) return;
      setConfigured(data.configured);
      setMailbox(data.mailbox);
    });
    loadThreads();
    const timer = setInterval(() => {
      loadThreads();
      if (selectedRef.current) loadMessages(selectedRef.current);
    }, 60000);
    return () => clearInterval(timer);
  }, [loadThreads, loadMessages]);

  const open = (id: string) => {
    selectedRef.current = id;
    setSelectedId(id);
    setMessages([]);
    setSubject("");
    setBody("");
    loadMessages(id);
  };

  const checkReplies = async () => {
    setSyncing(true);
    const { data, error } = await post<{ imported: number }>("vendor-mail/sync", {});
    setSyncing(false);
    if (error) return void toast.error(error.message);
    toast.success(data?.imported ? `${data.imported} new reply(s)` : "No new replies");
    await loadThreads();
    if (selectedRef.current) loadMessages(selectedRef.current);
  };

  const lastSubject = messages[messages.length - 1]?.subject;
  const defaultSubject = lastSubject ? `Re: ${lastSubject.replace(/^(re:\s*)+/i, "")}` : "";

  const send = async () => {
    if (!selected) return;
    const finalSubject = (subject || defaultSubject).trim();
    if (!finalSubject || !body.trim()) return void toast.error("Enter a subject and a message");
    setSending(true);
    const { error } = await post(`vendor-mail/${selected.id}/send`, { subject: finalSubject, body });
    setSending(false);
    if (error) return void toast.error(error.message);
    toast.success(`Mail sent to ${nameOf(selected)}`);
    setSubject("");
    setBody("");
    loadMessages(selected.id);
  };

  const term = search.trim().toLowerCase();
  const visible = threads.filter((t) => `${nameOf(t)} ${t.email}`.toLowerCase().includes(term));

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="hero-stat text-[2rem]">Landlord Mails</h1>
            {mailbox && <p className="text-sm text-muted-foreground">Sending from {mailbox}</p>}
          </div>
          <Button variant="outline" onClick={checkReplies} disabled={!configured || syncing}>
            <RefreshCw className={cn("mr-2 h-4 w-4", syncing && "animate-spin")} />
            Check replies
          </Button>
        </div>

        {!configured && (
          <div className="surface p-4 text-sm text-muted-foreground">
            Mail is not set up yet. Ask your administrator to add the Microsoft 365 settings.
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
          <div className={cn("surface flex-col h-[70vh]", selected ? "hidden lg:flex" : "flex")}>
            <div className="relative p-3 border-b border-border/70">
              <Search className="absolute left-5 top-5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Search landlords..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="flex-1 overflow-y-auto">
              {visible.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => open(t.id)}
                  className={cn(
                    "w-full text-left px-4 py-3 border-b border-border/50 hover:bg-muted/40",
                    t.id === selectedId && "bg-primary/10",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("truncate text-sm", t.unread ? "font-semibold" : "font-medium")}>{nameOf(t)}</span>
                    {t.unread > 0 && (
                      <span className="rounded-full bg-primary px-2 text-xs text-primary-foreground">{t.unread}</span>
                    )}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {t.last ? `${t.last.direction === "OUT" ? "You: " : ""}${t.last.subject}` : t.email}
                  </div>
                </button>
              ))}
              {!visible.length && <p className="p-4 text-sm text-muted-foreground">No landlords found</p>}
            </div>
          </div>

          <div className={cn("surface flex-col h-[70vh]", selected ? "flex" : "hidden lg:flex")}>
            {!selected ? (
              <div className="m-auto text-center text-muted-foreground">
                <Mail className="mx-auto mb-2 h-8 w-8" />
                <p className="text-sm">Select a landlord to read or write mail</p>
              </div>
            ) : (
              <>
                <div className="border-b border-border/70 px-4 py-3">
                  <Button variant="ghost" size="sm" className="lg:hidden -ml-3" onClick={() => { selectedRef.current = null; setSelectedId(null); }}>
                    Back
                  </Button>
                  <div className="font-medium">{nameOf(selected)}</div>
                  <div className="text-xs text-muted-foreground">{selected.email}</div>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={cn(
                        "max-w-[85%] rounded-lg border border-border/70 p-3",
                        m.direction === "OUT" ? "ml-auto bg-primary/10" : "bg-card",
                      )}
                    >
                      <div className="text-sm font-medium">{m.subject}</div>
                      <div className="mt-1 whitespace-pre-wrap break-words text-sm">{m.body}</div>
                      <div className="mt-2 text-xs text-muted-foreground">
                        {m.direction === "OUT" ? "Sent" : "Received"} {when(m.sentAt)}
                      </div>
                    </div>
                  ))}
                  {!messages.length && <p className="text-sm text-muted-foreground">No mail yet</p>}
                </div>
                <div className="border-t border-border/70 p-3 space-y-2">
                  <Input placeholder={defaultSubject || "Subject"} maxLength={250} value={subject} onChange={(e) => setSubject(e.target.value)} />
                  <Textarea placeholder="Write your message..." rows={3} maxLength={20000} value={body} onChange={(e) => setBody(e.target.value)} />
                  <div className="flex justify-end">
                    <Button onClick={send} disabled={!configured || sending}>
                      <Send className="mr-2 h-4 w-4" />
                      {sending ? "Sending..." : "Send"}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default LandlordMails;
