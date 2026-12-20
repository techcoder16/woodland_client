import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { get, patch } from "@/helper/api";

// Super Users only. When on, staff can keep editing a maintenance job after it is completed.
export default function CompletedJobsSettingCard() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    get<{ enabled: boolean }>("property-management/completed-jobs-setting").then(({ data }) => setEnabled(data ? data.enabled : null));
  }, []);

  const change = async (value: boolean) => {
    setSaving(true);
    const { data, error } = await patch<{ enabled: boolean }>("property-management/completed-jobs-setting", { enabled: value });
    setSaving(false);
    if (error || !data) {
      toast.error((error as any)?.message || "Could not save the setting");
      return;
    }
    setEnabled(data.enabled);
    toast.success(data.enabled ? "Completed jobs can be edited." : "Completed jobs are now locked.");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Completed jobs</CardTitle>
        <CardDescription>
          When on, staff can still edit a maintenance job after it is completed. Turn it off to lock completed jobs. Cancelled jobs are always locked.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="completed-jobs-editable">Allow editing completed jobs</Label>
          <Switch id="completed-jobs-editable" checked={!!enabled} disabled={enabled === null || saving} onCheckedChange={change} />
        </div>
      </CardContent>
    </Card>
  );
}
