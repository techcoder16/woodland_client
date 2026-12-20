import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type ConfirmOptions = {
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
};

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

let open: ((opts: ConfirmOptions) => Promise<boolean>) | null = null;

/**
 * Asks "are you sure?" in an in-page popup (not the browser's window alert).
 * Resolves true when the user confirms, false on Cancel / Esc / click-away.
 *   if (!(await confirmDialog("Delete this note?"))) return;
 */
export function confirmDialog(input: string | ConfirmOptions): Promise<boolean> {
  const opts: ConfirmOptions = typeof input === "string" ? { description: input } : input;
  return open ? open(opts) : Promise.resolve(false);
}

// Mounted once (App.tsx). Several confirmations can queue; they show one at a time.
export function ConfirmHost() {
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    open = (opts) => new Promise<boolean>((resolve) => setPending({ ...opts, resolve }));
    return () => {
      open = null;
    };
  }, []);

  const close = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  const destructive = pending?.destructive ?? /delet|remov|cancel|archiv/i.test(`${pending?.title ?? ""} ${pending?.description ?? ""}`);

  return (
    <AlertDialog open={!!pending} onOpenChange={(next) => { if (!next) close(false); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{pending?.title ?? "Are you sure?"}</AlertDialogTitle>
          {pending?.description && <AlertDialogDescription>{pending.description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{pending?.cancelLabel ?? "Cancel"}</AlertDialogCancel>
          <AlertDialogAction
            className={destructive ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}
            onClick={() => close(true)}
          >
            {pending?.confirmLabel ?? (destructive ? "Yes, continue" : "Confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
