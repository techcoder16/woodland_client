import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { get, patch } from "@/helper/api";

// Super Users only. When on, every staff sign-in needs a 6-digit code emailed to the user.
export default function TwoFactorSettingsCard() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    get<{ enabled: boolean }>("auth/two-factor-setting").then(({ data }) => setEnabled(data ? data.enabled : null));
  }, []);

  const change = async (value: boolean) => {
    setSaving(true);
    const { data, error } = await patch<{ enabled: boolean }>("auth/two-factor-setting", { enabled: value });
    setSaving(false);
    if (error || !data) {
      toast.error((error as any)?.message || "Could not save the two-factor setting");
      return;
    }
    setEnabled(data.enabled);
    toast.success(data.enabled ? "Two-factor sign-in is on for everyone." : "Two-factor sign-in is off.");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Two-factor sign-in</CardTitle>
        <CardDescription>
          When on, everyone signs in with their password and then a 6-digit code emailed to them. Make sure each user has a working email address first.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="two-factor-enabled">Require an emailed code at sign-in</Label>
          <Switch id="two-factor-enabled" checked={!!enabled} disabled={enabled === null || saving} onCheckedChange={change} />
        </div>
      </CardContent>
    </Card>
  );
}
