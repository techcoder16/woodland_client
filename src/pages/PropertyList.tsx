import React, { useState, useEffect } from "react";
import { AutoHint } from "@/components/ui/hint";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { Tabs, TabsList, TabsTriggerLg } from "@/components/ui/tabs";
import { Archive, Pencil, Trash, SquareChartGantt, Search, Plus, User, Edit, MoreHorizontal, Eye } from "lucide-react";
import { patch } from "@/helper/api";
import { cn } from "@/lib/utils";
import { Link, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/redux/reduxHooks";
import { formatPropertyReference } from "@/utils/propertyReference";
import { fetchProperties, deleteProperty } from "@/redux/dataStore/propertySlice";
import { useToast } from "@/components/ui/use-toast";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { SortableTh, useSort } from "@/components/SortableTh";

const PropertyList = () => {
  const dispatch = useAppDispatch();

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 300);
  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<"all" | "draft" | "published">("all");
  // Occupied / Vacant / Archived. "" = every property that is not archived.
  const [occupancyState, setOccupancyState] = useState("");
  const [reload, setReload] = useState(0);
  const [postCode, setPostCode] = useState("");
  const [category, setCategory] = useState("");
  const debouncedPostCode = useDebouncedValue(postCode, 300);
  const debouncedCategory = useDebouncedValue(category, 300);
  const { sort, toggle: toggleSort } = useSort();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { properties, totalPages, loading } = useAppSelector(
    (state) => state.properties
  );

  useEffect(() => {
    const params: any = { page: currentPage, search: debouncedSearchTerm };

    // Add propertyStatus filter if not "all"
    if (statusFilter === "draft") {
      params.propertyStatus = "DRAFT";
    } else if (statusFilter === "published") {
      params.propertyStatus = "PUBLISHED";
    }

    if (occupancyState) params.occupancyState = occupancyState;
    if (debouncedPostCode) params.postCode = debouncedPostCode;
    if (debouncedCategory) params.category = debouncedCategory;
    Object.assign(params, sort);

    dispatch(fetchProperties(params));
  }, [dispatch, currentPage, debouncedSearchTerm, statusFilter, occupancyState, debouncedPostCode, debouncedCategory, sort, reload]);

  // Any filter or sort change starts again from page 1.
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchTerm, statusFilter, debouncedPostCode, debouncedCategory, sort]);

  const handleArchive = async (property: any, archived: boolean) => {
    const { error } = await patch(`properties/${property.id}/archive`, { archived });
    if (error) return toast({ title: "Error", description: error.message || "Could not update the property", variant: "destructive" });
    toast({ title: archived ? "Property archived" : "Property restored" });
    setReload((r) => r + 1);
  };

  const handleDeleteProperty = async (id: string) => {
    try {
      await dispatch(deleteProperty(id)).unwrap();
      toast({ title: "Success", description: "Property deleted successfully!" });
    } catch (error: any) {
      toast({
        title: "Error",
        description: typeof error === "string" ? error : error?.message || "Failed to delete property",
        variant: "destructive",
      });
      return;
    }
  };

  const handleEditProperty = (property: any) => {
    navigate(`/property/edit`, { state: { property } });
  };

  const handlePageChange = (page: number) => {
    if (page > 0 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  // Real navigation to its own page (/properties/:id) — not a state swap —
  // so it's a genuine, bookmarkable, separate page.
  const handleManageProperty = (property: any) => {
    navigate(`/properties/${property.id}`, { state: { property } });
  };

  return (
    <DashboardLayout>

<div className="space-y-6">
<h1 className="hero-stat text-[2rem]">Properties</h1>
<div className="space-y-4">
      {/* Status Filter Tabs */}
      <Tabs value={statusFilter} onValueChange={(value) => setStatusFilter(value as "all" | "draft" | "published")} className="w-full">
        <TabsList className="w-full">
          <TabsTriggerLg value="all">
            All Properties
          </TabsTriggerLg>
          <TabsTriggerLg value="draft">
            Drafts
          </TabsTriggerLg>
          <TabsTriggerLg value="published">
            Published
          </TabsTriggerLg>
        </TabsList>
      </Tabs>
      
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 items-center gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search properties..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          <select
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            value={occupancyState}
            onChange={(e) => { setOccupancyState(e.target.value); setCurrentPage(1); }}
            aria-label="Property status"
          >
            <option value="">All statuses</option>
            <option value="OCCUPIED">Occupied</option>
            <option value="VACANT">Vacant</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <Input
            placeholder="Postcode"
            className="w-32"
            value={postCode}
            onChange={(e) => setPostCode(e.target.value)}
          />
          <Input
            placeholder="Category"
            className="w-36"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </div>

           
        <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => { setOccupancyState(occupancyState === "ARCHIVED" ? "" : "ARCHIVED"); setCurrentPage(1); }}>
            <Archive className="mr-2 h-4 w-4" />
            {occupancyState === "ARCHIVED" ? "Back to properties" : "View Archived Properties"}
          </Button>
        <Button className="ml-auto" onClick={() => navigate("/property/add")}>
            <Plus className="mr-2 h-4 w-4" />
            Add Property
          </Button>

        </div>
</div>


<div className="surface overflow-hidden">
        <div className="overflow-x-auto">
        <table className="w-full text-sm">
  <thead>
    <tr className="border-b border-border/70">
      <SortableTh sortKey="propertyNumber" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left font-medium text-muted-foreground text-xs">No</SortableTh>
      <SortableTh sortKey="address" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left font-medium text-muted-foreground text-xs">Address<AutoHint for="Address" /></SortableTh>
      <SortableTh sortKey="country" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left font-medium text-muted-foreground text-xs">Country<AutoHint for="Country" /></SortableTh>
      <SortableTh sortKey="category" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left font-medium text-muted-foreground text-xs">Category</SortableTh>
      <th className="px-4 py-3 text-left font-medium text-muted-foreground text-xs">Status<AutoHint for="Status" /></th>
      <SortableTh sortKey="status" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left font-medium text-muted-foreground text-xs">Property Status</SortableTh>
      <SortableTh sortKey="price" sort={sort} onSort={toggleSort} className="px-4 py-3 text-left font-medium text-muted-foreground text-xs">Price</SortableTh>

    </tr>
  </thead>
  <tbody>
    {properties.length > 0 ? (
      properties.map((property: any) => (
        <tr
          key={property.id}
          className="border-b border-border/50 hover:bg-muted/40 transition-colors cursor-pointer"
          onClick={() => handleManageProperty(property)}
        >
          <td className="px-4 py-3">{formatPropertyReference(property.propertyNumber)}</td>
          <td className="px-4 py-3">
            {property.addressLine1}, {property.town}
          </td>
          <td className="px-4 py-3">{property.country}</td>
          <td className="px-4 py-3">{property.category}</td>
          <td className="px-4 py-3 text-center">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                property.occupancyState === "OCCUPIED"
                  ? "bg-success/10 text-success"
                  : property.occupancyState === "ARCHIVED"
                  ? "bg-muted text-muted-foreground"
                  : "bg-warning/10 text-warning"
              }`}
            >
              {property.occupancyState === "OCCUPIED" ? "Occupied" : property.occupancyState === "ARCHIVED" ? "Archived" : "Vacant"}
            </span>
          </td>
          <td className="px-4 py-3 text-center">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                property.propertyStatus === "PUBLISHED"
                  ? "bg-primary/10 text-primary"
                  : "bg-secondary text-secondary-foreground"
              }`}
            >
              {property.propertyStatus === "PUBLISHED" ? "Published" : "Draft"}
            </span>
          </td>
          <td className="px-4 py-3">{property.price}</td>
       
          <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
       <div className="flex items-center justify-end gap-1.5">
       <Button size="sm" variant="outline" className="h-7 whitespace-nowrap" onClick={() => handleEditProperty(property)}>
         <Edit className="mr-1 h-3.5 w-3.5" />Edit
       </Button>
       <Button size="sm" variant="outline" className="h-7 whitespace-nowrap" onClick={() => navigate(`/properties/${property.id}?tab=licences`, { state: { property } })}>Licence</Button>
       <Button size="sm" variant="outline" className="h-7 whitespace-nowrap" onClick={() => navigate(`/properties/${property.id}?tab=inspections`, { state: { property } })}>Inspection</Button>
       <DropdownMenu>
         <DropdownMenuTrigger asChild>
           <Button variant="ghost" size="icon">
             <MoreHorizontal className="h-4 w-4" />
           </Button>
         </DropdownMenuTrigger>
         <DropdownMenuContent align="end">
           <DropdownMenuItem onClick={() => handleManageProperty(property)}>
             <SquareChartGantt className="mr-2 h-4 w-4" />
             Manage
           </DropdownMenuItem>
           <DropdownMenuItem onClick={() => navigate(`/properties/${property.id}`, { state: { property } })}>
             <Eye className="mr-2 h-4 w-4" />
             View PDF
           </DropdownMenuItem>
           <DropdownMenuItem onClick={()=>handleEditProperty(property)}>
             <Edit className="mr-2 h-4 w-4" />
             {property.propertyStatus === "DRAFT" ? "Edit Draft" : "Edit"}
           </DropdownMenuItem>

           <DropdownMenuItem onClick={() => void handleArchive(property, property.occupancyState !== "ARCHIVED")}>
             <Archive className="mr-2 h-4 w-4" />
             {property.occupancyState === "ARCHIVED" ? "Restore from archive" : "Archive"}
           </DropdownMenuItem>
           <DropdownMenuSeparator />
           <DropdownMenuItem
             onClick={() => handleDeleteProperty(property.id)}
             className="text-destructive focus:text-destructive"
           >
             <Trash className="mr-2 h-4 w-4" />
             Delete
           </DropdownMenuItem>
         </DropdownMenuContent>
       </DropdownMenu>
       </div>
     </td>


        </tr>
      ))
    ) : (
      <tr>
        <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
          No properties found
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

    </div>
    </div>

      </DashboardLayout>
  );
};

export default PropertyList;
