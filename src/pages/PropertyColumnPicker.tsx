import { useCallback, useState } from "react";
import { Columns3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PROPERTY_COLUMNS } from "./propertyColumns";

const STORAGE_KEY = "woodland.propertyColumns.v1";
const DEFAULTS = PROPERTY_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.key);

const load = (): string[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (Array.isArray(saved)) {
      const known = new Set(PROPERTY_COLUMNS.map((c) => c.key));
      const keys = saved.filter((k) => known.has(k));
      if (keys.length) return keys;
    }
  } catch {
    // fall through to defaults
  }
  return DEFAULTS;
};

// Which property columns are shown; remembered in this browser.
export function usePropertyColumns() {
  const [visible, setVisible] = useState<string[]>(load);
  const save = useCallback((keys: string[]) => {
    setVisible(keys);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  }, []);
  const toggle = (key: string) => {
    const next = visible.includes(key) ? visible.filter((k) => k !== key) : [...visible, key];
    if (next.length) save(next); // always keep at least one column
  };
  const columns = PROPERTY_COLUMNS.filter((c) => visible.includes(c.key));
  return { columns, visible, toggle, reset: () => save(DEFAULTS) };
}

export function PropertyColumnPicker({ visible, toggle, reset }: { visible: string[]; toggle: (k: string) => void; reset: () => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <Columns3 className="mr-2 h-4 w-4" />
          Columns
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-medium">Show columns</span>
          <Button variant="link" size="sm" className="h-auto p-0" onClick={reset}>
            Reset
          </Button>
        </div>
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {PROPERTY_COLUMNS.map((c) => (
            <label key={c.key} className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox checked={visible.includes(c.key)} onCheckedChange={() => toggle(c.key)} />
              {c.label}
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
