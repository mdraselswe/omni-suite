"use client";

import { useActionState, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { t } from "@/i18n";
import type { FormState } from "./action-form";

type ButtonProps = React.ComponentProps<typeof Button>;

/** Toasts an action's result. Called from the action, so it shows even if the row it was on is gone. */
export function announce(state: FormState) {
  if (!state?.message) return;
  if (state.ok) toast.success(state.message);
  else toast.error(state.message);
}

function Submit({
  children,
  variant,
  size,
  onAsk,
}: {
  children: ReactNode;
  variant: ButtonProps["variant"];
  size: ButtonProps["size"];
  /** Set when the action needs confirming: the click opens the dialog instead of submitting. */
  onAsk?: () => void;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type={onAsk ? "button" : "submit"}
      variant={variant}
      size={size}
      disabled={pending}
      aria-busy={pending}
      onClick={onAsk}
    >
      {children}
    </Button>
  );
}

/**
 * Asks before something that can't easily be undone. The confirm button repeats the action's
 * own label ("Delete", "Void"…), so the question can stay short.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  destructive,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body?: string;
  confirmLabel: ReactNode;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} role="alertdialog">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {body ? <DialogDescription>{body}</DialogDescription> : null}
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>{t("form.cancel")}</DialogClose>
          <Button
            type="button"
            variant={destructive ? "destructive" : "default"}
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * One-click Server Action (approve, reverse, delete…) with hidden values. With `confirm`,
 * a dialog asks first; `variant="destructive"` makes its confirm button red too.
 */
export function ActionButton({
  action,
  children,
  values = {},
  variant = "outline",
  size = "sm",
  confirm,
  confirmBody,
  destructive = variant === "destructive",
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  children: ReactNode;
  values?: Record<string, string>;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  /** The question the dialog asks, e.g. "Delete this file?". */
  confirm?: string;
  /** More detail under the question, e.g. "This can't be undone." */
  confirmBody?: string;
  /** Red confirm button (deleting, voiding…) without a red button on the page. */
  destructive?: boolean;
}) {
  const [, formAction] = useActionState(async (previous: FormState, formData: FormData) => {
    const state = await action(previous, formData);
    announce(state);
    return state;
  }, null);
  const [asking, setAsking] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action={formAction} className="inline-flex">
      {Object.entries(values).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Submit variant={variant} size={size} onAsk={confirm ? () => setAsking(true) : undefined}>
        {children}
      </Submit>
      {confirm ? (
        <ConfirmDialog
          open={asking}
          onOpenChange={setAsking}
          title={confirm}
          body={confirmBody}
          confirmLabel={children}
          destructive={destructive}
          onConfirm={() => form.current?.requestSubmit()}
        />
      ) : null}
    </form>
  );
}
