import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useLocation, useNavigate } from "react-router-dom";

import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import StandardInfo from './Vendor/StandardInfo';
import BankDetails from './Vendor/BankDetails';
import VendorBankAccounts from '@/components/vendors/VendorBankAccounts';
import Documents from './Vendor/Documents';

import LoadingBar from "react-top-loading-bar";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { patch } from "@/helper/api";


const formSchema = z.object({
  id: z.string(),
  vendorType: z.string().nullable().optional(),
  companyName: z.string().nullable().optional(),
  otherEmails: z.string().nullable().optional(),
  preferredContact: z.string().nullable().optional(),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  postCode: z.string().nullable().optional(),
  addressLine1: z.string().nullable().optional(),
  addressLine2: z.string().nullable().optional(),
  town: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),

  bankName: z.string().nullable().optional(),
  bankAccountNo: z.string().nullable().optional(),
  bankSortCode: z.string().nullable().optional(),

  // StoredFile ids — Documents uploads to S3 as soon as a file is picked.
  photoIdFileId: z.string().nullable().optional(),
  proofOfRelationshipFileId: z.string().nullable().optional(),
  proofOfOwnershipFileId: z.string().nullable().optional(),
});

type FormData = z.infer<typeof formSchema>;

const buildVendorDefaults = (vendor: any) => {
  if (!vendor) return {};

  return {
    id: vendor.id ?? "",
    vendorType: vendor.vendorType || "INDIVIDUAL",
    companyName: vendor.companyName || "",
    otherEmails: vendor.otherEmails || "",
    preferredContact: vendor.preferredContact || "",
    firstName: vendor.firstName || "",
    lastName: vendor.lastName || "",
    postCode: vendor.postCode || "",
    addressLine1: vendor.addressLine1 || "",
    addressLine2: vendor.addressLine2 || "",
    town: vendor.town || "",
    country: vendor.country || "GB",
    phone: vendor.phone || "",
    email: vendor.email || "",
    bankName: vendor.bankName || "",
    bankAccountNo: vendor.bankAccountNo || "",
    bankSortCode: vendor.bankSortCode || "",
    photoIdFileId: vendor.photoIdFileId || "",
    proofOfRelationshipFileId: vendor.proofOfRelationshipFileId || "",
    proofOfOwnershipFileId: vendor.proofOfOwnershipFileId || "",
  };
};

const EditVendor = () => {

  const location = useLocation();
  const vendor = location.state?.vendor;

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    mode: "onSubmit",
    defaultValues: buildVendorDefaults(vendor) as any,
  });

  const { toast } = useToast();
  const navigate = useNavigate();
  const { watch, register, setValue } = form;

  const [activeTab, setActiveTab] = useState("personal");
  const linkedProperties: any[] = Array.isArray(vendor?.property) ? vendor.property : vendor?.property ? [vendor.property] : [];
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);

  const onSubmit = async (data: FormData) => {
    const isValid = await form.trigger();

    if (!isValid) {
      toast({
        title: "Validation Error",
        description: "Please fix the highlighted fields before saving.",
        variant: "destructive",
      });
      return;
    }

    setProgress(30);
    setIsSubmitting(true);

    try {
      const payload: Record<string, any> = {};
      for (const [key, value] of Object.entries(data)) {
        // Email is the landlord's login. It must never be sent on update —
        // even though the backend independently strips it, the field is
        // excluded here too so there is no path, frontend or backend,
        // where a tampered form (e.g. via DevTools re-enabling the input)
        // could change it.
        if (key === "id" || key === "email") continue;
        if (key.endsWith("FileId")) {
          // A removed document is sent as null so the server clears it.
          payload[key] = value || null;
        } else if (value !== null && value !== undefined) {
          payload[key] = value;
        }
      }

      const { data: apiData, error }: any = await patch(`vendor/update/${data.id}`, payload);
      setProgress(60);

      if (error && error.message) {
        toast({
          title: "Error",
          description: error.message || "Failed to update landlord.",
          variant: "destructive",
        });
        return;
      }

      const vendorId = apiData?.vendor?.id;

      if (vendorId && vendorId.length > 0) {
        toast({
          title: "Success",
          description: apiData.message || "Landlord updated successfully!",
        });

        setProgress(100);
        navigate("/vendors");
        return;
      } else {
        throw new Error("Invalid vendor ID or unexpected response format.");
      }
    } catch (error: any) {
      console.error("Error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to update landlord.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeErrors = form.formState.errors;

  const TAB_ORDER = ["personal", "bank", "documents", "properties"] as const;
  const currentTabIndex = TAB_ORDER.indexOf(activeTab as typeof TAB_ORDER[number]);
  const isLastTab = currentTabIndex === TAB_ORDER.length - 1;

  return (
    <DashboardLayout>
      {isSubmitting && (
        <div className="fixed inset-0 h-full w-full bg-black bg-opacity-50 z-50 flex items-center justify-center">
          <div className="text-white text-lg font-semibold">Processing...</div>
        </div>
      )}

      <div className="bg-background">
        <LoadingBar
          color="hsl(0, 81%, 43%)"
          progress={progress}
          onLoaderFinished={() => setProgress(0)}
        />

        <div className="max-w-5xl mx-auto">
          <h1 className="hero-stat text-3xl mb-8">Edit Landlord</h1>

          <Card className="p-6 shadow-md">
            <form onSubmit={form.handleSubmit(onSubmit)}>
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid grid-cols-4 mb-4">
                  <TabsTrigger value="personal">Personal Info</TabsTrigger>
                  <TabsTrigger value="bank">Bank Details</TabsTrigger>
                  <TabsTrigger value="documents">Documents</TabsTrigger>
                  <TabsTrigger value="properties">Properties ({linkedProperties.length})</TabsTrigger>
                </TabsList>

                <TabsContent value="personal" className="mt-0">
                  <StandardInfo watch={watch} register={register} errors={activeErrors} setValue={setValue} clearErrors={form.clearErrors} isEdit />
                </TabsContent>
                <TabsContent value="bank" className="mt-0">
                  {vendor?.id ? (
                    <div className="p-4"><VendorBankAccounts vendorId={vendor.id} /></div>
                  ) : (
                    <BankDetails watch={watch} register={register} errors={activeErrors} setValue={setValue} clearErrors={form.clearErrors} />
                  )}
                </TabsContent>
                <TabsContent value="documents" className="mt-0">
                  <Documents watch={watch} register={register} setValue={setValue} errors={activeErrors} vendorId={vendor?.id} />
                </TabsContent>
                <TabsContent value="properties" className="mt-0">
                  {linkedProperties.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No properties are linked to this landlord yet.</div>
                  ) : (
                    <div className="divide-y rounded-lg border">
                      {linkedProperties.map((p: any) => (
                        <button
                          type="button"
                          key={p.id}
                          onClick={() => navigate(`/properties/${p.id}`)}
                          className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-muted/40"
                        >
                          <span className="font-medium">{p.addressLine1 || "Property"}</span>
                          <span className="text-muted-foreground">{[p.town, p.postCode].filter(Boolean).join(", ")}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </TabsContent>
              </Tabs>

              {Object.keys(activeErrors).length > 0 && (
                <div className="mt-6 rounded-md border border-destructive/50 bg-destructive/10 p-4">
                  <div className="font-semibold mb-2 text-destructive">Please fix the following errors:</div>
                  <ul className="list-disc list-inside space-y-1 text-sm text-destructive">
                    {Object.entries(activeErrors).map(([key, error]: any) => (
                      <li key={key}>{key}: {error?.message || "This field is required"}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex justify-between pt-6">
                <Button
                  type="button"
                  variant="outline"
                  disabled={currentTabIndex === 0}
                  onClick={() => setActiveTab(TAB_ORDER[currentTabIndex - 1])}
                >
                  <ChevronLeft className="mr-2 h-4 w-4" /> Back
                </Button>

                {isLastTab ? (
                  <Button key="save" type="submit" disabled={isSubmitting}>
                    Save <Check className="ml-2 h-4 w-4" />
                  </Button>
                ) : (
                  <div className="flex gap-3">
                    <Button key="save-step" type="submit" variant="outline" disabled={isSubmitting}>
                      Save <Check className="ml-2 h-4 w-4" />
                    </Button>
                    <Button
                      key="next"
                      type="button"
                      onClick={() => setActiveTab(TAB_ORDER[currentTabIndex + 1])}
                    >
                      Next <ChevronRight className="ml-2 h-4 w-4" />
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

export default EditVendor;
