// "Add Inspection" / "Add Licence" buttons for the Inspections and Licences pages:
// pick the property first, then the same fields as on the property's own tab.
import { useEffect, useState } from "react";
import { Loader2, Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import FileDropZone from "@/components/FileDropZone";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { get, post } from "@/helper/api";
import { uploadFileOnce } from "@/helper/fileUpload";
import PropertyPicker from "@/utils/PropertyPicker";
import { INSPECTION_TYPES } from "@/pages/Manager/PropertyInspections";
import { LICENCE_TYPES } from "@/pages/Manager/Documents";

const iso = (v: string) => (v ? new Date(`${v}T00:00:00Z`).toISOString() : undefined);

export function AddInspectionButton({ onSaved }: { onSaved: () => void }) {
  const empty = { propertyId: "", inspectionType: "", inspectionDate: "", notes: "" };
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const reset = () => { setForm(empty); setFile(null); };

  const save = async () => {
    if (!form.propertyId) return toast.error("Choose the property.");
    if (!form.inspectionType) return toast.error("Choose the inspection type.");
    if (!form.inspectionDate) return toast.error("Enter the inspection date.");
    setSaving(true);
    try {
      const fileId = file ? (await uploadFileOnce(file, { category: "compliance", entityType: "property", propertyId: form.propertyId })).id : undefined;
      const { error } = await post(`property-records/${form.propertyId}/inspections`, {
        inspectionType: form.inspectionType,
        inspectionDate: iso(form.inspectionDate),
        fileId,
        notes: form.notes.trim() || undefined,
      });
      if (error) throw new Error(error.message);
      toast.success("Inspection saved.");
      setOpen(false); reset(); onSaved();
    } catch (e: any) {
      toast.error(e.message || "Could not save the inspection.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus className="mr-2 h-4 w-4" />Add Inspection</Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add inspection</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <PropertyPicker label="Property *" value={form.propertyId} onChange={(id) => setForm((f) => ({ ...f, propertyId: id }))} />
            <div className="space-y-1">
              <Label>Inspection type *</Label>
              <Select value={form.inspectionType || undefined} onValueChange={(v) => setForm((f) => ({ ...f, inspectionType: v }))}>
                <SelectTrigger><SelectValue placeholder="Routine, Compliance, Council or Warning" /></SelectTrigger>
                <SelectContent>{INSPECTION_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Date *</Label><Input type="date" value={form.inspectionDate} onChange={(e) => setForm((f) => ({ ...f, inspectionDate: e.target.value }))} /></div>
            <div className="space-y-1"><Label>Notes</Label><Input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Optional" /></div>
            <div className="space-y-1"><Label>Inspection report</Label><FileDropZone file={file} onFile={setFile} /></div>
            <Button className="w-full" onClick={save} disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}Save inspection
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AddLicenceButton({ onSaved }: { onSaved: () => void }) {
  const empty = { propertyId: "", licenceType: "", borough: "", startDate: "", expiryDate: "", notes: "" };
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const reset = () => { setForm(empty); setFile(null); };

  // The borough starts as the chosen property's council.
  useEffect(() => {
    if (!form.propertyId) return;
    let cancelled = false;
    get<any>(`properties/${form.propertyId}`).then(({ data }) => {
      const council = data?.council?.name || data?.councilName || "";
      if (!cancelled && council) setForm((f) => ({ ...f, borough: council }));
    });
    return () => { cancelled = true; };
  }, [form.propertyId]);

  const save = async () => {
    if (!form.propertyId) return toast.error("Choose the property.");
    if (!form.licenceType) return toast.error("Choose the licence type.");
    setSaving(true);
    try {
      const payload: Record<string, string> = { propertyId: form.propertyId, docType: "PROPERTY_LICENSE", licenceType: form.licenceType };
      if (form.borough.trim()) payload.borough = form.borough.trim();
      if (form.startDate) payload.startDate = iso(form.startDate)!;
      if (form.expiryDate) payload.expiryDate = iso(form.expiryDate)!;
      if (form.notes.trim()) payload.notes = form.notes.trim();
      if (file) payload.fileId = (await uploadFileOnce(file, { category: "compliance", entityType: "property", propertyId: form.propertyId })).id;
      const { error } = await post("property-management/compliance", payload);
      if (error) throw new Error(error.message);
      toast.success("Licence saved.");
      setOpen(false); reset(); onSaved();
    } catch (e: any) {
      toast.error(e.message || "Could not save the licence.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus className="mr-2 h-4 w-4" />Add Licence</Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add licence</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <PropertyPicker label="Property *" value={form.propertyId} onChange={(id) => setForm((f) => ({ ...f, propertyId: id }))} />
            <div className="space-y-1">
              <Label>Licence type *</Label>
              <Select value={form.licenceType || undefined} onValueChange={(v) => setForm((f) => ({ ...f, licenceType: v }))}>
                <SelectTrigger><SelectValue placeholder="Selective, Additional, HMO or Exemption" /></SelectTrigger>
                <SelectContent>{LICENCE_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Council / Borough</Label>
              <Input value={form.borough} onChange={(e) => setForm((f) => ({ ...f, borough: e.target.value }))} placeholder="Taken from the property's council" />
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
    </>
  );
}
