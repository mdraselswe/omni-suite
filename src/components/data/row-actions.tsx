"use client";

import { Archive, Eye, MoreHorizontal, Pencil, RotateCcw, Trash2, type LucideIcon } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { announce, ConfirmDialog } from "@/components/form/action-button";
import type { FormState } from "@/components/form/action-form";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const ICONS = {
  view: Eye,
  edit: Pencil,
  delete: Trash2,
  archive: Archive,
  restore: RotateCcw,
} satisfies Record<string, LucideIcon>;

type Icon = keyof typeof ICONS;

export type RowAction =
  | { kind: "link"; label: string; href: Route; icon?: Icon }
  | {
      kind: "action";
      label: string;
      action: (state: FormState, formData: FormData) => Promise<FormState>;
      values?: Record<string, string>;
      icon?: Icon;
      /** Red, and the confirm button too. */
      destructive?: boolean;
      /** The dialog's question; without it the action runs at once. */
      confirm?: string;
      confirmBody?: string;
    };

type Action = Extract<RowAction, { kind: "action" }>;

/**
 * A hidden form per action. The toast is raised from the action itself, not an effect:
 * after a delete the row (and this form) is gone before an effect could run.
 */
function Runner({ item, ref }: { item: Action; ref: (form: HTMLFormElement | null) => void }) {
  const [, formAction] = useActionState(async (previous: FormState, formData: FormData) => {
    const state = await item.action(previous, formData);
    announce(state);
    return state;
  }, null);
  return (
    <form ref={ref} action={formAction} hidden>
      {Object.entries(item.values ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
    </form>
  );
}

/**
 * The "⋯" menu at the end of a table row: open, edit, delete… Deleting asks first.
 * Falsy items are left out, so callers can write `canWrite && {…}`.
 */
export function RowActions({
  label,
  items: given,
}: {
  label: string;
  items: readonly (RowAction | false | null | undefined)[];
}) {
  const items = given.filter((item): item is RowAction => Boolean(item));
  const router = useRouter();
  const forms = useRef<(HTMLFormElement | null)[]>([]);
  const [asking, setAsking] = useState<number | null>(null);
  if (items.length === 0) return null;
  const confirming = asking === null ? undefined : items[asking];

  function run(index: number) {
    const item = items[index];
    if (item?.kind !== "action") return;
    if (item.confirm) setAsking(index);
    else forms.current[index]?.requestSubmit();
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={label} />}>
          <MoreHorizontal aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {items.map((item, i) => {
            const Glyph = item.icon ? ICONS[item.icon] : null;
            return (
              <DropdownMenuItem
                key={item.label}
                variant={item.kind === "action" && item.destructive ? "destructive" : "default"}
                onClick={() => (item.kind === "link" ? router.push(item.href) : run(i))}
              >
                {Glyph ? <Glyph aria-hidden="true" /> : null}
                {item.label}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      {items.map((item, i) =>
        item.kind === "action" ? (
          <Runner
            key={item.label}
            item={item}
            ref={(form) => {
              forms.current[i] = form;
            }}
          />
        ) : null,
      )}
      {confirming?.kind === "action" && confirming.confirm ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setAsking(null);
          }}
          title={confirming.confirm}
          body={confirming.confirmBody}
          confirmLabel={confirming.label}
          destructive={confirming.destructive}
          onConfirm={() => {
            const index = asking;
            if (index !== null) forms.current[index]?.requestSubmit();
          }}
        />
      ) : null}
    </>
  );
}
