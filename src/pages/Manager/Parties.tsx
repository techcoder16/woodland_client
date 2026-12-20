import { confirmDialog } from "@/components/ConfirmHost";
import { SortableTh, sortRows, useSort } from "@/components/SortableTh";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { AutoHint } from "@/components/ui/hint";
import { useAppDispatch, useAppSelector } from "@/redux/reduxHooks";
import { deleteTenant, fetchtenants } from "@/redux/dataStore/tenantSlice";
import { fetchVendors } from "@/redux/dataStore/vendorSlice";
import VendorPicker from "@/utils/VendorPicker";
import { fetchPropertyParties, upsertPropertyParty } from "@/redux/dataStore/partySlice";
import { Button } from "@/components/ui/button";
import {
  Edit,
  MoreHorizontal,
  Plus,
  Trash,
  User,
  Building2,
  Loader2,
  ChevronDown,
} from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { AddTenant } from "../AddTenant";
import EditTenant from "../EditTenant";
import { Dialog, DialogContent } from "@/components/ui/dialog"; // shadcn dialog
import { PDFViewer } from "@react-pdf/renderer";
import EnvelopePDF from "@/components/pdf/EnvelopePdf";
import getApi from "@/helper/getApi";
import { DEFAULT_COOKIE_GETTER } from "@/helper/Cookie";

const Parties = ({ property }: any) => {
  const { sort, toggle } = useSort();
  const dispatch = useAppDispatch();

  const { tenants, totalPages, loading } = useAppSelector(state => state.tenants);
  const { vendors, vendorLoading } = useAppSelector(state => state.vendors);
  const { propertyParties }: any = useAppSelector(state => state.parties);
  const [isTenantPdfOpen, setTenantPdfOpen] = useState(false);
  const [isLandlordPdfOpen, setLandlordPdfOpen] = useState(false);

  const [selectedTenants, setSelectedTenants] = useState<any[]>([]);
  const [selectedLandlord, setSelectedLandlord] = useState<any>(null);
  const [isTenantDropdownOpen, setTenantDropdownOpen] = useState(false);
  const [isAddTenantModalOpen, setIsAddTenantModalOpen] = useState(false);
  const [isEditTenantModalOpen, setIsEditTenantModalOpen] = useState(false);
  const [tenantEditSet, setTenantEdit] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [featureData, setFeatureData] = useState<any>(null);
  const existingParty = useMemo(() => {
    const partiesArray = Array.isArray(propertyParties)
      ? propertyParties
      : propertyParties
      ? [propertyParties]
      : [];
    return partiesArray.filter((party: any) => party.propertyId === property?.id);
  }, [propertyParties, property]);

  useEffect(() => {
    dispatch(fetchtenants({ page: 1, search: "" }));
    dispatch(fetchVendors({ page: 1, search: "" }));
    if (property?.id) dispatch(fetchPropertyParties(property.id));
  }, [dispatch, property, isAddTenantModalOpen, isEditTenantModalOpen]);

  useEffect(() => {
    if (property && existingParty.length > 0 && tenants.length > 0) {
      const matchingTenants = existingParty
        .map((p: any) => tenants.find((t: any) => t.id === p.Tenantid))
        .filter(Boolean);
      setSelectedTenants(matchingTenants);
    }
  }, [property, existingParty, tenants]);

  const handleTenantChange = useCallback(
    (tenantId: string) => {
      const tenant = tenants.find((t: any) => t.id === tenantId);
      if (!tenant) return;

      setSelectedTenants(prev => {
        const isSelected = prev.some(t => t.id === tenantId);
        if (isSelected) {
          return prev.filter(t => t.id !== tenantId);
        } else {
          return [...prev, tenant];
        }
      });
    },
    [tenants]
  );

  const handlePageChange = useCallback(
    (page: number) => {
      if (page > 0 && page <= totalPages) {
        setCurrentPage(page);
        dispatch(fetchtenants({ page, search: "" }));
      }
    },
    [dispatch, totalPages]
  );



    useEffect(() => {
      async function fetchFeature() {
        try {
          const accessToken = await DEFAULT_COOKIE_GETTER("access_token");
          const headers = {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/x-www-form-urlencoded",
          };
          const params = `?propertyId=${property.id}`;
          const response = await getApi(`property-management/feature`, params, headers);
          console.log(response);
          const data: any = response;
          if (data?.features && data?.features.length > 0) {
            // Assuming only one feature per property, integrate the first feature.
            setFeatureData(data.features[0]);

          }
        } catch (error) {
          console.error("Error fetching features:", error);
        }
      }
      if (property?.id) {
        fetchFeature();
      }
    }, [property?.id]);
  



  useEffect(() => {
    if (
      propertyParties.data &&
      propertyParties.data.tenants &&
      propertyParties.data.tenants.length > 0
    ) {
      // Map tenants from propertyParties.tenants to full tenant objects from tenants list
      const matchingTenants = propertyParties.data.tenants
        .map((pt: any) => tenants.find((t: any) => t.id === pt.id))
        .filter(Boolean);

      setSelectedTenants(matchingTenants);
      // Find landlord by VendorId in vendors list
      const landlord =
        vendors.find((v: any) => v.id === propertyParties.data.VendorId) ||
        propertyParties.vendor ||
        null;
      setSelectedLandlord(landlord);
    } else {
      setSelectedTenants([]);
      setSelectedLandlord(null);
    }
  }, [propertyParties, property, tenants, vendors]);

  const handleDeleteTenant = useCallback(
    async (id: string) => {
      if (!(await confirmDialog("Delete this tenant? This cannot be undone."))) return;
      try {
        await dispatch(deleteTenant(id)).unwrap();
        toast.success("Tenant deleted successfully!");
      } catch (error) {
        toast.error("Failed to delete tenant");
      }
    },
    [dispatch]
  );

  const handleEditTenant = useCallback((tenant: any) => {
    setTenantEdit(tenant);
    setIsEditTenantModalOpen(true);
  }, []);

  const handleSaveParty = useCallback(async () => {
    if (selectedTenants.length === 0 || !selectedLandlord) {
      toast.error("Please select both tenants and landlord.");
      return;
    }

    const partyData: any = {
      propertyId: property.id,
      tenantId: selectedTenants,
      vendorId: selectedLandlord.id,
    };

    try {
      await dispatch(upsertPropertyParty(partyData)).unwrap();

      toast.success("Parties data saved successfully!");
      dispatch(fetchPropertyParties(property.id));
    } catch (error) {
      toast.error("Failed to save parties.");
    }
  }, [dispatch, property, selectedTenants, selectedLandlord]);

  useEffect(() => {
console.log("Selected Tenants:", selectedTenants);

  }, [selectedTenants]);

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight mb-4">Parties</h1>

      <div className="flex flex-col md:flex-row gap-6">
        <div className="w-full md:w-1/2">
          <label className="block mb-2 text-lg font-semibold text-foreground">Select Tenants</label>

          <button
            type="button"
            onClick={() => setTenantDropdownOpen(prev => !prev)}
            className="w-full border bg-transparent rounded-md px-4 py-2 text-sm text-left  shadow-sm flex justify-between items-center"
          >
            {selectedTenants.length > 0
              ? selectedTenants.map(t => `${t.FirstName} ${t.SureName}`).join(", ")
              : "Select tenants"}
            <ChevronDown className="w-4 h-4 ml-2" />
          </button>

          {isTenantDropdownOpen && (
            <div className="border rounded-md mt-2 max-h-60 overflow-y-auto space-y-2 shadow-sm p-2 z-10 relative">
              {tenants.map(tenant => {
                const isSelected = selectedTenants.some(t => t.id === tenant.id);
                return (
                  <div
                    key={tenant.id}
                    onClick={() => handleTenantChange(tenant.id)}
                    className={`cursor-pointer px-3 py-1 rounded hover:bg-muted text-sm ${
                      isSelected ? "bg-primary/10 text-primary font-medium" : ""
                    }`}
                  >
                    {tenant.FirstName} {tenant.SureName}
                  </div>
                );
              })}
            </div>
          )}

          <div className="p-6 mt-4 rounded-2xl shadow-md border border-border">
            <h2 className="text-2xl font-bold flex items-center gap-2 mb-4">
              <User className="h-6 w-6 text-primary" /> Selected Tenant(s)
            </h2>
            {selectedTenants.length > 0 ? (
              selectedTenants.map(tenant => (
                <div key={tenant.id} className="mb-4 p-3 border-b border-border">
                  <p>
                    <strong>Name:</strong> {tenant.title} {tenant.FirstName} {tenant.SureName}
                  </p>
                  <p>
                    <strong>Email:</strong> {tenant.Email}
                  </p>
                  <p>
                    <strong>Mobile:</strong> {tenant.MobileNo}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground italic">No tenants selected.</p>
            )}

            <Button onClick={handleSaveParty} className="mt-4">
              Save Parties
            </Button>
          </div>
        </div>

        <div className="w-full md:w-1/2">
          <div className="p-6 rounded-2xl shadow-md border border-border">
            <h2 className="text-2xl font-bold flex items-center gap-2 mb-4">
              <Building2 className="h-6 w-6 text-primary mb-2" /> Landlord Details
            </h2>

            <VendorPicker
              label="Select Landlord"
              name="landlord"
              watch={() => selectedLandlord?.id || ""}
              setValue={(_name: string, value: string) => {
                const landlord = vendors.find((l: any) => l.id === value);
                setSelectedLandlord(landlord || null);
              }}
              clearErrors={() => {}}
            />

            {vendorLoading ? (
              <div className="flex items-center space-x-2">
                <Loader2 className="h-5 w-5 animate-spin" />
                <p>Loading landlords...</p>
              </div>
            ) : selectedLandlord ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-border shadow-sm">
                  <p>
                    <strong>Name:</strong> {selectedLandlord.firstName} {selectedLandlord.lastName}
                  </p>
                  <p>
                    <strong>Email:</strong> {selectedLandlord.email}
                  </p>
                  <p>
                    <strong>Phone:</strong> {selectedLandlord.phone}
                  </p>
                  <p>
                    <strong>Address:</strong> {selectedLandlord.addressLine1}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground italic">No landlord selected.</p>
            )}
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Tenants</h2>
          <Button
            onClick={() => setIsAddTenantModalOpen(true)}
            disabled={!selectedLandlord}
            title={!selectedLandlord ? "Select and save a landlord above before adding a tenant" : undefined}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Tenant
          </Button>
        </div>
        {!selectedLandlord && (
          <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Select a landlord and click "Save Parties" above before adding a tenant — a tenant can't be linked to this property until it has a landlord.
          </p>
        )}
        <table className="min-w-full border">
          <thead>
            <tr>
              <SortableTh sortKey="name" sort={sort} onSort={toggle} className="px-4 py-2">Name<AutoHint for="Name" /></SortableTh>
              <SortableTh sortKey="email" sort={sort} onSort={toggle} className="px-4 py-2">Email<AutoHint for="Email" /></SortableTh>
              <SortableTh sortKey="phone" sort={sort} onSort={toggle} className="px-4 py-2">Phone<AutoHint for="Phone" /></SortableTh>
              <th className="px-4 py-2">Actions<AutoHint for="Actions" /></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4}>Loading...</td>
              </tr>
            ) : tenants.length > 0 ? (
              sortRows(tenants, sort, (t: any, k) => k==='name' ? t.FirstName : k==='email' ? t.Email : k==='phone' ? t.MobileNo : null).map((tenant: any) => (
                <tr key={tenant.id}>
                  <td className="px-4 py-2">{tenant.FirstName}</td>
                  <td className="px-4 py-2">{tenant.Email}</td>
                  <td className="px-4 py-2">{tenant.MobileNo}</td>
                  <td className="px-4 py-2">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEditTenant(tenant)}>
                          <Edit className="mr-2 h-4 w-4" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => handleDeleteTenant(tenant.id)}>
                          <Trash className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="px-4 py-8 text-center" colSpan={4}>
                  No tenants found.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious onClick={() => handlePageChange(currentPage - 1)} />
            </PaginationItem>
            {Array.from({ length: totalPages }, (_, index) => (
              <PaginationItem key={index}>
                <PaginationLink
                  onClick={() => handlePageChange(index + 1)}
                  isActive={currentPage === index + 1}
                >
                  {index + 1}
                </PaginationLink>
              </PaginationItem>
            ))}
            <PaginationItem>
              <PaginationNext onClick={() => handlePageChange(currentPage + 1)} />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>

      <div className="flex gap-4 my-4">
        <Button onClick={() => setTenantPdfOpen(true)}>Tenant Address PDF</Button>
        <Button onClick={() => setLandlordPdfOpen(true)}>Landlord Address PDF</Button>
      </div>

      <Dialog open={isTenantPdfOpen} onOpenChange={setTenantPdfOpen}>
        <DialogContent className="w-full h-full">
          <PDFViewer width="100%" height="100%">
            <EnvelopePDF
              recipient={{
              
                name: `${selectedTenants[0]?.title?.toUpperCase()} ${selectedTenants[0]?.FirstName} ${selectedTenants[0]?.SureName}`,
                addressLine1: `${featureData?.DoorNumber} ${featureData?.Road || ""}`,
                city: featureData?.towns || "",
                postcode: property?.postCode || "",
              }}
              sender={{
               addressLine1: import.meta.env.VITE_PUBLIC_OFFICE_ADDRESS || "235 Cranbrook Road",
                city: import.meta.env.VITE_PUBLIC_OFFICE_CITY || "Ilford, Essex",
                postcode: import.meta.env.VITE_PUBLIC_OFFICE_POSTCODE || "IG1 4TD",
              }}
            />
          </PDFViewer>
        </DialogContent>
      </Dialog>

      {/* Landlord PDF Modal */}
      <Dialog open={isLandlordPdfOpen} onOpenChange={setLandlordPdfOpen}>
        <DialogContent className="w-full h-full">
          <PDFViewer width="100%" height="100%">
            <EnvelopePDF
              recipient={{
                name: `${selectedLandlord?.firstName} ${selectedLandlord?.lastName}`,
                addressLine1: selectedLandlord?.addressLine1 || "",
                city: selectedLandlord?.city || "",
                postcode: selectedLandlord?.postcode || "",
              }}
              sender={{
                addressLine1: import.meta.env.VITE_PUBLIC_OFFICE_ADDRESS || "235 Cranbrook Road",
                city: import.meta.env.VITE_PUBLIC_OFFICE_CITY || "Ilford, Essex",
                postcode: import.meta.env.VITE_PUBLIC_OFFICE_POSTCODE || "IG1 4TD",
              }}
            />
          </PDFViewer>
        </DialogContent>
      </Dialog>

      <AddTenant
        isOpen={isAddTenantModalOpen}
        onClose={() => setIsAddTenantModalOpen(false)}
        propertyId={property?.id}
      />
      {isEditTenantModalOpen && (
        <EditTenant
          isOpen={isEditTenantModalOpen}
          onClose={() => setIsEditTenantModalOpen(false)}
          tenant={tenantEditSet}
        />
      )}
    </div>
  );
};

export default React.memo(Parties);
