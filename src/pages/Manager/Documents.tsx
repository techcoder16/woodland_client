import { confirmDialog } from "@/components/ConfirmHost";
import { SortableTh, sortRows, useSort } from "@/components/SortableTh";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Flame, FileText, Loader2, Plus, ShieldCheck, Trash2, Upload, Wand2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FileDropZone from "@/components/FileDropZone";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { get, post, patch, del } from "@/helper/api";
import { openStoredFile, uploadFileOnce } from "@/helper/fileUpload";


const DOC_TYPES = [
  { value: "GAS_SAFETY", label: "Gas Safety Certificate" },
  { value: "ELECTRICAL_SAFETY", label: "Electrical Installation Condition Report (EICR)" },
  { value: "EPC", label: "Energy Performance Certificate (EPC)" },
  { value: "PROPERTY_LICENSE", label: "Property License" },
  { value: "FIRE_RISK_ASSESSMENT", label: "Fire Risk Assessment" },
  { value: "OTHER", label: "Other" },
];

// The four certificates required on (almost) every property — shown as
// fixed rows with inline issue/expiry date editing, mirroring the
// "Compliance Information" step of the property wizard. Anything else
// (insurance, licences, ad-hoc certs) is added freely in the list below.
const MANDATORY_TYPES = [
  { value: "GAS_SAFETY", label: "Gas Safety Certificate", hint: "Required (gas present at property)", icon: Flame, iconClass: "bg-orange-100 text-orange-600" },
  { value: "ELECTRICAL_SAFETY", label: "Electrical Installation Condition Report (EICR)", hint: "Required", icon: Zap, iconClass: "bg-amber-100 text-amber-600" },
  { value: "EPC", label: "Energy Performance Certificate (EPC)", hint: "Required", icon: ShieldCheck, iconClass: "bg-blue-100 text-blue-600" },
  { value: "FIRE_RISK_ASSESSMENT", label: "Fire Risk Assessment", hint: "Required for this property type", icon: AlertTriangle, iconClass: "bg-red-100 text-red-600" },
] as const;

// Short badge for the fixed compliance rows / overview panel — a tighter
// three-state read than expiryStatus()'s longer "Expires in Nd" text.
function shortStatus(expiryDate?: string) {
  if (!expiryDate) return { label: "Not uploaded", className: "bg-slate-100 text-slate-600 border-transparent" };
  const days = Math.ceil((new Date(expiryDate).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: "Expired", className: "bg-red-100 text-red-700 border-transparent" };
  if (days <= 30) return { label: "Expiring Soon", className: "bg-amber-100 text-amber-700 border-transparent" };
  return { label: "Valid", className: "bg-emerald-100 text-emerald-700 border-transparent" };
}

// Property licence options when uploading.
export const LICENCE_TYPES = [
  { value: "SELECTIVE", label: "Selective Licence" },
  { value: "ADDITIONAL", label: "Additional Licence" },
  { value: "HMO", label: "HMO Licence" },
  { value: "EXEMPTION", label: "Exemption" },
];
export const LICENCE_LABELS: Record<string, string> = { COUNCIL: "Council Licence", ...Object.fromEntries(LICENCE_TYPES.map((t) => [t.value, t.label])) };

// Energy performance grades on an EPC (A is best).
export const EPC_GRADES = ["A", "B", "C", "D", "E", "F", "G"];
const GRADE_CLASS: Record<string, string> = {
  A: "bg-emerald-600 text-white", B: "bg-green-500 text-white", C: "bg-lime-500 text-white",
  D: "bg-yellow-400 text-black", E: "bg-amber-500 text-white", F: "bg-orange-600 text-white", G: "bg-red-600 text-white",
};
export function EpcGradeBadge({ grade }: { grade?: string | null }) {
  if (!grade) return null;
  return <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded px-1.5 text-xs font-bold ${GRADE_CLASS[grade] || "bg-slate-200"}`} title={`EPC grade ${grade}`}>{grade}</span>;
}

type ComplianceDoc = {
  id: string;
  docType: string;
  label?: string;
  licenceType?: string;
  epcGrade?: string | null;
  borough?: string;
  startDate?: string;
  expiryDate?: string;
  fileId?: string;
  fileName?: string;
  notes?: string;
};

type PropertyDoc = {
  id: string;
  title: string;
  documentDate?: string;
  fileId?: string;
  fileName?: string;
  extractedByOcr?: boolean;
  ocrSummary?: string;
  kind?: string | null;
  status?: "DRAFT" | "PUBLISHED";
};

function expiryStatus(expiryDate?: string) {
  if (!expiryDate) return { label: "No expiry set", tone: "outline" as const };
  const days = Math.ceil((new Date(expiryDate).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: "Expired", tone: "destructive" as const };
  if (days <= 30) return { label: `Expires in ${days}d`, tone: "destructive" as const };
  if (days <= 90) return { label: `Expires in ${days}d`, tone: "secondary" as const };
  return { label: `Valid until ${new Date(expiryDate).toLocaleDateString("en-GB")}`, tone: "outline" as const };
}

// Files live in private S3; View/Download fetch a short-lived signed link.
function FileLinks({ fileId, fileName, showName }: { fileId: string; fileName?: string; showName?: boolean }) {
  const open = (download: boolean) =>
    openStoredFile(fileId, { download }).catch(() => toast.error("This file is no longer available — please upload it again."));
  return (
    <span className="inline-flex items-center gap-3 text-xs">
      <button type="button" className="text-primary underline" onClick={() => void open(false)}>
        View{showName ? ` ${fileName || "file"}` : ""}
      </button>
      <button type="button" className="inline-flex items-center gap-1 text-primary underline" onClick={() => void open(true)}>
        <Download className="h-3 w-3" />Download
      </button>
    </span>
  );
}

type CertificateValidity = {
  status: "VALID" | "EXPIRING_SOON" | "EXPIRED" | "NOT_YET_VALID" | "UNKNOWN";
  isValid: boolean | null;
  daysRemaining: number | null;
  reason: string;
};

type ExtractedCertificate = {
  docType?: string;
  issueDate?: string;
  expiryDate?: string;
  certificateNumber?: string;
  issuedBy?: string;
  licenceType?: string;
  borough?: string;
  validity?: CertificateValidity;
};

/**
 * Runs a certificate through OCR (via the API server — the OCR service is
 * never called from the browser) and returns the dates it found.
 *
 * Shared by the fixed compliance rows and the "other certificates" modal so
 * both report validity the same way.
 */
async function runCertificateOcr(file: File): Promise<ExtractedCertificate | null> {
  const { id: fileId } = await uploadFileOnce(file, { category: "compliance", entityType: "property" });
  const { data, error } = await post<any>("property-management/compliance/extract-dates", { fileId });
  if (error) throw new Error(error.message);
  return (data?.data as ExtractedCertificate) ?? null;
}

/** Reports the OCR verdict as a toast, colour-coded by how urgent it is. */
function reportValidity(name: string, found: ExtractedCertificate | null) {
  const validity = found?.validity;
  if (!validity || validity.status === "UNKNOWN") {
    toast.warning(`${name}: no expiry date could be read — please enter it manually.`);
    return;
  }
  if (validity.status === "EXPIRED" || validity.status === "NOT_YET_VALID") {
    toast.error(`${name}: ${validity.reason}`);
    return;
  }
  if (validity.status === "EXPIRING_SOON") {
    toast.warning(`${name}: ${validity.reason}`);
    return;
  }
  toast.success(`${name}: ${validity.reason}`);
}

// One fixed compliance row (Gas Safety / EICR / EPC / Fire Risk). Picking a
// file reads its dates with OCR and stages them; nothing is written until
// Save, and Discard drops the staged file and dates. (Saving on pick meant a
// file landed on the server before the user had checked it — and, on a
// screen still showing the previous property, on the wrong property.)
function MandatoryCertRow({ config, doc, propertyId, onSaved }: {
  config: (typeof MANDATORY_TYPES)[number];
  doc?: ComplianceDoc;
  propertyId: string;
  onSaved: () => void;
}) {
  const savedStart = doc?.startDate ? doc.startDate.slice(0, 10) : "";
  const savedExpiry = doc?.expiryDate ? doc.expiryDate.slice(0, 10) : "";
  const [startDate, setStartDate] = useState(savedStart);
  const [expiryDate, setExpiryDate] = useState(savedExpiry);
  const savedGrade = doc?.epcGrade || "";
  const [epcGrade, setEpcGrade] = useState(savedGrade);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const Icon = config.icon;
  const status = shortStatus(expiryDate);
  const isEpc = config.value === "EPC";
  const dirty = !!pendingFile || startDate !== savedStart || expiryDate !== savedExpiry || (isEpc && epcGrade !== savedGrade);

  const discard = () => {
    setStartDate(savedStart);
    setExpiryDate(savedExpiry);
    setEpcGrade(savedGrade);
    setPendingFile(null);
  };
  useEffect(discard, [doc?.id, savedStart, savedExpiry, savedGrade]); // eslint-disable-line react-hooks/exhaustive-deps

  const upsert = async (fields: { startDate?: string; expiryDate?: string; file?: File | null }) => {
    // Nothing to record yet — don't create an empty certificate row.
    if (!doc && !fields.file && !fields.startDate && !fields.expiryDate && !epcGrade) return;
    setBusy(true);
    try {
      // propertyId is always sent: on update the server refuses a
      // certificate that isn't this property's own.
      const payload: Record<string, string> = { propertyId };
      if (!doc) payload.docType = config.value;
      // Only send dates that actually parse — the server validates these with
      // @IsDateString(), so a blank or half-typed date value would 422 the
      // whole upload and lose the file with it.
      const isoDate = (value?: string) => {
        if (!value) return null;
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
      };
      const startIso = isoDate(fields.startDate);
      const expiryIso = isoDate(fields.expiryDate);
      if (startIso) payload.startDate = startIso;
      if (expiryIso) payload.expiryDate = expiryIso;
      if (isEpc) payload.epcGrade = epcGrade;
      if (fields.file) payload.fileId = (await uploadFileOnce(fields.file, { category: "compliance", entityType: "property", propertyId })).id;

      const { error } = doc
        ? await patch(`property-management/compliance/${doc.id}`, payload)
        : await post("property-management/compliance", payload);
      if (error) throw new Error(error.message);
      setPendingFile(null);
      toast.success(`${config.label} saved.`);
      onSaved();
    } catch (error: any) {
      toast.error(error.message || `Failed to save ${config.label}.`);
    } finally {
      setBusy(false);
    }
  };

  const save = () => void upsert({ startDate, expiryDate, file: pendingFile });

  /**
   * Picking a certificate only stages the file. Reading its dates with OCR
   * is the user's choice ("Get dates via OCR"); otherwise they type them in.
   * Either way nothing is saved until Save.
   */
  const onFilePicked = (file: File) => setPendingFile(file);

  const readDatesWithOcr = async () => {
    if (!pendingFile) return;
    setReading(true);
    let found: ExtractedCertificate | null = null;
    try {
      found = await runCertificateOcr(pendingFile);
      if (!found?.issueDate && !found?.expiryDate) toast.warning(`${config.label}: OCR found no dates — please enter them manually.`);
    } catch (error: any) {
      toast.error(error?.message || `Couldn't read ${config.label} — please enter the dates manually.`);
    } finally {
      setReading(false);
    }

    if (found?.issueDate) setStartDate(found.issueDate.slice(0, 10));
    if (found?.expiryDate) setExpiryDate(found.expiryDate.slice(0, 10));
    // A gas certificate dropped on the EPC row (say) is caught before it's saved.
    if (found?.docType && found.docType !== config.value && found.docType !== "OTHER") {
      const detected = DOC_TYPES.find((t) => t.value === found!.docType)?.label || found.docType;
      toast.warning(`This looks like a ${detected}, not ${config.label}. Check the file before saving.`, { duration: 8000 });
    } else if (found) {
      reportValidity(config.label, found);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-4 border-b py-4 last:border-0">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${config.iconClass}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-[220px] flex-1">
        <p className="font-medium">{config.label}</p>
        <p className="text-xs text-muted-foreground">{config.hint}</p>
      </div>
      <div className="flex items-center gap-2">
        <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.gif" className="hidden" onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFilePicked(f);
          e.target.value = "";
        }} />
        <Button type="button" size="sm" variant="outline" disabled={busy || reading} onClick={() => fileInputRef.current?.click()}>
          <Upload className="mr-1.5 h-3.5 w-3.5" />
          {doc?.fileId || pendingFile ? "Replace File" : "Upload Certificate"}
        </Button>
        {pendingFile && (
          <Button type="button" size="sm" variant="outline" disabled={busy || reading} onClick={() => void readDatesWithOcr()} title="Read the issue and expiry dates from this file">
            {reading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Wand2 className="mr-1.5 h-3.5 w-3.5" />}
            {reading ? "Reading dates…" : "Get dates via OCR"}
          </Button>
        )}
        {pendingFile
          ? <span className="max-w-[10rem] truncate text-xs text-amber-700" title={pendingFile.name}>{pendingFile.name}</span>
          : doc?.fileId && <FileLinks fileId={doc.fileId} fileName={doc.fileName} />}
      </div>
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Issue Date</Label>
        <Input type="date" className="h-8 w-36" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Expiry Date</Label>
        <Input type="date" className="h-8 w-36" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
      </div>
      {isEpc && (
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">EPC Grade</Label>
          <Select value={epcGrade || undefined} onValueChange={setEpcGrade}>
            <SelectTrigger aria-label="EPC grade" className="h-8 w-28"><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              {EPC_GRADES.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      <Badge className={status.className}>{status.label}</Badge>
      {dirty && (
        <div className="flex w-full items-center justify-end gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <span className="mr-auto">Unsaved changes{pendingFile ? ` — new file ${pendingFile.name}` : ""}</span>
          <Button type="button" size="sm" variant="ghost" className="h-7" disabled={busy || reading} onClick={discard}>Discard</Button>
          <Button type="button" size="sm" className="h-7" disabled={busy || reading} onClick={save}>
            {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Save
          </Button>
        </div>
      )}
    </div>
  );
}

export function CertificatesSection({ propertyId }: { propertyId: string }) {
  const [docs, setDocs] = useState<ComplianceDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ docType: "OTHER", label: "", licenceType: "", borough: "", startDate: "", expiryDate: "", notes: "" });
  const [file, setFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // The property whose certificates are on screen. A response for any other
  // property (the user switched while it loaded) is dropped, so a row can
  // never hold another property's certificate and save over it.
  const currentProperty = useRef(propertyId);
  currentProperty.current = propertyId;

  const load = async () => {
    const requestedFor = propertyId;
    setLoading(true);
    const { data } = await get<{ data: ComplianceDoc[] }>(`property-management/compliance/${requestedFor}`);
    if (currentProperty.current !== requestedFor) return;
    setDocs(data?.data || []);
    setLoading(false);
  };

  useEffect(() => {
    setDocs([]);
    if (propertyId) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId]);

  const resetForm = () => {
    setForm({ docType: "OTHER", label: "", licenceType: "", borough: "", startDate: "", expiryDate: "", notes: "" });
    setFile(null);
  };

  // Runs the uploaded certificate through Woodland OCR to suggest issue/
  // expiry dates and a document type — the user still reviews and can
  // correct anything before saving.
  const extractDates = async (target?: File) => {
    const source = target ?? file;
    if (!source) return;
    setExtracting(true);
    try {
      const found = await runCertificateOcr(source);
      if (!found) {
        toast.error("OCR couldn't read this document. Enter the dates manually.");
        return;
      }
      setForm((f) => ({
        ...f,
        docType: DOC_TYPES.some((t) => t.value === found.docType) ? found.docType! : f.docType,
        startDate: found.issueDate ? found.issueDate.slice(0, 10) : f.startDate,
        expiryDate: found.expiryDate ? found.expiryDate.slice(0, 10) : f.expiryDate,
        licenceType: LICENCE_TYPES.some((t) => t.value === found.licenceType) ? found.licenceType : f.licenceType,
        borough: found.borough || f.borough,
      }));
      reportValidity("Certificate", found);
    } catch (error: any) {
      toast.error(error.message || "Failed to extract dates from this document.");
    } finally {
      setExtracting(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload: Record<string, string> = { propertyId, docType: form.docType };
      if (form.label) payload.label = form.label;
      if (form.docType === "PROPERTY_LICENSE") {
        if (form.licenceType) payload.licenceType = form.licenceType;
        if (form.borough.trim()) payload.borough = form.borough.trim();
      }
      // A half-typed or invalid date must not 422 the save (see MandatoryCertRow).
      const isoDate = (value?: string) => {
        if (!value) return null;
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
      };
      const startIso = isoDate(form.startDate);
      const expiryIso = isoDate(form.expiryDate);
      if (startIso) payload.startDate = startIso;
      if (expiryIso) payload.expiryDate = expiryIso;
      if (form.notes) payload.notes = form.notes;
      if (file) payload.fileId = (await uploadFileOnce(file, { category: "compliance", entityType: "property", propertyId })).id;

      const { error } = await post("property-management/compliance", payload);
      if (error) throw new Error(error.message);

      toast.success("Compliance document saved.");
      setModalOpen(false);
      resetForm();
      void load();
    } catch (error: any) {
      toast.error(error.message || "Failed to save compliance document.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!await confirmDialog("Delete this compliance document? This can be restored by support if needed.")) return;
    const { error } = await del(`property-management/compliance/${id}`);
    if (error) {
      toast.error(error.message || "Failed to delete document.");
      return;
    }
    toast.success("Document deleted.");
    void load();
  };

  // Only the first row per mandatory docType is shown fixed; any extra rows
  // of that type (unlikely, but possible via re-upload flows) fall through
  // to the free-form "Other certificates" list below so nothing is hidden.
  const mandatoryDocs = new Map<string, ComplianceDoc | undefined>(MANDATORY_TYPES.map((m) => [m.value, docs.find((d) => d.docType === m.value)]));
  const otherDocs = docs.filter((d) => {
    const claimedByMandatory = mandatoryDocs.get(d.docType);
    return !(claimedByMandatory && claimedByMandatory.id === d.id);
  });
  const mandatoryCount = MANDATORY_TYPES.length;
  const mandatoryValidCount = MANDATORY_TYPES.filter((m) => {
    const d = mandatoryDocs.get(m.value);
    return d?.expiryDate && shortStatus(d.expiryDate).label === "Valid";
  }).length;
  const allMandatoryComplete = MANDATORY_TYPES.every((m) => mandatoryDocs.get(m.value)?.expiryDate);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">Certificates &amp; Compliance</h3>
        <p className="text-sm text-muted-foreground">Upload certificates and track issue/expiry dates — status updates automatically.</p>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="surface p-5">
            <h4 className="mb-1 text-sm font-semibold uppercase text-muted-foreground">Safety Certificates</h4>
            <div>
              {MANDATORY_TYPES.map((config) => (
                <MandatoryCertRow key={`${propertyId}-${config.value}`} config={config} doc={mandatoryDocs.get(config.value)} propertyId={propertyId} onSaved={load} />
              ))}
            </div>
          </div>

          <div className="surface p-5 space-y-3 h-fit">
            <h4 className="font-semibold">Compliance Overview</h4>
            {MANDATORY_TYPES.map((config) => {
              const d = mandatoryDocs.get(config.value);
              const status = shortStatus(d?.expiryDate);
              return (
                <div key={config.value} className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{config.label.replace(/ \(.*\)$/, "")}</span>
                  <span className="flex items-center gap-2">{config.value === "EPC" && <EpcGradeBadge grade={d?.epcGrade} />}<Badge className={status.className}>{status.label}</Badge></span>
                </div>
              );
            })}
            <div className={`flex items-center gap-2 rounded-md border p-2.5 text-xs ${allMandatoryComplete ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>
              {allMandatoryComplete ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
              {allMandatoryComplete ? "All mandatory items are complete." : `${mandatoryValidCount} of ${mandatoryCount} mandatory certificates are valid.`}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <div>
          <h4 className="font-semibold">Other Certificates</h4>
          <p className="text-xs text-muted-foreground">Insurance, licences, and any other compliance documents.</p>
        </div>
        <Button onClick={() => setModalOpen(true)}><Plus className="mr-2 h-4 w-4" />Add certificate</Button>
      </div>

      {!loading && !otherDocs.length && (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No other certificates uploaded for this property yet.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {otherDocs.map((doc) => {
          const status = expiryStatus(doc.expiryDate);
          const typeLabel = DOC_TYPES.find((t) => t.value === doc.docType)?.label || doc.docType;
          return (
            <div key={doc.id} className="rounded-lg border p-4 space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium flex items-center gap-2"><FileText className="h-4 w-4 text-primary" />{doc.label || typeLabel}</p>
                  <p className="text-xs text-muted-foreground">
                    {typeLabel}
                    {doc.licenceType ? ` · ${LICENCE_LABELS[doc.licenceType] || doc.licenceType}` : ""}
                    {doc.borough ? ` · ${doc.borough}` : ""}
                  </p>
                </div>
                <Button size="icon" variant="ghost" onClick={() => void remove(doc.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
              <div className="flex items-center gap-2 text-xs">
                {status.tone === "destructive" && <AlertTriangle className="h-3.5 w-3.5 text-destructive" />}
                <Badge variant={status.tone}>{status.label}</Badge>
              </div>
              {doc.startDate && <p className="text-xs text-muted-foreground">Start: {new Date(doc.startDate).toLocaleDateString("en-GB")}</p>}
              {doc.notes && <p className="text-xs text-muted-foreground">{doc.notes}</p>}
              {doc.fileId && <FileLinks fileId={doc.fileId} fileName={doc.fileName} showName />}
            </div>
          );
        })}
      </div>

      <Dialog open={modalOpen} onOpenChange={(open) => { setModalOpen(open); if (!open) resetForm(); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add certificate</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Document type *</Label>
              <Select value={form.docType} onValueChange={(value) => setForm((f) => ({ ...f, docType: value }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DOC_TYPES.filter((t) => !MANDATORY_TYPES.some((m) => m.value === t.value)).map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {form.docType === "OTHER" && (
              <div className="space-y-1"><Label>Label</Label><Input value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} placeholder="e.g. HMO License" /></div>
            )}
            {form.docType === "PROPERTY_LICENSE" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Licence type</Label>
                  <Select value={form.licenceType || undefined} onValueChange={(value) => setForm((f) => ({ ...f, licenceType: value }))}>
                    <SelectTrigger><SelectValue placeholder="Select licence type" /></SelectTrigger>
                    <SelectContent>{LICENCE_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Council / Borough</Label>
                  <Input value={form.borough} onChange={(e) => setForm((f) => ({ ...f, borough: e.target.value }))} placeholder="Council that issued it" />
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Start date</Label><Input type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} /></div>
              <div className="space-y-1"><Label>Expiry date</Label><Input type="date" value={form.expiryDate} onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))} /></div>
            </div>
            <div className="space-y-1"><Label>Notes</Label><Input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Optional" /></div>
            <div className="space-y-1">
              <Label>Certificate file</Label>
              {/* Choosing a file only attaches it; reading the type and dates
                  with OCR is optional ("Get dates via OCR"). */}
              <FileDropZone file={file} onFile={setFile} disabled={extracting} />
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" disabled={!file || extracting} onClick={() => void extractDates()}>
                  {extracting ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Wand2 className="mr-1.5 h-3.5 w-3.5" />}
                  {extracting ? "Reading dates…" : "Get dates via OCR"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {extracting ? "Reading the document — this can take up to a minute…" : "Optional: let OCR fill in the type and dates, or enter them yourself."}
              </p>
            </div>
            <Button className="w-full" onClick={save} disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              Save document
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Every property licence (Council / Selective / HMO) held for this property, with add and delete. */
export function LicencesSection({ propertyId, borough = "" }: { propertyId: string; borough?: string }) {
  const { sort: sort, toggle: toggle } = useSort();
  const [docs, setDocs] = useState<ComplianceDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // The council / borough comes from the property, so a new licence starts with it.
  const empty = { licenceType: "", borough, startDate: "", expiryDate: "", notes: "" };
  const [form, setForm] = useState(empty);
  useEffect(() => { setForm((f) => (f.borough ? f : { ...f, borough })); }, [borough]);
  const [file, setFile] = useState<File | null>(null);

  const load = async () => {
    setLoading(true);
    const { data } = await get<{ data: ComplianceDoc[] }>(`property-management/compliance/${propertyId}`);
    setDocs((data?.data || []).filter((d) => d.docType === "PROPERTY_LICENSE"));
    setLoading(false);
  };
  useEffect(() => { setDocs([]); if (propertyId) void load(); }, [propertyId]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!form.licenceType) return toast.error("Choose the licence type.");
    setSaving(true);
    try {
      const iso = (v: string) => { const d = new Date(v); return v && !Number.isNaN(d.getTime()) ? d.toISOString() : null; };
      const payload: Record<string, string> = { propertyId, docType: "PROPERTY_LICENSE", licenceType: form.licenceType };
      if (form.borough.trim()) payload.borough = form.borough.trim();
      if (iso(form.startDate)) payload.startDate = iso(form.startDate)!;
      if (iso(form.expiryDate)) payload.expiryDate = iso(form.expiryDate)!;
      if (form.notes) payload.notes = form.notes;
      if (file) payload.fileId = (await uploadFileOnce(file, { category: "compliance", entityType: "property", propertyId })).id;
      const { error } = await post("property-management/compliance", payload);
      if (error) throw new Error(error.message);
      toast.success("Licence saved.");
      setOpen(false); setForm(empty); setFile(null);
      void load();
    } catch (e: any) {
      toast.error(e.message || "Could not save the licence.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!await confirmDialog("Delete this licence?")) return;
    const { error } = await del(`property-management/compliance/${id}`);
    if (error) return toast.error(error.message || "Could not delete the licence.");
    toast.success("Licence deleted.");
    void load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">Licences</h3>
          <p className="text-sm text-muted-foreground">Council, Selective, Additional and HMO licences and exemptions for this property, with their dates and status.</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="mr-2 h-4 w-4" />Add licence</Button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : docs.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No licences added for this property yet.</div>
      ) : (
        <div className="surface overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <SortableTh sortKey="licence" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Licence</SortableTh>
                <SortableTh sortKey="borough" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Council / Borough</SortableTh>
                <SortableTh sortKey="start" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Start</SortableTh>
                <SortableTh sortKey="expiry" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Expiry</SortableTh>
                <SortableTh sortKey="status" sort={sort} onSort={toggle} className="px-4 py-3 font-medium">Status</SortableTh>
                <th className="px-4 py-3 font-medium">File</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {sortRows(docs, sort, (d: any, k) => k==='licence' ? ((d.licenceType && LICENCE_LABELS[d.licenceType]) || 'Licence') : k==='borough' ? d.borough : k==='start' ? d.startDate : k==='expiry' ? d.expiryDate : k==='status' ? shortStatus(d.expiryDate).label : null).map((d) => {
                const st = shortStatus(d.expiryDate);
                return (
                  <tr key={d.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium">{(d.licenceType && LICENCE_LABELS[d.licenceType]) || "Licence"}</td>
                    <td className="px-4 py-3">{d.borough || "-"}</td>
                    <td className="px-4 py-3">{d.startDate ? new Date(d.startDate).toLocaleDateString("en-GB") : "-"}</td>
                    <td className="px-4 py-3">{d.expiryDate ? new Date(d.expiryDate).toLocaleDateString("en-GB") : "-"}</td>
                    <td className="px-4 py-3"><Badge className={st.className}>{st.label}</Badge></td>
                    <td className="px-4 py-3">{d.fileId ? <FileLinks fileId={d.fileId} fileName={d.fileName} /> : "-"}</td>
                    <td className="px-4 py-3 text-right"><Button size="icon" variant="ghost" aria-label="Delete licence" onClick={() => void remove(d.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setForm(empty); setFile(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add licence</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Licence type *</Label>
              <Select value={form.licenceType || undefined} onValueChange={(v) => setForm((f) => ({ ...f, licenceType: v }))}>
                <SelectTrigger><SelectValue placeholder="Council, Selective, Additional, HMO or Exemption" /></SelectTrigger>
                <SelectContent>{LICENCE_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Council / Borough</Label>
              <Input value={form.borough} onChange={(e) => setForm((f) => ({ ...f, borough: e.target.value }))} placeholder="Council that issued it" />
              <p className="text-xs text-muted-foreground">{borough ? "Taken from the property's council." : "No council set on this property — enter it, or set it on the property."}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Start date</Label><Input type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} /></div>
              <div className="space-y-1"><Label>Expiry date</Label><Input type="date" value={form.expiryDate} onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))} /></div>
            </div>
            <div className="space-y-1"><Label>Notes</Label><Input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Optional" /></div>
            <div className="space-y-1"><Label>Licence file</Label><FileDropZone file={file} onFile={setFile} /></div>
            <Button className="w-full" onClick={save} disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}Save licence
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function GeneralDocumentsSection({ propertyId }: { propertyId: string }) {
  const [docs, setDocs] = useState<PropertyDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [form, setForm] = useState({ title: "", documentDate: "" });
  const [file, setFile] = useState<File | null>(null);
  const [ocrSummary, setOcrSummary] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    const { data } = await get<{ data: PropertyDoc[] }>(`property-management/documents/${propertyId}`);
    setDocs(data?.data || []);
    setLoading(false);
  };

  useEffect(() => {
    if (propertyId) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId]);

  const resetForm = () => {
    setForm({ title: "", documentDate: "" });
    setFile(null);
    setOcrSummary(null);
  };

  // Runs the uploaded document through Woodland OCR to preview a summary
  // before it's saved — the user still confirms and can edit the title.
  const extractSummary = async () => {
    if (!file) return;
    setExtracting(true);
    try {
      const { id: fileId } = await uploadFileOnce(file, { category: "property-document", entityType: "property", propertyId });
      const { data, error } = await post<any>("property-management/documents/extract-summary", { fileId });
      if (error) throw new Error(error.message);
      setOcrSummary(data?.data?.summary || null);
      if (!form.title) setForm((f) => ({ ...f, title: file.name.replace(/\.[^.]+$/, "") }));
      toast.success("Document read via OCR — review the summary below.");
    } catch (error: any) {
      toast.error(error.message || "Failed to read this document.");
    } finally {
      setExtracting(false);
    }
  };

  const save = async () => {
    if (!form.title.trim()) {
      toast.error("Enter a document title.");
      return;
    }
    setSaving(true);
    try {
      if (!file) throw new Error("Choose a file to upload.");
      const payload: Record<string, string> = {
        propertyId,
        title: form.title,
        fileId: (await uploadFileOnce(file, { category: "property-document", entityType: "property", propertyId })).id,
      };
      if (form.documentDate) payload.documentDate = new Date(form.documentDate).toISOString();
      if (ocrSummary) payload.ocrSummary = ocrSummary;

      const { error } = await post("property-management/documents", payload);
      if (error) throw new Error(error.message);

      toast.success("Document saved.");
      setModalOpen(false);
      resetForm();
      void load();
    } catch (error: any) {
      toast.error(error.message || "Failed to save document.");
    } finally {
      setSaving(false);
    }
  };

  // Every dropped file becomes its own document, titled from its filename.
  const saveMany = async (files: File[]) => {
    setSaving(true);
    let failed = 0;
    for (const f of files) {
      try {
        const { id: fileId } = await uploadFileOnce(f, { category: "property-document", entityType: "property", propertyId });
        const { error } = await post("property-management/documents", { propertyId, title: f.name.replace(/\.[^.]+$/, ""), fileId });
        if (error) throw new Error(error.message);
      } catch {
        failed += 1;
      }
    }
    setSaving(false);
    if (failed) toast.error(`${failed} of ${files.length} file(s) failed to upload.`);
    else toast.success(`${files.length} document${files.length > 1 ? "s" : ""} saved.`);
    void load();
  };

  const remove = async (id: string) => {
    if (!await confirmDialog("Delete this document? This can be restored by support if needed.")) return;
    const { error } = await del(`property-management/documents/${id}`);
    if (error) {
      toast.error(error.message || "Failed to delete document.");
      return;
    }
    toast.success("Document deleted.");
    void load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Other Documents</h3>
          <p className="text-sm text-muted-foreground">Title deeds, tenancy agreements, and any other property paperwork — with OCR-assisted summaries.</p>
        </div>
        <Button onClick={() => setModalOpen(true)}><Plus className="mr-2 h-4 w-4" />Add document</Button>
      </div>

      <FileDropZone onFiles={saveMany} disabled={saving} />
      {saving && <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Uploading…</p>}

      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {!loading && !docs.length && (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No documents uploaded for this property yet.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {docs.map((doc) => (
          <div key={doc.id} className="rounded-lg border p-4 space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium flex items-center gap-2"><FileText className="h-4 w-4 text-primary" />{doc.title}</p>
                {doc.documentDate && <p className="text-xs text-muted-foreground">{new Date(doc.documentDate).toLocaleDateString("en-GB")}</p>}
              </div>
              <Button size="icon" variant="ghost" onClick={() => void remove(doc.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
            {doc.kind === "MANAGEMENT_AGREEMENT" && (
              <Badge className={doc.status === "DRAFT" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}>
                {doc.status === "DRAFT" ? "Draft" : "Published"}
              </Badge>
            )}
            {doc.extractedByOcr && <Badge variant="outline" className="text-[10px]">OCR summary available</Badge>}
            {doc.ocrSummary && <p className="text-xs text-muted-foreground line-clamp-3">{doc.ocrSummary}</p>}
            {doc.fileId && <FileLinks fileId={doc.fileId} fileName={doc.fileName} showName />}
          </div>
        ))}
      </div>

      <Dialog open={modalOpen} onOpenChange={(open) => { setModalOpen(open); if (!open) resetForm(); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add document</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>File</Label>
              <FileDropZone file={file} onFile={(f) => { setFile(f); setOcrSummary(null); }} />
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" disabled={!file || extracting} onClick={extractSummary}>
                  {extracting ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Wand2 className="mr-1.5 h-3.5 w-3.5" />}
                  Read via OCR
                </Button>
              </div>
            </div>
            {ocrSummary && (
              <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground max-h-40 overflow-y-auto">{ocrSummary}</div>
            )}
            <div className="space-y-1"><Label>Title *</Label><Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="e.g. Title Deed" /></div>
            <div className="space-y-1"><Label>Document date</Label><Input type="date" value={form.documentDate} onChange={(e) => setForm((f) => ({ ...f, documentDate: e.target.value }))} /></div>
            <Button className="w-full" onClick={save} disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              Save document
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Certificates live on their own Compliance tab, so this is general
// property paperwork only (title deeds, tenancy agreements, etc.).
export default function Documents({ propertyId }: { propertyId: string }) {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold">Documents</h2>
        <p className="text-sm text-muted-foreground">Title deeds, agreements and other property paperwork. Certificates live on the Compliance tab.</p>
      </div>
      <GeneralDocumentsSection propertyId={propertyId} />
    </div>
  );
}
