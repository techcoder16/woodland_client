import { confirmDialog } from "@/components/ConfirmHost";
import React, { useState, useEffect, useCallback } from "react";
import { AutoHint } from "@/components/ui/hint";
import { Button } from "@/components/ui/button";

import { useNavigate } from "react-router-dom";
import { toast } from "sonner";


import {

  Trash,
 
  Search,
  Plus,
  User,
  Phone,
  MoreHorizontal,
  Edit,
  MapPin,
  Eye,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";

import { fetchVendors, deleteVendor } from "@/redux/dataStore/vendorSlice";

import { useAppDispatch, useAppSelector } from "@/redux/reduxHooks"; // ✅ Use typed hooks

import DashboardLayout from "@/components/layout/DashboardLayout";
import { SortableTh, useSort } from "@/components/SortableTh";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

const VendorList = () => {
  const dispatch = useAppDispatch(); // ✅ Use typed dispatch
  const { vendors, totalPages, loading } = useAppSelector(state => state.vendors);
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 300);
  const [currentPage, setCurrentPage] = useState(1);
  const [town, setTown] = useState("");
  const debouncedTown = useDebouncedValue(town, 300);
  const [hasProperty, setHasProperty] = useState("all");
  const { sort, toggle: baseToggleSort } = useSort();
  // Sorting goes back to page 1 in the same update, so only one request is made.
  const toggleSort = (key: string) => {
    setCurrentPage(1);
    baseToggleSort(key);
  };
  const navigate = useNavigate();

  useEffect(() => {
    dispatch(fetchVendors({
      page: currentPage,
      search: debouncedSearchTerm,
      town: debouncedTown,
      hasProperty: hasProperty === "all" ? "" : hasProperty,
      ...sort,
    }));
  }, [dispatch, currentPage, debouncedSearchTerm, debouncedTown, hasProperty, sort]);

  // Any filter or sort change starts again from page 1.
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchTerm, debouncedTown, hasProperty]);

  const handleDeleteVendor = useCallback(async (id: string) => {
    if (!(await confirmDialog("Delete this landlord? This cannot be undone."))) return;
    try {
      await dispatch(deleteVendor(id)).unwrap();

      toast.success("Landlord deleted successfully!");
    } catch (error) {
      console.log(error);

      toast.error(error);
    }
  }, []);

  const handleEditVendor = (vendor: any) => {
    navigate(`/vendors/edit`, { state: { vendor } });
  };

  // useEffect(() => {
  //   fetchVendors();

  // }, [currentPage, searchTerm,deleted]);

  const handlePageChange = (page: number) => {
    if (page > 0 && page <= totalPages) {
      setCurrentPage(page);
    }
  };
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h1 className="hero-stat text-[2rem]">Landlords</h1>
        </div>
        <div className="space-y-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-1 items-center gap-2">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 px-4 py-3 text-left font-medium" />
                <Input
                  type="search"
                  placeholder="Search landlords..."
                  className="pl-8"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
              </div>
              <Input
                placeholder="Town"
                className="w-36"
                value={town}
                onChange={e => setTown(e.target.value)}
              />
              <Select value={hasProperty} onValueChange={setHasProperty}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All landlords</SelectItem>
                  <SelectItem value="yes">With property</SelectItem>
                  <SelectItem value="no">No property</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => navigate("/vendors/add")}>
                <Plus className="mr-2 h-4 w-4" />
                Add Landlord
              </Button>
            </div>
          </div>
          <div className="surface">
            {/* Desktop Table - Hidden on mobile */}
            <div className="hidden lg:block overflow-x-auto max-h-[60vh]">
              <table className="min-w-full border-collapse table-auto">
                <thead className="bg-background">
                  <tr className="border-b border-border/70">
                    <SortableTh sortKey="name" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Landlord<AutoHint for="Landlord" /></SortableTh>
                    <SortableTh sortKey="town" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Address<AutoHint for="Address" /></SortableTh>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Property</th>
                    <SortableTh sortKey="phone" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Contact</SortableTh>
                    <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground">Actions<AutoHint for="Actions" /></th>
                  </tr>
                </thead>
                <tbody>
                  {vendors && vendors.length > 0 ? (
                    vendors.map((vendor: any) => (
                      <tr
                        key={vendor.id}
                        className="border-b border-border/50 hover:bg-muted/40 transition-colors cursor-pointer"
                        onClick={() => navigate(`/vendors/${vendor.id}`)}
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium">
                            {vendor.firstName} {vendor.lastName}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-sm space-y-1">
                            <div>{vendor.addressLine1}</div>
                            {vendor.addressLine2 && <div>{vendor.addressLine2}</div>}
                            <div className="text-muted-foreground">
                              {vendor.town}, {vendor.country} {vendor.postCode}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {vendor.property && vendor.property.length > 0 ? (
                            <div className="text-sm space-y-1">
                              {vendor.property.map((property: any) => (
                                <button
                                  key={property.id}
                                  type="button"
                                  className="flex items-start gap-1 text-left hover:underline"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/properties/${property.id}`);
                                  }}
                                >
                                  <MapPin className="h-3.5 w-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                                  <span>{property.addressLine1}</span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="text-sm text-muted-foreground">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Phone className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">{vendor.phone}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" aria-label="Edit landlord" onClick={() => handleEditVendor(vendor)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => navigate(`/vendors/${vendor.id}`)}>
                                <Eye className="mr-2 h-4 w-4" />
                                View
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleEditVendor(vendor)}>
                                <Edit className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => handleDeleteVendor(vendor.id)}
                                className="text-destructive focus:text-destructive"
                              >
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
                      <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                        No landlords found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Layout - Visible on mobile/tablet */}
            <div className="lg:hidden space-y-3 p-3 max-h-[60vh] overflow-y-auto">
              {vendors && vendors.length > 0 ? (
                vendors.map((vendor: any) => (
                  <div
                    key={vendor.id}
                    className="border border-border/70 rounded-lg p-4 bg-card hover:bg-muted/30 transition-colors"
                  >
                    {/* Header Row */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        {/* Avatar */}
                        <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center text-primary-foreground font-semibold text-sm flex-shrink-0">
                          {vendor.firstName?.[0]}
                          {vendor.lastName?.[0]}
                        </div>
                        {/* Name */}
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm truncate">
                            {vendor.firstName} {vendor.lastName}
                          </div>
                        </div>
                      </div>
                      {/* Actions */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 flex-shrink-0">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => navigate(`/vendors/${vendor.id}`)}>
                            <Eye className="mr-2 h-4 w-4" />
                            View
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEditVendor(vendor)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => handleDeleteVendor(vendor.id)}
                            className="text-destructive focus:text-destructive"
                          >
                            <Trash className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-1 gap-2 text-sm">
                      {/* Address */}
                      {vendor.addressLine1 && (
                        <div className="flex items-start gap-2">
                          <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div>{vendor.addressLine1}</div>
                            {vendor.addressLine2 && <div>{vendor.addressLine2}</div>}
                            <div className="text-muted-foreground">
                              {vendor.town}
                              {vendor.country && `, ${vendor.country}`}
                              {vendor.postCode && ` ${vendor.postCode}`}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Phone */}
                      {vendor.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                          <span className="flex-1">{vendor.phone}</span>
                        </div>
                      )}

                      {/* Linked Property */}
                      {vendor.property && vendor.property.length > 0 && (
                        <div className="flex flex-col gap-1">
                          {vendor.property.map((property: any) => (
                            <button
                              key={property.id}
                              type="button"
                              className="flex items-center gap-2 text-left hover:underline"
                              onClick={() => navigate(`/properties/${property.id}`)}
                            >
                              <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                              <span className="flex-1">{property.addressLine1}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8">
                  <div className="mx-auto h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                    <User className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-medium mb-2">No landlords found</h3>
                  <p className="text-muted-foreground text-sm">
                    Try adjusting your search or filters
                  </p>
                </div>
              )}
            </div>
          </div>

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
      </div>


    </DashboardLayout>
  );
};

export default VendorList;
