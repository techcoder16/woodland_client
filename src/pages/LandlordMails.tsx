import { useCallback, useEffect, useRef, useState } from "react";
import { Inbox, Mail, PenSquare, RefreshCw, Reply, Search, Send, X } from "lucide-react";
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
  fromAddress: string;
  toAddress: string;
  sentAt: string;
}

const nameOf = (t: Thread) =>
  t.companyName || [t.firstName, t.lastName].filter(Boolean).join(" ") || t.email;

const initials = (name: string) =>
  name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

const day = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

// A reply carries the whole earlier conversation underneath; keep it folded.
const splitQuoted = (body: string) => {
  const at = body.search(/^(>|On .{5,200}wrote:|-{3,} ?Original Message|_{10,}|From: .+)/m);
  return at > 0 ? [body.slice(0, at).trim(), body.slice(at).trim()] : [body.trim(), ""];
};

const Avatar = ({ name, className }: { name: string; className?: string }) => (
  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary", className)}>
    {initials(name)}
  </span>
);

const LandlordMails = () => {
  const [configured, setConfigured] = useState(true);
  const [mailbox, setMailbox] = useState<string | null>(null);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [composing, setComposing] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const selectedRef = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const selected = threads.find((t) => t.id === selectedId);

  const loadThreads = useCallback(async () => {
    const { data, error } = await get<Thread[]>("vendor-mail/threads");
    setLoading(false);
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

  const refresh = useCallback(async () => {
    await loadThreads();
    if (selectedRef.current) await loadMessages(selectedRef.current);
  }, [loadThreads, loadMessages]);

  useEffect(() => {
    get<{ configured: boolean; mailbox: string | null }>("vendor-mail/status").then(({ data }) => {
      if (!data) return;
      setConfigured(data.configured);
      setMailbox(data.mailbox);
      // Fetch replies as soon as the page opens, not only on the server's schedule.
      if (data.configured) post("vendor-mail/sync", {}).then(refresh);
    });
    loadThreads();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, [loadThreads, refresh]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  const open = (id: string | null) => {
    selectedRef.current = id;
    setSelectedId(id);
    setMessages([]);
    setComposing(false);
    setSubject("");
    setBody("");
    if (id) loadMessages(id);
  };

  const checkReplies = async () => {
    setSyncing(true);
    const { data, error } = await post<{ imported: number }>("vendor-mail/sync", {});
    setSyncing(false);
    if (error) return void toast.error(error.message);
    toast.success(data?.imported ? `New replies: ${data.imported}` : "No new replies");
    refresh();
  };

  const compose = (replySubject?: string) => {
    setSubject(replySubject ? `Re: ${replySubject.replace(/^(re:\s*)+/i, "")}` : "");
    setComposing(true);
  };

  const send = async () => {
    if (!selected) return;
    if (!subject.trim() || !body.trim()) return void toast.error("Enter a subject and a message");
    setSending(true);
    const { error } = await post(`vendor-mail/${selected.id}/send`, { subject: subject.trim(), body });
    setSending(false);
    if (error) return void toast.error(error.message);
    toast.success(`Mail sent to ${nameOf(selected)}`);
    setComposing(false);
    setSubject("");
    setBody("");
    loadMessages(selected.id);
  };

  const term = search.trim().toLowerCase();
  const totalUnread = threads.reduce((n, t) => n + t.unread, 0);
  const visible = threads.filter(
    (t) => (!unreadOnly || t.unread > 0) && `${nameOf(t)} ${t.email} ${t.last?.subject ?? ""}`.toLowerCase().includes(term),
  );

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h1 className="hero-stat text-[2rem]">Landlord Mails</h1>
            <p className="text-sm text-muted-foreground">
              {mailbox ? `Sending and receiving as ${mailbox}` : "Write to landlords and read their replies"}
            </p>
          </div>
          <Button variant="outline" onClick={checkReplies} disabled={!configured || syncing}>
            <RefreshCw className={cn("mr-2 h-4 w-4", syncing && "animate-spin")} />
            Check replies
          </Button>
        </div>

        {!configured && (
          <div className="surface border-l-4 border-l-primary p-4 text-sm">
            Mail is not set up yet. Ask your administrator to add the Microsoft 365 settings.
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
          <aside className={cn("surface flex-col h-[74vh] overflow-hidden", selected ? "hidden lg:flex" : "flex")}>
            <div className="space-y-2 border-b border-border/70 p-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input className="pl-9" placeholder="Search landlords or subjects" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant={unreadOnly ? "ghost" : "secondary"} onClick={() => setUnreadOnly(false)}>
                  All
                </Button>
                <Button size="sm" variant={unreadOnly ? "secondary" : "ghost"} onClick={() => setUnreadOnly(true)}>
                  Unread{totalUnread > 0 && ` (${totalUnread})`}
                </Button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              {visible.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => open(t.id)}
                  className={cn(
                    "flex w-full items-center gap-3 border-b border-l-2 border-b-border/50 border-l-transparent px-3 py-3 text-left hover:bg-muted/40",
                    t.id === selectedId && "border-l-primary bg-primary/5",
                  )}
                >
                  <Avatar name={nameOf(t)} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn("truncate text-sm", t.unread ? "font-semibold" : "font-medium")}>{nameOf(t)}</span>
                      {t.last && <span className="shrink-0 text-xs text-muted-foreground">{day(t.last.sentAt)}</span>}
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("truncate text-xs", t.unread ? "text-foreground" : "text-muted-foreground")}>
                        {t.last ? `${t.last.direction === "OUT" ? "You: " : ""}${t.last.subject}` : t.email}
                      </span>
                      {t.unread > 0 && (
                        <span className="shrink-0 rounded-full bg-primary px-2 text-xs font-medium text-primary-foreground">{t.unread}</span>
                      )}
                    </span>
                  </span>
                </button>
              ))}
              {!visible.length && (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  {loading ? "Loading..." : unreadOnly ? "No unread mail" : "No landlords with an email address found"}
                </p>
              )}
            </div>
          </aside>

          <section className={cn("surface flex-col h-[74vh] overflow-hidden", selected ? "flex" : "hidden lg:flex")}>
            {!selected ? (
              <div className="m-auto px-6 text-center">
                <Inbox className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
                <p className="font-medium">Choose a landlord</p>
                <p className="text-sm text-muted-foreground">Their mails and replies show here.</p>
              </div>
            ) : (
              <>
                <header className="flex items-center gap-3 border-b border-border/70 px-4 py-3">
                  <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => open(null)}>
                    Back
                  </Button>
                  <Avatar name={nameOf(selected)} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{nameOf(selected)}</div>
                    <div className="truncate text-xs text-muted-foreground">{selected.email}</div>
                  </div>
                  <Button size="sm" onClick={() => compose()} disabled={!configured}>
                    <PenSquare className="mr-2 h-4 w-4" />
                    New mail
                  </Button>
                </header>

                <div className="flex-1 space-y-3 overflow-y-auto bg-muted/20 p-4">
                  {messages.map((m, i) => {
                    const [text, quoted] = splitQuoted(m.body);
                    const incoming = m.direction === "IN";
                    const from = incoming ? nameOf(selected) : "You";
                    return (
                      <div key={m.id} className="space-y-3">
                        {(i === 0 || day(messages[i - 1].sentAt) !== day(m.sentAt)) && (
                          <div className="text-center text-xs font-medium text-muted-foreground">{day(m.sentAt)}</div>
                        )}
                        <article className={cn("rounded-lg border bg-card p-4 shadow-sm", incoming ? "border-primary/40" : "border-border/70")}>
                          <div className="flex items-start gap-3">
                            <Avatar name={from} className={cn("h-8 w-8 text-xs", !incoming && "bg-muted text-muted-foreground")} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="truncate text-sm font-semibold">{from}</span>
                                <span className="shrink-0 text-xs text-muted-foreground">{time(m.sentAt)}</span>
                              </div>
                              <div className="truncate text-xs text-muted-foreground">
                                {m.fromAddress} to {m.toAddress}
                              </div>
                            </div>
                          </div>
                          <h3 className="mt-3 text-sm font-medium">{m.subject}</h3>
                          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">{text}</p>
                          {quoted && (
                            <details className="mt-2 text-xs text-muted-foreground">
                              <summary className="cursor-pointer">Show earlier text</summary>
                              <p className="mt-2 whitespace-pre-wrap break-words border-l-2 border-border pl-3">{quoted}</p>
                            </details>
                          )}
                          {incoming && (
                            <Button variant="outline" size="sm" className="mt-3" onClick={() => compose(m.subject)} disabled={!configured}>
                              <Reply className="mr-2 h-4 w-4" />
                              Reply
                            </Button>
                          )}
                        </article>
                      </div>
                    );
                  })}
                  {!messages.length && (
                    <div className="py-12 text-center">
                      <Mail className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">No mail with this landlord yet. Press "New mail" to start.</p>
                    </div>
                  )}
                  <div ref={endRef} />
                </div>

                {composing && (
                  <div className="space-y-2 border-t border-border/70 p-4">
                    <div className="flex items-center justify-between">
                      <span className="truncate text-sm font-medium">To: {selected.email}</span>
                      <Button variant="ghost" size="sm" aria-label="Close" onClick={() => setComposing(false)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    <Input placeholder="Subject" maxLength={250} value={subject} onChange={(e) => setSubject(e.target.value)} />
                    <Textarea placeholder="Write your message..." rows={6} maxLength={20000} value={body} onChange={(e) => setBody(e.target.value)} autoFocus />
                    <div className="flex justify-end">
                      <Button onClick={send} disabled={!configured || sending}>
                        <Send className="mr-2 h-4 w-4" />
                        {sending ? "Sending..." : "Send"}
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default LandlordMails;
