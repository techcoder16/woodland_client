import { useEffect, useState, useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/ui/use-toast";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Check, ArrowLeft, ArrowRight, AlertCircle } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import LoadingBar from "react-top-loading-bar";
import PropertyInfo from "./Property/PropertyInfo";
import DocumentsCertificates from "./Property/DocumentsCertificates";
import { CertificatesSection, GeneralDocumentsSection } from "./Manager/Documents";
import ManagementAgreementStep from "./Property/ManagementAgreementStep";
import NotesStep from "./Manager/NotesStep";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { get, patch } from "@/helper/api";
import { propertySchema } from "@/schema/property.schema";
import { buildPropertyPayload } from "@/helper/buildPropertyFormData";
import { parseApiError } from "@/helper/parseApiError";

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

function toBoolean(value: any): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return value.toLowerCase() === "true" || value === "1";
  return Boolean(value);
}

function parseJsonArray(value: any, fallback: any[] = []): any[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    if (value === "") return fallback;
    try { return JSON.parse(value); } catch { return [value]; }
  }
  return fallback;
}

const EditProperty = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();

  // The property normally arrives via router state, but that can be missing or
  // stale (direct link, refresh, coming from the property page). Always load the
  // current record by id too so the form is never blank.
  const [searchParams] = useSearchParams();
  const propertyId: string | undefined = location.state?.property?.id || searchParams.get("id") || undefined;
  const [fetchedProperty, setFetchedProperty] = useState<any>(null);
  useEffect(() => {
    if (!propertyId) return;
    let cancelled = false;
    get<any>(`properties/${propertyId}`).then(({ data }) => {
      if (!cancelled && data?.id) setFetchedProperty(data);
    });
    return () => { cancelled = true; };
  }, [propertyId]);

  const property = useMemo(
    () => (fetchedProperty?.id === propertyId ? { ...location.state?.property, ...fetchedProperty } : location.state?.property),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [propertyId, fetchedProperty]
  );

  const transformedVendorData = useMemo((): FormData | Record<string, never> => {
    if (!property) return {};

    return {
      ...property,
      country: property.country || "GB",
      vendor: property.vendorId ?? "",
      bedrooms: property.bedrooms ?? "",
      bathrooms: property.bathrooms ?? "",
      receptions: property.receptions ?? "",
      floorNumber: property.floorNumber ?? "",
      floorLevel: property.floorLevel ?? "",
      videoFileIds: property.videoFileIds ?? [],
      wheelchairAccess: toBoolean(property.wheelchairAccess),
      hasGarden: toBoolean(property.hasGarden),
      hasParking: toBoolean(property.hasParking),
      communal: toBoolean(property.communal),
      steps: property.steps ?? "",
      bedroomsGround: property.bedroomsGround ?? "",
      bedroomsFirst: property.bedroomsFirst ?? "",
      fireRiskAssessmentFileId: property.fireRiskAssessmentFileId ?? "",
      councilId: property.councilId ?? "",
      councilName: property.councilName ?? "",
      lift: toBoolean(property.lift),
      gas: toBoolean(property.gas),
      rooms: parseJsonArray(property.rooms),
      photographFileId: property.photographFileId ?? "",
      floorPlanFileId: property.floorPlanFileId ?? "",
      // Older properties only have the single cover/first file; fold it in.
      photographFileIds: property.photographFileIds?.length ? property.photographFileIds : property.photographFileId ? [property.photographFileId] : [],
      floorPlanFileIds: property.floorPlanFileIds?.length ? property.floorPlanFileIds : property.floorPlanFileId ? [property.floorPlanFileId] : [],
      attachmentFileIds: property.attachmentFileIds ?? [],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [property]);

  const form = useForm<FormData>({
    resolver: zodResolver(propertySchema),
    mode: "onSubmit",
    defaultValues: transformedVendorData as FormData,
  });
  const { watch, reset } = form;

  const loadedPropertyId = useRef<string | null>(null);

  useEffect(() => {
    if (property?.id && property.id !== loadedPropertyId.current) {
      reset(transformedVendorData as FormData, {
        keepDefaultValues: false,
        keepErrors: false,
        keepDirty: false,
        keepIsSubmitted: false,
        keepTouched: false,
        keepIsValid: false,
        keepSubmitCount: false,
      });
      loadedPropertyId.current = property.id;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [property?.id]);

  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const isLastStep = currentStep === STEP_LABELS.length - 1;

  const handleNext = async () => {
    const isValid = await form.trigger(STEP_FIELDS[currentStep] as any, { shouldFocus: true });
    if (isValid) {
      form.clearErrors();
      setCurrentStep((prev) => prev + 1);
    } else {
      toast({
        title: "Validation Error",
        description: "Please fix the highlighted fields on this step before proceeding.",
        variant: "destructive",
      });
    }
  };

  const handlePrevious = () => setCurrentStep((prev) => Math.max(prev - 1, 0));

  const handleStepClick = async (index: number) => {
    if (index === currentStep) return;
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
    setCurrentStep(index);
  };

  const onSubmit = async (data: FormData, isDraft: boolean = false) => {
    if (!isDraft) {
      const isValid = await form.trigger();
      if (!isValid) {
        toast({
          title: "Validation Error",
          description: "Please fix the highlighted fields before publishing.",
          variant: "destructive",
        });
        return;
      }
    }

    setProgress(30);
    setIsSubmitting(true);

    try {
      const payload = buildPropertyPayload(data as any, isDraft);

      const { data: apiData, error }: any = await patch(`properties/${property?.id}`, payload);
      setProgress(60);

      if (error?.message) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
        return;
      }

      const updatedId = apiData?.property?.id;
      if (updatedId?.length > 0) {
        toast({
          title: "Success",
          description: isDraft ? "Property saved as draft successfully!" : apiData.message || "Property updated successfully!",
        });
        setProgress(100);
        if (!isDraft) {
          setTimeout(() => { navigate("/properties"); }, 1500);
        }
      } else {
        throw new Error("Invalid Property ID or unexpected response format.");
      }
    } catch (error: any) {
      toast({
        title: isDraft ? "Failed to Save Draft" : "Failed to Update Property",
        description: parseApiError(error, "Failed to update property."),
        variant: "destructive",
      });
      setProgress(0);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!property) return <div>Loading...</div>;

  const activeErrors = form.formState.errors;
  const noErrors = {};

  return (
    <DashboardLayout>
      {isSubmitting && (
        <div className="fixed inset-0 h-full w-full bg-background/60 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-5 py-3 shadow-lg">
            <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <span className="text-sm font-medium text-foreground">Processing...</span>
          </div>
        </div>
      )}

      <div className="bg-background">
        <LoadingBar color="hsl(0, 81%, 43%)" progress={progress} onLoaderFinished={() => setProgress(0)} />

        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="hero-stat text-3xl">Edit Property</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Update the details below, then publish when you're ready.
              </p>
            </div>
            {property.propertyStatus === "DRAFT" && (
              <span className="inline-flex items-center rounded-full px-4 py-1.5 text-xs font-medium tracking-wide uppercase bg-secondary text-secondary-foreground border border-border">
                Draft
              </span>
            )}
          </div>

          <div className="mb-8">
            <div className="flex justify-between items-center mb-4">
              {STEP_LABELS.map((label, index) => (
                <button
                  type="button"
                  key={index}
                  onClick={() => handleStepClick(index)}
                  className="flex-1 text-center cursor-pointer"
                >
                  <div
                    className={`w-9 h-9 rounded-full mx-auto mb-2 flex items-center justify-center text-sm font-medium transition-colors ${
                      index < currentStep
                        ? "bg-primary text-primary-foreground"
                        : index === currentStep
                        ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                        : "bg-secondary text-muted-foreground hover:bg-secondary/80"
                    }`}
                  >
                    {index < currentStep ? <Check className="h-4 w-4" /> : index + 1}
                  </div>
                  <p className={`text-xs font-medium ${index <= currentStep ? "text-foreground" : "text-muted-foreground"}`}>
                    {label}
                  </p>
                </button>
              ))}
            </div>
            <Progress value={((currentStep + 1) / STEP_LABELS.length) * 100} className="h-1.5" />
          </div>

          <Card className="p-6 sm:p-8 shadow-sm border-border/80">
            <form onSubmit={(e) => e.preventDefault()}>
              <div className={currentStep !== 0 ? "hidden" : ""}>
                <PropertyInfo watch={watch} register={form.register} errors={currentStep === 0 ? activeErrors : noErrors} setValue={form.setValue} clearErrors={form.clearErrors} property={property} />
              </div>
              <div className={currentStep !== 1 ? "hidden" : ""}>
                <DocumentsCertificates watch={watch} register={form.register} errors={currentStep === 1 ? activeErrors : noErrors} setValue={form.setValue} propertyId={property.id} />
                <div className="mt-6 border-t pt-6">
                  <CertificatesSection propertyId={property.id} />
                </div>
                <div className="mt-6 border-t pt-6">
                  <GeneralDocumentsSection propertyId={property.id} />
                </div>
              </div>
              <div className={currentStep !== 2 ? "hidden" : ""}>
                <ManagementAgreementStep watch={watch} register={form.register} errors={currentStep === 2 ? activeErrors : noErrors} setValue={form.setValue} clearErrors={form.clearErrors} propertyId={property.id} vendorName={property?.vendor ? [property.vendor.firstName, property.vendor.lastName].filter(Boolean).join(" ") : undefined} />
              </div>
              {currentStep === 3 && (
                <NotesStep propertyId={property.id} property={property} />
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

              <div className="flex justify-between pt-6 mt-6 border-t border-border">
                <div className="flex gap-3">
                  <Button type="button" variant="outline" onClick={handlePrevious} disabled={currentStep === 0}>
                    <ArrowLeft className="mr-2 h-4 w-4" /> Previous
                  </Button>
                </div>
                {isLastStep ? (
                  <Button type="button" onClick={() => onSubmit(form.getValues(), false)} disabled={isSubmitting}>
                    {property.propertyStatus === "DRAFT" ? "Update & Publish" : "Update Property"} <Check className="ml-2 h-4 w-4" />
                  </Button>
                ) : (
                  <div className="flex gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => onSubmit(form.getValues(), property.propertyStatus === "DRAFT")}
                      disabled={isSubmitting}
                    >
                      {property.propertyStatus === "DRAFT" ? "Save draft" : "Save"} <Check className="ml-2 h-4 w-4" />
                    </Button>
                    <Button type="button" onClick={handleNext}>
                      Next <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            </form>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default EditProperty;
