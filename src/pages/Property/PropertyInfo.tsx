import React, { useCallback, useEffect, useState } from 'react';
import InputField from '../../utils/InputField';
import SelectField from '../../utils/SelectedField';
import VendorPicker from '../../utils/VendorPicker';
import RoomsTable from '../../utils/RoomsTable';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { countryOptions, isCountryUnlocked } from '@/lib/countrySetting';
import { useAppSelector } from '@/redux/reduxHooks';
import AddressSearchField from '@/components/AddressSearchField';

import { TOWN_AREA } from '@/lib/constant';
import FileUploadField from '@/utils/FileUploadField';
import { get } from '@/helper/api';

const propertyTypeCategoryOptions = [
  { value: 'house', label: 'House' },
  { value: 'studio', label: 'Studio' },
  { value: 'bungalow', label: 'Bungalow' },
  { value: 'flat', label: 'Flat' },
  { value: 'room', label: 'Room' },
  { value: 'maisonette', label: 'Maisonette' },
  { value: 'hmo', label: 'HMO' },
];

const FLOOR_LEVELS = ['Basement', 'Ground', 'First', 'Second', 'Third', 'Fourth'];

const PropertyInfo = ({ register, watch, clearErrors, setValue, errors, type, property }: any) => {
  const [floorOther, setFloorOther] = useState(false);

  const [council, setCouncil] = useState('');
  const [isAddingArea, setIsAddingArea] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [councilOptions, setCouncilOptions] = useState<{ value: string; label: string }[]>([]);

  useEffect(() => {
    get<{ councils: { id: string; name: string }[] }>('occupancy/councils').then(({ data }) =>
      setCouncilOptions((data?.councils || []).map((c) => ({ value: c.id, label: c.name }))),
    );
  }, []);

  const handleSelectChange = useCallback(
    (name: string, value: string) => {
      setValue(name, value);
      clearErrors(name);
    },
    [setValue, clearErrors]
  );

  const forOptions = [
    { value: 'guaranteed_rent', label: 'Guaranteed Rent' },
    { value: 'management', label: 'Management' },
  ];

  // Properties saved before the rename carry 'lease'; show them as Guaranteed Rent.
  const forValue = watch('for');
  useEffect(() => {
    if (forValue === 'lease') setValue('for', 'guaranteed_rent');
  }, [forValue, setValue]);

  const { vendors } = useAppSelector((state) => state.vendors);
  const selectedVendorId = watch('vendor');
  const selectedVendor = (vendors || []).find((v: any) => v.id === selectedVendorId);

  const landlordDetailRows = selectedVendor
    ? [
        { label: 'Name', value: `${selectedVendor.firstName ?? ''} ${selectedVendor.lastName ?? ''}`.trim() },
        {
          label: 'Address',
          value: [selectedVendor.addressLine1, selectedVendor.addressLine2, selectedVendor.town, selectedVendor.postCode, selectedVendor.country]
            .filter(Boolean)
            .join(', '),
        },
        { label: 'Phone', value: selectedVendor.phone },
        { label: 'Email', value: selectedVendor.email },
        { label: 'Account Name', value: selectedVendor.bankName },
      ].filter((row) => row.value)
    : [];

  const rooms = watch('rooms') || [];

  const propertyTypeCategory = watch('propertyTypeCategory');
  const typeKey = (propertyTypeCategory || '').toLowerCase();
  const isFlat = typeKey === 'flat';
  const isMaisonetteOrStudio = ['maisonette', 'studio'].includes(typeKey);
  const bedrooms = watch('bedrooms');
  const bedroomCount = Number(bedrooms) || 0;
  const isCommunal = !!watch('communal');
  const bathrooms = watch('bathrooms');
  const receptions = watch('receptions');
  const detailChips = [
    propertyTypeCategory,
    bedrooms ? `${bedrooms} bed` : null,
    bathrooms ? `${bathrooms} bath` : null,
    receptions ? `${receptions} reception` : null,
    bedroomCount >= 2 && (watch('bedroomsGround') || watch('bedroomsFirst')) ? `${watch('bedroomsGround') || 0} ground / ${watch('bedroomsFirst') || 0} first floor bed` : null,
    isFlat && watch('floorLevel') ? `${watch('floorLevel')} floor` : null,
    isMaisonetteOrStudio && watch('floorNumber') ? `${watch('floorNumber')} floor${Number(watch('floorNumber')) === 1 ? '' : 's'}` : null,
    watch('steps') ? `${watch('steps')} steps` : null,
    watch('wheelchairAccess') ? 'Wheelchair Access' : null,
    watch('hasGarden') ? 'Garden' : null,
    watch('hasParking') ? 'Parking' : null,
    isCommunal ? 'Communal' : null,
    watch('lift') ? 'Lift' : null,
    watch('gas') ? 'Gas' : null,
  ].filter(Boolean);

  return (
    <div className="w-full">
      <div className="p-4 w-full">
        <div className="text-lg font-medium flex justify-start underline p-5">Landlord</div>
        <VendorPicker
          label="Landlord (optional)"
          name="vendor"
          watch={watch}
          setValue={setValue}
          clearErrors={clearErrors}
          error={errors.vendor?.message?.toString()}
          selectedLabel={property?.vendor ? `${property.vendor.firstName ?? ''} ${property.vendor.lastName ?? ''}`.trim() : undefined}
        />

        {landlordDetailRows.length > 0 && (
          <div className="mt-3 rounded-md border border-border bg-muted/40 p-4">
            <p className="text-sm font-medium text-foreground mb-2">Landlord Details</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
              {landlordDetailRows.map((row) => (
                <div key={row.label}>
                  <p className="text-xs text-muted-foreground">{row.label}</p>
                  <p className="text-sm text-foreground">{row.value}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="p-4 w-full">
        <hr />

        <SelectField
          label="Type"
          name="for"
          watch={watch}
          setValue={setValue}
          options={forOptions}
          register={register}
          error={errors.for?.message?.toString()}
          onChange={(value) => handleSelectChange('for', value)}
        />
      </div>

      <div className="p-4 w-full">
        <div className="text-lg font-medium flex justify-start underline p-5">Address of property</div>

        {/* The address lookup is for new properties only; editing keeps the saved address. */}
        {!property && (
        <AddressSearchField
            onSelect={(address) => {
              if (address.addressLine1) setValue('addressLine1', address.addressLine1, { shouldValidate: true });
              if (address.addressLine2) setValue('addressLine2', address.addressLine2);
              if (address.town) {
                // Use the list when the town is in it, otherwise switch to manual entry so it is not lost.
                const opt = TOWN_AREA.find((t) => t.label.toLowerCase() === address.town!.toLowerCase());
                setIsAddingArea(!opt);
                setValue('town', opt ? opt.value : address.town, { shouldValidate: true });
              }
              if (address.postCode) setValue('postCode', address.postCode);
              setCouncil(address.council || '');
              // Pick the matching council in the Council box (e.g. "Redbridge" matches "London Borough of Redbridge").
              const norm = (v: string) => v.toLowerCase().replace(/^(london borough of|royal borough of|city of|borough of)\s+/, '').replace(/\s+(london borough|borough|city|council)$/, '').replace(/\s+council$/, '').trim();
              const match = councilOptions.find((c) => address.council && norm(c.label) === norm(address.council));
              if (match) setValue('councilId', match.value, { shouldValidate: true });
              if (address.council) setValue('councilName', address.council);
              // Ideal Postcodes returns England/Wales/Scotland/Northern Ireland;
              // the country field only offers "GB" as an option, so normalize.
              if (!isCountryUnlocked()) setValue('country', 'GB', { shouldValidate: true });
              clearErrors(['addressLine1', 'country']);
            }}
          />
        )}

        {council && <p className="mt-3 text-sm text-muted-foreground">Council from address: <span className="font-medium text-foreground">{council}</span>{!councilOptions.some((c) => c.label.toLowerCase().includes(council.toLowerCase())) && " (not in your council list, add it under Councils to link it)"}</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        <InputField setValue={setValue} label="Post Code" name="postCode" register={register} error={errors.postCode?.message?.toString()} />
        <InputField setValue={setValue} label="Address Line 1 *" name="addressLine1" register={register} error={errors.addressLine1?.message?.toString()} />
        <InputField setValue={setValue} label="Address Line 2" name="addressLine2" register={register} error={errors.addressLine2?.message?.toString()} />

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-muted-foreground font-medium text-sm">Town/Area</label>
            <div className="inline-flex rounded-md border border-border p-0.5">
              <button
                type="button"
                onClick={() => setIsAddingArea(false)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                  !isAddingArea ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                From list
              </button>
              <button
                type="button"
                onClick={() => setIsAddingArea(true)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                  isAddingArea ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Enter manually
              </button>
            </div>
          </div>

          {!isAddingArea ? (
            <SelectField
              label=""
              name="town"
              watch={watch}
              setValue={setValue}
              options={TOWN_AREA}
              register={register}
              error={errors.town?.message?.toString()}
              onChange={(value) => handleSelectChange('town', value)}
            />
          ) : (
            <InputField
              setValue={setValue}
              label=""
              name="town"
              register={register}
              error={errors.town?.message?.toString()}
            />
          )}
        </div>

        <SelectField
          label="Country *"
          setValue={setValue}
          watch={watch}
          name="country"
          options={countryOptions(isCountryUnlocked())}
          register={register}
          error={errors.country?.message?.toString()}
          disabled={!isCountryUnlocked()}
        />

        <InputField setValue={setValue} label="Council" name="councilName" register={register} error={errors.councilName?.message?.toString()} />
        </div>
      </div>

      <div className="p-4 w-full">
        <div className="text-lg font-medium flex justify-start underline p-5">Property Detail</div>

        <div className="px-3 space-y-3">
          {detailChips.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {detailChips.map((chip, i) => (
                <span key={i} className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs font-medium">
                  {chip}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No property detail added yet.</p>
          )}

          <Button type="button" variant="outline" onClick={() => setIsDetailOpen(true)}>
            {detailChips.length > 0 ? 'Edit Property Detail' : 'Add Property Detail'}
          </Button>
        </div>
      </div>

      <div className="p-4 w-full">
        <RoomsTable
          rooms={rooms}
          onChange={(updatedRooms) => setValue('rooms', updatedRooms, { shouldValidate: true })}
        />
      </div>

      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Property Detail</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 px-1">
            <SelectField
              label="Property Type"
              name="propertyTypeCategory"
              watch={watch}
              setValue={setValue}
              options={propertyTypeCategoryOptions}
              register={register}
              error={errors.propertyTypeCategory?.message?.toString()}
              onChange={(value) => handleSelectChange('propertyTypeCategory', value)}
            />
            <InputField
              setValue={setValue}
              label="No. of Bedrooms"
              name="bedrooms"
              type="number"
              register={register}
              error={errors.bedrooms?.message?.toString()}
            />
            <InputField
              setValue={setValue}
              label="No. of Bathrooms"
              name="bathrooms"
              type="number"
              register={register}
              error={errors.bathrooms?.message?.toString()}
            />
            <InputField
              setValue={setValue}
              label="No. of Receptions"
              name="receptions"
              type="number"
              register={register}
              error={errors.receptions?.message?.toString()}
            />
            {isFlat && (
              <div className="space-y-1.5">
                <label className="text-muted-foreground font-medium text-sm">Floor</label>
                {/* Pick a floor, or "Other…" to type your own. */}
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={FLOOR_LEVELS.includes(watch('floorLevel') || '') ? watch('floorLevel') : watch('floorLevel') || floorOther ? '__other' : ''}
                  onChange={(e) => {
                    if (e.target.value === '__other') { setFloorOther(true); setValue('floorLevel', '', { shouldDirty: true }); return; }
                    setFloorOther(false);
                    setValue('floorLevel', e.target.value, { shouldDirty: true });
                  }}
                >
                  <option value="">Select floor</option>
                  {FLOOR_LEVELS.map((f) => <option key={f} value={f}>{f}</option>)}
                  <option value="__other">Other (type it)…</option>
                </select>
                {(floorOther || (!!watch('floorLevel') && !FLOOR_LEVELS.includes(watch('floorLevel')))) && (
                  <input
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    placeholder="e.g. Fifth, Mezzanine"
                    value={watch('floorLevel') || ''}
                    onChange={(e) => setValue('floorLevel', e.target.value, { shouldDirty: true })}
                  />
                )}
              </div>
            )}
            {isMaisonetteOrStudio && (
              <InputField
                setValue={setValue}
                label="No. of Floors"
                name="floorNumber"
                type="number"
                register={register}
                error={errors.floorNumber?.message?.toString()}
              />
            )}
            <InputField
              setValue={setValue}
              label="No. of Steps"
              name="steps"
              type="number"
              register={register}
              error={errors.steps?.message?.toString()}
            />
          </div>

          {bedroomCount >= 2 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 px-1">
              <InputField
                setValue={setValue}
                label="Bedrooms on Ground Floor"
                name="bedroomsGround"
                type="number"
                register={register}
                error={errors.bedroomsGround?.message?.toString()}
              />
              <InputField
                setValue={setValue}
                label="Bedrooms on First Floor"
                name="bedroomsFirst"
                type="number"
                register={register}
                error={errors.bedroomsFirst?.message?.toString()}
              />
              {Number(watch('bedroomsGround') || 0) + Number(watch('bedroomsFirst') || 0) !== bedroomCount && (
                <p className="text-xs text-muted-foreground self-end pb-2">
                  Ground + first floor should add up to {bedroomCount} bedrooms.
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 px-1">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={!!watch('wheelchairAccess')}
                onCheckedChange={(v) => setValue('wheelchairAccess', !!v)}
              />
              Wheelchair Access
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={!!watch('hasGarden')}
                onCheckedChange={(v) => setValue('hasGarden', !!v)}
              />
              Garden
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={!!watch('hasParking')}
                onCheckedChange={(v) => setValue('hasParking', !!v)}
              />
              Parking
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={isCommunal}
                onCheckedChange={(v) => {
                  setValue('communal', !!v);
                  // No longer communal → the fire risk assessment no longer applies.
                  if (!v) setValue('fireRiskAssessmentFileId', '', { shouldDirty: true });
                }}
              />
              Communal
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={!!watch('lift')}
                onCheckedChange={(v) => setValue('lift', !!v)}
              />
              Lift
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={!!watch('gas')}
                onCheckedChange={(v) => setValue('gas', !!v)}
              />
              Gas
            </label>
          </div>

          {isCommunal && (
            <div className="px-1">
              <FileUploadField
                label="Fire Risk Assessment"
                name="fireRiskAssessmentFileId"
                accept="image/*,.pdf"
                multiple={false}
                register={register}
                setValue={setValue}
                watch={watch}
                error={errors.fireRiskAssessmentFileId?.message?.toString()}
                upload={{ category: 'property-document', entityType: 'property', entityId: property?.id, propertyId: property?.id }}
              />
            </div>
          )}

          <DialogFooter>
            <Button type="button" onClick={() => setIsDetailOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PropertyInfo;
