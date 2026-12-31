"use client";

import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { isFieldVisible, type SectionValues } from "~/lib/common-app/form";
import type { FieldDef, GroupDef, SectionDef } from "~/lib/common-app/sections";
import { cn } from "~/lib/utils";

// Schema-driven form for a plain (`kind: "form"`) Common App section. Every field
// is rendered from the section schema, so the fields, their order, their limits,
// and their conditional visibility all come from one definition — the preview and
// validation read the same schema, so they can never disagree with the form.

// A stable DOM id for a field, so a completeness comment can scroll to + focus it.
export function fieldDomId(sectionSlug: string, fieldId: string): string {
  return `caf-${sectionSlug}-${fieldId}`;
}

export function SectionForm({
  section,
  values,
  onChange,
  invalidFields,
}: {
  section: SectionDef;
  values: SectionValues;
  onChange: (fieldId: string, value: string) => void;
  /** Field ids to mark invalid (e.g. after a "check required fields" pass). */
  invalidFields?: Set<string>;
}) {
  return (
    <div className="space-y-7">
      {section.groups.map((group) => (
        <FieldGroup
          key={group.id}
          section={section}
          group={group}
          values={values}
          onChange={onChange}
          invalidFields={invalidFields}
        />
      ))}
    </div>
  );
}

function FieldGroup({
  section,
  group,
  values,
  onChange,
  invalidFields,
}: {
  section: SectionDef;
  group: GroupDef;
  values: SectionValues;
  onChange: (fieldId: string, value: string) => void;
  invalidFields?: Set<string>;
}) {
  const visible = group.fields.filter((f) => isFieldVisible(f, values));
  if (visible.length === 0) return null;

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-foreground">
        {group.title}
      </legend>
      {group.description ? (
        <p className="-mt-1 text-xs text-muted-foreground">
          {group.description}
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
        {visible.map((field) => (
          <FieldControl
            key={field.id}
            section={section}
            field={field}
            value={values[field.id] ?? ""}
            onChange={(v) => onChange(field.id, v)}
            invalid={invalidFields?.has(field.id) ?? false}
          />
        ))}
      </div>
    </fieldset>
  );
}

function FieldControl({
  section,
  field,
  value,
  onChange,
  invalid,
}: {
  section: SectionDef;
  field: FieldDef;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
}) {
  const id = fieldDomId(section.slug, field.id);
  const describedBy = field.help ? `${id}-help` : undefined;

  return (
    <div className={cn("space-y-1.5", field.wide && "sm:col-span-2")}>
      <Label htmlFor={id} className="text-xs">
        {field.label}
        {field.required ? (
          <span className="text-brand-teal" aria-hidden>
            *
          </span>
        ) : null}
      </Label>

      {field.type === "textarea" ? (
        <Textarea
          id={id}
          value={value}
          maxLength={field.maxLength}
          placeholder={field.placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          rows={3}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : field.type === "select" ? (
        <SelectControl
          id={id}
          value={value}
          field={field}
          invalid={invalid}
          describedBy={describedBy}
          onChange={onChange}
        />
      ) : field.type === "radio" ? (
        <RadioGroup
          value={value}
          field={field}
          invalid={invalid}
          onChange={onChange}
        />
      ) : (
        <Input
          id={id}
          type={inputType(field.type)}
          value={value}
          maxLength={field.maxLength}
          placeholder={field.placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
        />
      )}

      {field.help ? (
        <p
          id={describedBy}
          className="text-[11px] leading-snug text-muted-foreground"
        >
          {field.help}
        </p>
      ) : null}
      {field.type === "textarea" && field.maxLength ? (
        <p className="text-right text-[11px] tabular-nums text-muted-foreground">
          {value.length}/{field.maxLength}
        </p>
      ) : null}
    </div>
  );
}

function inputType(t: FieldDef["type"]): string {
  switch (t) {
    case "email":
      return "email";
    case "tel":
      return "tel";
    case "date":
      return "date";
    case "number":
      return "number";
    default:
      return "text";
  }
}

function SelectControl({
  id,
  value,
  field,
  invalid,
  describedBy,
  onChange,
}: {
  id: string;
  value: string;
  field: FieldDef;
  invalid: boolean;
  describedBy?: string;
  onChange: (value: string) => void;
}) {
  return (
    <select
      id={id}
      value={value}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none transition-[color,box-shadow] dark:bg-input/30",
        "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
        invalid && "border-destructive ring-destructive/20",
        !value && "text-muted-foreground",
      )}
    >
      <option value="">Select…</option>
      {field.options?.map((o) => (
        <option key={o.value} value={o.value} className="text-foreground">
          {o.label}
        </option>
      ))}
    </select>
  );
}

function RadioGroup({
  value,
  field,
  invalid,
  onChange,
}: {
  value: string;
  field: FieldDef;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {field.options?.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active ? "" : o.value)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              active
                ? "border-brand-teal bg-brand-teal/10 text-brand-teal"
                : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
              invalid && !value && "border-destructive",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
