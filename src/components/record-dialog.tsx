"use client";

import { useState } from "react";
import { Button, Field, Input, Textarea } from "./ui/basics";
import { Dialog } from "./ui/dialog";

type Values = { name: string; detail: string; is_active: boolean };

/** Add or edit a client or a team member: a name, one detail, and active or not. */
export function RecordDialog(props: {
  trigger: (open: () => void) => React.ReactNode;
  title: string;
  detailLabel: string;
  longDetail?: boolean;
  initial?: Values;
  inactiveHint: string;
  onSave: (values: Values) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {props.trigger(() => setOpen(true))}
      <Dialog open={open} onOpenChange={setOpen} title={props.title} className="max-w-md">
        <Form {...props} onDone={() => setOpen(false)} />
      </Dialog>
    </>
  );
}

function Form(props: Omit<React.ComponentProps<typeof RecordDialog>, "trigger" | "title"> & { onDone: () => void }) {
  const [values, setValues] = useState<Values>(props.initial ?? { name: "", detail: "", is_active: true });
  const [saving, setSaving] = useState(false);
  const Detail = props.longDetail ? Textarea : Input;
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault();
      if (!values.name.trim() || saving) return;
      setSaving(true);
      const ok = await props.onSave({ ...values, name: values.name.trim() });
      setSaving(false);
      if (ok) props.onDone();
    }}>
      <Field label="Name">
        <Input autoFocus required maxLength={120} value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} />
      </Field>
      <Field label={props.detailLabel}>
        <Detail value={values.detail} onChange={(e: { target: { value: string } }) => setValues({ ...values, detail: e.target.value })} />
      </Field>
      {props.initial && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-brand" checked={values.is_active}
            onChange={(e) => setValues({ ...values, is_active: e.target.checked })} />
          <span><span className="font-medium">Active</span><br /><span className="text-muted">{props.inactiveHint}</span></span>
        </label>
      )}
      <div className="flex justify-end gap-2">
        <Button onClick={props.onDone}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={!values.name.trim() || saving}>Save</Button>
      </div>
    </form>
  );
}
