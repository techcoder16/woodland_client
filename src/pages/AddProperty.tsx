import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { useAppSelector } from "@/redux/reduxHooks";
import { useNavigate } from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/ui/use-toast";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Check, ArrowLeft, ArrowRight, AlertCircle } from "lucide-react";
import LoadingBar from "react-top-loading-bar";
import PropertyInfo from "./Property/PropertyInfo";
import DocumentsCertificates from "./Property/DocumentsCertificates";
import ComplianceDraftStep, { DraftComplianceDoc } from "./Property/ComplianceDraftStep";
import GeneralDocumentsDraftStep, { DraftPropertyDoc } from "./Property/GeneralDocumentsDraftStep";
import ManagementAgreementStep from "./Property/ManagementAgreementStep";
import NotesStep, { DraftNote } from "./Manager/NotesStep";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { post, patch } from "@/helper/api";
import { propertySchema } from "@/schema/property.schema";
import { buildPropertyPayload } from "@/helper/buildPropertyFormData";
import { uploadFileOnce } from "@/helper/fileUpload";
import { parseApiError } from "@/helper/parseApiError";
import { createNote } from "@/redux/dataStore/noteSlice";

const STEP_LABELS = [
  "Standard Info",
  "Documents/Certificates",
  "Management Agreement",
  "Notes",
] as const;

const STEP_FIELDS: string[][] = [
  ["vendor", "for", "postCode", "addressLine1", "addressLine2", "town", "country", "propertyTypeCategory", "bedrooms", "bathrooms", "receptions", "floorNumber", "steps", "bedroomsGround", "bedroomsFirst", "wheelchairAccess", "hasGarden", "hasParking", "communal", "fireRiskAssessmentFileId", "councilId", "councilName", "lift", "gas", "rooms"],
  ["photographFileIds", "floorPlanFileIds"],
  ["managementDate", "rentEffectiveDate", "rentDueDate", "rentPerMonth", "rentPayableInAdvance", "rentPayableTiming", "rentalTerms", "termMonths"],
  [],
];

type FormData = z.infer<typeof propertySchema>;

const AddProperty = () => {
  const form = useForm<FormData>({
    resolver: zodResolver(propertySchema),
    mode: "onSubmit",
    defaultValues: {
      country: "GB",
      photographFileId: "",
      floorPlanFileId: "",
      photographFileIds: [],
      floorPlanFileIds: [],
      attachmentFileIds: [],
      rooms: [],
    },
  });
  const { toast } = useToast();
  const { watch } = form;
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { vendors } = useAppSelector((state) => state.vendors);
  const selectedVendor = (vendors || []).find((v: any) => v.id === watch("vendor"));
  const vendorName = selectedVendor ? [selectedVendor.firstName, selectedVendor.lastName].filter(Boolean).join(" ") : undefined;

  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [savedProperty, setSavedProperty] = useState<any>(null);
  const [noteDrafts, setNoteDrafts] = useState<DraftNote[]>([]);
  const [complianceDrafts, setComplianceDrafts] = useState<DraftComplianceDoc[]>([]);
  const [documentDrafts, setDocumentDrafts] = useState<DraftPropertyDoc[]>([]);
  const isLastStep = currentStep === STEP_LABELS.length - 1;

  // Warn before closing/refreshing while there is anything not yet saved to the server.
  const hasUnsaved = form.formState.isDirty || noteDrafts.length + complianceDrafts.length + documentDrafts.length > 0;
  useEffect(() => {
    if (!hasUnsaved) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasUnsaved]);

  const saveDraft = async (): Promise<any | null> => {
    try {
      const payload = buildPropertyPayload(form.getValues() as any, true);
      const { data: apiData, error }: any = await post("properties", payload);

      if (error?.message) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
        return null;
      }

      const property = apiData?.property;
      if (property?.id) {
        setSavedProperty(property);
        return property;
      }
      return null;
    } catch (error: any) {
      toast({
        title: "Error",
        description: parseApiError(error, "Failed to save property."),
        variant: "destructive",
      });
      return null;
    }
  };

  const onSubmit = async (data: FormData, isDraft: boolean = false, silent: boolean = false): Promise<boolean> => {
    if (!isDraft) {
      const isValid = await form.trigger();
      if (!isValid) {
        toast({
          title: "Validation Error",
          description: "Please fix the highlighted fields before publishing.",
          variant: "destructive",
        });
        return false;
      }
    }

    setProgress(30);
    setIsSubmitting(true);
    let ok = false;

    try {
      const payload = buildPropertyPayload(data as any, isDraft);

      const { data: apiData, error }: any = savedProperty?.id
        ? await patch(`properties/${savedProperty.id}`, payload)
        : await post("properties", payload);
      setProgress(60);

      if (error?.message) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
        return false;
      }

      const propertyId = apiData?.property?.id;
      if (propertyId?.length > 0) {
        setSavedProperty(apiData.property);

        if (noteDrafts.length > 0) {
          let failedNotes = 0;
          const keptNotes: DraftNote[] = [];
          for (const draft of noteDrafts) {
            const { localId, ...noteData } = draft;
            try {
              await dispatch(createNote({ ...noteData, propertyId } as any)).unwrap();
            } catch {
              failedNotes += 1;
              keptNotes.push(draft);
            }
          }
          // Saved drafts must leave the pending list or the next save would add them again.
          setNoteDrafts(keptNotes);
          if (failedNotes > 0) {
            toast({
              title: "Some notes failed to save",
              description: `${failedNotes} of ${noteDrafts.length} note(s) could not be saved. You can add them again from Manage Property.`,
              variant: "destructive",
            });
          }
        }

        if (complianceDrafts.length > 0) {
          let failedCompliance = 0;
          const keptCompliance: DraftComplianceDoc[] = [];
          for (const draft of complianceDrafts) {
            const { localId, file, ...docData } = draft;
            try {
              const fileId = file ? (await uploadFileOnce(file, { category: "compliance", entityType: "property" })).id : undefined;
              const compliancePayload = {
                propertyId,
                docType: docData.docType,
                label: docData.label || undefined,
                licenceType: docData.licenceType || undefined,
                epcGrade: docData.docType === 'EPC' ? docData.epcGrade || undefined : undefined,
                borough: docData.borough || undefined,
                startDate: docData.startDate ? new Date(docData.startDate).toISOString() : undefined,
                expiryDate: docData.expiryDate ? new Date(docData.expiryDate).toISOString() : undefined,
                notes: docData.notes || undefined,
                fileId,
              };
              const { error: complianceError } = await post("property-management/compliance", compliancePayload);
              if (complianceError) throw new Error(complianceError.message);
            } catch {
              failedCompliance += 1;
              keptCompliance.push(draft);
            }
          }
          setComplianceDrafts(keptCompliance);
          if (failedCompliance > 0) {
            toast({
              title: "Some certificates failed to save",
              description: `${failedCompliance} of ${complianceDrafts.length} certificate(s) could not be saved. You can add them again from the property's Compliance section.`,
              variant: "destructive",
            });
          }
        }

        if (documentDrafts.length > 0) {
          let failedDocuments = 0;
          const keptDocuments: DraftPropertyDoc[] = [];
          for (const draft of documentDrafts) {
            const { localId, file, ...docData } = draft;
            try {
              if (!file) throw new Error("No file");
              const { id: fileId } = await uploadFileOnce(file, { category: "property-document", entityType: "property" });
              const documentPayload = {
                propertyId,
                title: docData.title,
                fileId,
                ocrSummary: docData.ocrSummary || undefined,
                documentDate: docData.documentDate ? new Date(docData.documentDate).toISOString() : undefined,
              };
              const { error: documentError } = await post("property-management/documents", documentPayload);
              if (documentError) throw new Error(documentError.message);
            } catch {
              failedDocuments += 1;
              keptDocuments.push(draft);
            }
          }
          setDocumentDrafts(keptDocuments);
          if (failedDocuments > 0) {
            toast({
              title: "Some documents failed to save",
              description: `${failedDocuments} of ${documentDrafts.length} document(s) could not be saved. You can add them again from the property's Documents section.`,
              variant: "destructive",
            });
          }
        }

        const stillDraft = apiData.property?.propertyStatus !== "PUBLISHED";
        if (!silent) {
          toast({
            title: "Success",
            description: isDraft
              ? "Property saved as draft successfully!"
              : stillDraft
                ? "Property saved as a draft. An admin must publish it before it goes live."
                : apiData.message || "Property published successfully!",
          });
        }
        setProgress(100);
        ok = true;
        form.reset(form.getValues());
        if (!isDraft) {
          setTimeout(() => { navigate("/properties"); }, 1500);
        }
      } else {
        throw new Error("Invalid Property ID or unexpected response format.");
      }
    } catch (error: any) {
      toast({
        title: isDraft ? "Failed to Save Draft" : "Failed to Create Property",
        description: parseApiError(error, "Failed to create property."),
        variant: "destructive",
      });
      setProgress(0);
    } finally {
      setIsSubmitting(false);
    }
    return ok;
  };

  const handleSaveDraft = () => onSubmit(form.getValues(), true);

  const handleNext = async () => {
    const isValid = await form.trigger(STEP_FIELDS[currentStep] as any, { shouldFocus: true });
    if (!isValid) {
      toast({
        title: "Validation Error",
        description: "Please fix the highlighted fields on this step before proceeding.",
        variant: "destructive",
      });
      return;
    }

    form.clearErrors();
    // Persist as a draft on every step so uploaded files, certificates, notes and the
    // management agreement are never lost by leaving the page before the final Save.
    // A failed save (e.g. this postcode and address already exist) keeps you on this step.
    if (!(await onSubmit(form.getValues(), true, true))) return;
    setCurrentStep((prev) => prev + 1);
  };

  const handlePrevious = () => setCurrentStep((prev) => Math.max(prev - 1, 0));

  const handleStepClick = async (index: number) => {
    if (index === currentStep) return;
    // Jumping backward never needs validation — the data already entered is
    // still there. Jumping forward past the current step must validate the
    // current step's fields first, same rule as the Next button.
    if (index < currentStep) {
      setCurrentStep(index);
      return;
    }
    const isValid = await form.trigger(STEP_FIELDS[currentStep] as any, { shouldFocus: true });
    if (!isValid) {
      toast({
        title: "Validation Error",
        description: "Please fix the highlighted fields on this step before proceeding.",
        variant: "destructive",
      });
      return;
    }
    form.clearErrors();
    if (!(await onSubmit(form.getValues(), true, true))) return;
    setCurrentStep(index);
  };

  const activeErrors = form.formState.errors;
  const noErrors = {};

  return (
    <DashboardLayout>
      {isSubmitting && (
        <div className="fixed inset-0 h-full w-full bg-black bg-opacity-50 z-50 flex items-center justify-center">
          <div className="text-white text-lg font-semibold">Processing...</div>
        </div>
      )}

      <div className="bg-background">
        <LoadingBar color="hsl(0, 81%, 43%)" progress={progress} onLoaderFinished={() => setProgress(0)} />

        <div className="max-w-5xl mx-auto">
          <h1 className="hero-stat text-3xl mb-8">Add New Property</h1>

          <div className="mb-8">
            <div className="flex justify-between items-center mb-4">
              {STEP_LABELS.map((label, index) => (
                <button
                  type="button"
                  key={index}
                  onClick={() => handleStepClick(index)}
                  className="flex-1 text-center cursor-pointer"
                >
                  <div className={`w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center transition-colors ${index <= currentStep ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-secondary/80"}`}>
                    {index < currentStep ? <Check className="h-5 w-5" /> : index + 1}
                  </div>
                  <p className={`text-sm ${index <= currentStep ? "text-primary" : "text-muted-foreground"}`}>{label}</p>
                </button>
              ))}
            </div>
            <Progress value={((currentStep + 1) / STEP_LABELS.length) * 100} className="h-2" />
          </div>

          <Card className="p-6 shadow-md">
            <form onSubmit={(e) => e.preventDefault()}>
              <div className={currentStep !== 0 ? "hidden" : ""}>
                <PropertyInfo watch={watch} register={form.register} errors={currentStep === 0 ? activeErrors : noErrors} setValue={form.setValue} clearErrors={form.clearErrors} />
              </div>
              <div className={currentStep !== 1 ? "hidden" : ""}>
                {/* ImportantCertificates (inside DocumentsCertificates) already
                    covers every compliance type as fixed rows, matching the Edit
                    page. ComplianceDraftStep listed the same certificates a
                    second time over the same draft array, so it is not rendered. */}
                <DocumentsCertificates watch={watch} register={form.register} errors={currentStep === 1 ? activeErrors : noErrors} setValue={form.setValue} certificateDrafts={complianceDrafts} onCertificateDraftsChange={setComplianceDrafts} />
                <div className="mt-6 border-t pt-6">
                  <GeneralDocumentsDraftStep drafts={documentDrafts} onDraftsChange={setDocumentDrafts} />
                </div>
              </div>
              <div className={currentStep !== 2 ? "hidden" : ""}>
                <ManagementAgreementStep watch={watch} register={form.register} errors={currentStep === 2 ? activeErrors : noErrors} setValue={form.setValue} clearErrors={form.clearErrors} vendorName={vendorName} propertyId={savedProperty?.id} ensurePropertyId={async () => savedProperty?.id ?? (await saveDraft())?.id ?? null} />
              </div>
              {currentStep === 3 && (
                savedProperty?.id ? (
                  <NotesStep propertyId={savedProperty.id} property={savedProperty} />
                ) : (
                  <NotesStep
                    propertyId=""
                    mode="draft"
                    drafts={noteDrafts}
                    onDraftsChange={setNoteDrafts}
                  />
                )
              )}

              {Object.keys(activeErrors).length > 0 && (
                <Alert variant="destructive" className="mt-6">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <div className="font-semibold mb-2">Please fix the following errors:</div>
                    <ul className="list-disc list-inside space-y-1 text-sm">
                      {Object.entries(activeErrors).map(([key, error]: any) => (
                        <li key={key}>{key}: {error?.message || "This field is required"}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex justify-between pt-6">
                <div className="flex gap-3">
                  <Button type="button" variant="outline" onClick={handlePrevious} disabled={currentStep === 0}>
                    <ArrowLeft className="mr-2 h-4 w-4" /> Previous
                  </Button>
                  <Button type="button" variant="outline" onClick={handleSaveDraft} disabled={isSubmitting} className="border-border">
                    Save as Draft
                  </Button>
                </div>
                {isLastStep ? (
                  <Button type="button" onClick={() => onSubmit(form.getValues(), false)} disabled={isSubmitting}>
                    Publish <Check className="ml-2 h-4 w-4" />
                  </Button>
                ) : (
                  <Button type="button" onClick={handleNext} disabled={isSubmitting}>
                    Next <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                )}
              </div>
            </form>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AddProperty;
