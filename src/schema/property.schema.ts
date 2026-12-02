import { z } from "zod";

const roomSchema = z.object({
  name: z.string().optional(),
  length: z.union([z.string(), z.number()]).optional(),
  width: z.union([z.string(), z.number()]).optional(),
});

  


export const propertySchema =
z.object({

  for: z.string().nullable().default(null).describe("For field is required."),
  category: z.string().nullable().default(null).describe("Category is required."),
  propertyTypeCategory: z.string().nullable().default(null).describe("Property type category is required."),
  bedrooms: z.union([z.string(), z.number()]).nullable().default(null).describe("Number of bedrooms."),
  bathrooms: z.union([z.string(), z.number()]).nullable().default(null).describe("Number of bathrooms."),
  receptions: z.union([z.string(), z.number()]).nullable().default(null).describe("Number of receptions."),
  floorNumber: z.union([z.string(), z.number()]).nullable().default(null).describe("Floor number."),
  floorLevel: z.string().nullable().optional(),
  videoFileIds: z.array(z.string()).optional().default([]),
  steps: z.union([z.string(), z.number()]).nullable().default(null).describe("Number of steps."),
  bedroomsGround: z.union([z.string(), z.number()]).nullable().default(null).describe("Bedrooms on the ground floor."),
  bedroomsFirst: z.union([z.string(), z.number()]).nullable().default(null).describe("Bedrooms on the first floor."),
  hasParking: z.boolean().nullable().default(false).describe("Parking."),
  communal: z.boolean().nullable().default(false).describe("Communal areas."),
  fireRiskAssessmentFileId: z.string().nullable().optional(),
  councilId: z.string().nullable().optional(),
  councilName: z.string().nullable().optional(),
  wheelchairAccess: z.boolean().nullable().default(false).describe("Wheelchair access."),
  hasGarden: z.boolean().nullable().default(false).describe("Garden."),
  lift: z.boolean().nullable().default(false).describe("Lift."),
  gas: z.boolean().nullable().default(false).describe("Gas."),
  price: z.string().nullable().default(null).describe("Price is required."),
  // UK postcode, checked whenever one is entered (Add and Edit alike).
  postCode: z.string().nullable().default(null).refine(
    (v) => !v || !v.trim() || /^[A-Z]{1,2}[0-9][A-Z0-9]?\s*[0-9][A-Z]{2}$/i.test(v.trim()),
    { message: "Enter a valid UK postcode, e.g. IG11 9XH." },
  ),
  propertyNo: z.string().nullable().default(null).describe("Property number is required."),

  addressLine1: z.string({ required_error: "Address Line 1 is required." }).min(1, "Address Line 1 cannot be empty."),
  addressLine2: z.string().nullable().default(null).describe("Address Line 2 is required."),
  town: z.string().nullable().default(null).describe("Town is required."),
  country: z.string().nullable().default(null).transform(val => val ?? "").pipe(z.string().min(1, "Country is required.")),

  // StoredFile ids (FileUploadField uploads to S3). Certificates are
  // ComplianceDocument rows, staged separately in the wizard.
  photographFileId: z.string().nullable().optional(),
  floorPlanFileId: z.string().nullable().optional(),
  photographFileIds: z.array(z.string()).optional().default([]),
  floorPlanFileIds: z.array(z.string()).optional().default([]),
  managementDate: z.string().nullable().optional(),
  rentEffectiveDate: z.string().nullable().optional(),
  rentDueDate: z.string().nullable().optional(),
  rentPerMonth: z.string().nullable().optional(),
  rentPayableInAdvance: z.string().nullable().optional(),
  rentPayableTiming: z.string().nullable().optional(),
  rentalTerms: z.string().nullable().optional(),
  termMonths: z.string().nullable().optional(),

  status: z.string().nullable().default(null).describe("Status is required."),
  // Landlord is optional on Add and Edit (client request).
  vendor: z.string().nullable().default(null).optional(),
  rooms: z.array(roomSchema).optional(),
  attachmentFileIds: z.array(z.string()).optional().default([]),
  propertyStatus: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT").optional(),
});

