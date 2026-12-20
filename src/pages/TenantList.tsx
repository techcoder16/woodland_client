import { confirmDialog } from "@/components/ConfirmHost";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { AutoHint } from "@/components/ui/hint";
import { useAppDispatch, useAppSelector } from "@/redux/reduxHooks";
import { deleteTenant, fetchtenants } from "@/redux/dataStore/tenantSlice";
import { Button } from "@/components/ui/button";
import { Edit, Eye, Filter, MoreHorizontal, PhoneCall, Plus, Search, Trash } from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { AddTenant } from "./AddTenant";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import EditTenant from "./EditTenant";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { Phone } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { SortableTh, useSort } from "@/components/SortableTh";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TenantList = ({ property }: any) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  // Redux selectors
  const { tenants, totalPages, loading, error } = useAppSelector((state) => state.tenants);

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 300);
  // Local state
  const [isAddTenantModalOpen, setIsAddTenantModalOpen] = useState(false);
  const [isEditTenantModalOpen, setIsEditTenantModalOpen] = useState(false);
  const [tenantEditSet, setTenantEdit] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const { sort, toggle: baseToggleSort } = useSort();
  // Sorting goes back to page 1 in the same update, so only one request is made.
  const toggleSort = (key: string) => {
    setCurrentPage(1);
    baseToggleSort(key);
  };

  useEffect(() => {
    dispatch(fetchtenants({
      page: currentPage,
      search: debouncedSearchTerm,
      status: statusFilter === "all" ? "" : statusFilter,
      ...sort,
    }));
  }, [dispatch, currentPage, debouncedSearchTerm, statusFilter, sort, isAddTenantModalOpen, isEditTenantModalOpen]);

  // Any filter or sort change starts again from page 1.
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchTerm, statusFilter]);
  // Memoized handler for pagination change
  const handlePageChange = useCallback(
    (page: number) => {
      if (page > 0 && page <= totalPages) {
        setCurrentPage(page);
      }
    },
    [totalPages]
  );

  // Memoized handler for deleting a tenant
  const handleDeleteTenant = useCallback(
    async (id: string) => {
      if (!await confirmDialog("Delete this occupier? This can't be undone from the app.")) return;
      try {
        // The server refuses if the occupier still has a live occupancy or
        // property link, and the toast below shows its reason.
        await dispatch(deleteTenant(id)).unwrap();
        toast.success("Occupier deleted");
      } catch (error) {
        console.log(error)
        toast.error(error || "Failed to delete occupier");
      }
    },
    [dispatch]
  );

  const handleEditTenant = useCallback((tenant: any) => {
    setTenantEdit(tenant);
    setIsEditTenantModalOpen(true);
  }, []);


  return (

    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h1 className="hero-stat text-[2rem]">Occupiers</h1>
        </div>


        {/* Tenant List with Pagination */}


        <div className="space-y-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">

            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-1 items-center gap-2">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 px-4 py-3 text-left font-medium" />
                  <Input
                    type="search"
                    placeholder="Search Occupiers..."
                    className="pl-8"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />

                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-36 shrink-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>

              </div>
            </div>


            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ">
              <Button className="ml-auto" onClick={() => setIsAddTenantModalOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Occupier
              </Button>
            </div>
  </div>

            <div className="surface overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead>
                    <tr className="border-b border-border/70">
                      <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Title<AutoHint for="Title" /></th>
                      <SortableTh sortKey="name" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Name<AutoHint for="Name" /></SortableTh>
                      <SortableTh sortKey="email" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Email<AutoHint for="Email" /></SortableTh>
                      <SortableTh sortKey="mobile" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Phone<AutoHint for="Phone" /></SortableTh>
                      <SortableTh sortKey="type" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Type<AutoHint for="Type" /></SortableTh>
                      <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Status<AutoHint for="Status" /></th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Actions<AutoHint for="Actions" /></th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={7} className="text-center p-4 text-muted-foreground">
                          Loading...
                        </td>
                      </tr>
                    ) : tenants && tenants.length > 0 ? (
                      tenants.map((tenant: any) => (
                        <tr
                          key={tenant.id}
                          className="border-b border-border/50 hover:bg-muted/40 transition-colors cursor-pointer"
                          onClick={() => navigate(`/tenants/${tenant.id}`)}
                        >
                          <td className="px-4 py-3 text-sm">{tenant.title}</td>
                          <td className="px-4 py-3 text-sm">{[tenant.FirstName, tenant.SureName].filter(Boolean).join(" ")}</td>
                          <td className="px-4 py-3 text-sm">{tenant.Email}</td>
                          <td className="px-4 py-3 text-sm">
                            <div className="flex items-center gap-2">
                              <Phone className="h-4 w-4 text-muted-foreground" />
                              {tenant.MobileNo}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm">
                            {tenant.occupierType ? (tenant.occupierType === "COUNCIL" ? "Council" : "Private") : "-"}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            {/* Active only while linked to a property through a live occupancy */}
                            <span className={tenant.isActive ? "rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" : "rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"}>
                              {tenant.isActive ? "Active" : "Inactive"}
                            </span>
                            {tenant.currentOccupancy?.property?.addressLine1 && (
                              <p className="mt-0.5 text-xs text-muted-foreground">{tenant.currentOccupancy.property.addressLine1}</p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => navigate(`/tenants/${tenant.id}`)}>
                                  <Eye className="mr-2 h-4 w-4" />
                                  View
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleEditTenant(tenant)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => handleDeleteTenant(tenant.id)}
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
                        <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                          No occupiers found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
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

          {/* Modals */}
          <AddTenant isOpen={isAddTenantModalOpen} onClose={() => setIsAddTenantModalOpen(false)} />
          {isEditTenantModalOpen && (
            <EditTenant
              isOpen={isEditTenantModalOpen}
              onClose={() => setIsEditTenantModalOpen(false)}
              tenant={tenantEditSet}
            />
          )}

        </div>

      </div>


    </DashboardLayout>
  );
};

export default React.memo(TenantList);
