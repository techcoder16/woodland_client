import { ReactNode } from "react";
import { formatPropertyReference } from "@/utils/propertyReference";

// Every column the Properties list can show. `sortKey` is only set where the
// backend can sort on it. Users pick which ones to show; the choice is kept
// in the browser (see usePropertyColumns).
export type PropertyColumn = {
  key: string;
  label: string;
  sortKey?: string;
  defaultVisible?: boolean;
  render: (p: any) => ReactNode;
};

const yesNo = (v: unknown) => (v === true ? "Yes" : v === false ? "No" : "-");
const dash = (v: unknown) => (v === null || v === undefined || v === "" ? "-" : (v as ReactNode));

const occupancyBadge = (p: any) => (
  <span
    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
      p.occupancyState === "OCCUPIED"
        ? "bg-success/10 text-success"
        : p.occupancyState === "ARCHIVED"
        ? "bg-muted text-muted-foreground"
        : "bg-warning/10 text-warning"
    }`}
  >
    {p.occupancyState === "OCCUPIED" ? "Occupied" : p.occupancyState === "ARCHIVED" ? "Archived" : "Vacant"}
  </span>
);

const publishBadge = (p: any) => (
  <span
    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
      p.propertyStatus === "PUBLISHED" ? "bg-primary/10 text-primary" : "bg-secondary text-secondary-foreground"
    }`}
  >
    {p.propertyStatus === "PUBLISHED" ? "Published" : "Draft"}
  </span>
);

export const PROPERTY_COLUMNS: PropertyColumn[] = [
  { key: "no", label: "No", sortKey: "propertyNumber", defaultVisible: true, render: (p) => formatPropertyReference(p.propertyNumber) },
  { key: "address", label: "Address", sortKey: "address", defaultVisible: true, render: (p) => `${p.addressLine1 ?? ""}, ${p.town ?? ""}` },
  { key: "country", label: "Country", sortKey: "country", defaultVisible: true, render: (p) => dash(p.country) },
  { key: "category", label: "Category", sortKey: "category", defaultVisible: true, render: (p) => dash(p.category) },
  { key: "occupancy", label: "Status", defaultVisible: true, render: occupancyBadge },
  { key: "propertyStatus", label: "Property Status", sortKey: "status", defaultVisible: true, render: publishBadge },
  { key: "price", label: "Price", sortKey: "price", defaultVisible: true, render: (p) => dash(p.price) },
  { key: "archivedAt", label: "Archived on", sortKey: "archivedAt", render: (p) => (p.archivedAt ? new Date(p.archivedAt).toLocaleDateString("en-GB") : "-") },
  { key: "landlord", label: "Landlord", sortKey: "landlord", render: (p) => dash([p.vendor?.firstName, p.vendor?.lastName].filter(Boolean).join(" ")) },
  { key: "postCode", label: "Postcode", sortKey: "postCode", render: (p) => dash(p.postCode) },
  { key: "town", label: "Town", sortKey: "town", render: (p) => dash(p.town) },
  { key: "bedrooms", label: "Bedrooms", sortKey: "bedrooms", render: (p) => dash(p.bedrooms) },
  { key: "bathrooms", label: "Bathrooms", render: (p) => dash(p.bathrooms) },
  { key: "receptions", label: "Receptions", render: (p) => dash(p.receptions) },
  { key: "propertyType", label: "Property type", render: (p) => dash(p.propertyTypeCategory) },
  { key: "rentPerMonth", label: "Rent / month", render: (p) => dash(p.rentPerMonth) },
  { key: "rentDueDate", label: "Rent due date", render: (p) => dash(p.rentDueDate) },
  { key: "termMonths", label: "Term (months)", render: (p) => dash(p.termMonths) },
  { key: "managementDate", label: "Management date", render: (p) => dash(p.managementDate) },
  { key: "council", label: "Council", render: (p) => dash(p.councilName) },
  { key: "parking", label: "Parking", render: (p) => yesNo(p.hasParking) },
  { key: "garden", label: "Garden", render: (p) => yesNo(p.hasGarden) },
  { key: "lift", label: "Lift", render: (p) => yesNo(p.lift) },
];
