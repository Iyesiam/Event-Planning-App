"use client";

import { Children, forwardRef, isValidElement, useId, useState } from "react";
import type { InputHTMLAttributes, OptionHTMLAttributes, ReactElement, ReactNode, TextareaHTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconCircle } from "./IconCircle";
import { SearchSelect, type SelectOption } from "./SearchSelect";

const CONTROL =
  "w-full border border-line bg-surface text-sm text-ink placeholder:text-faint transition-colors " +
  "hover:border-faint focus:border-ink focus:outline-none focus:ring-4 focus:ring-ink/5 " +
  "disabled:bg-subtle disabled:text-muted disabled:hover:border-line";

type FieldProps = {
  label: string;
  /** Shown at the start of the control, in its own circle */
  icon: LucideIcon;
  error?: string;
  hint?: string;
  optional?: boolean;
};

function FieldShell({
  id,
  label,
  error,
  hint,
  optional,
  children,
}: Omit<FieldProps, "icon"> & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between text-sm font-medium text-ink-2">
        <span>{label}</span>
        {/* Visual only: the field's name stays just the label, and required fields carry `required` */}
        {optional && (
          <span aria-hidden className="text-xs font-normal text-faint">
            Optional
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: string) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

export const TextField = forwardRef<HTMLInputElement, FieldProps & InputHTMLAttributes<HTMLInputElement>>(
  function TextField({ label, icon, error, hint, optional, className, type = "text", ...rest }, ref) {
    const id = useId();
    const [visible, setVisible] = useState(false);
    const isPassword = type === "password";

    return (
      <FieldShell id={id} label={label} error={error} hint={hint} optional={optional}>
        <div className="relative">
          <IconCircle icon={icon} size="md" className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2" />
          <input
            ref={ref}
            id={id}
            type={isPassword && visible ? "text" : type}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy(id, error, hint)}
            className={cn(CONTROL, "h-11 rounded-full pr-4 pl-11", isPassword && "pr-11", error && "border-danger", className)}
            {...rest}
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              aria-label={visible ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-subtle text-ink-2 hover:bg-line"
            >
              {visible ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
            </button>
          )}
        </div>
      </FieldShell>
    );
  },
);

export const TextAreaField = forwardRef<
  HTMLTextAreaElement,
  FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>
>(function TextAreaField({ label, icon, error, hint, optional, className, rows = 3, ...rest }, ref) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} optional={optional}>
      <div className="relative">
        <IconCircle icon={icon} size="md" className="pointer-events-none absolute top-2 left-2" />
        <textarea
          ref={ref}
          id={id}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={cn(CONTROL, "block resize-none rounded-panel py-3 pr-4 pl-11", error && "border-danger", className)}
          {...rest}
        />
      </div>
    </FieldShell>
  );
});

type SelectProps = {
  value: string | number;
  /** Called like a native select's change, so `e.target.value` works */
  onChange?: (e: { target: { value: string } }) => void;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
  /** `<option>` elements, as for a native select */
  children: ReactNode;
};

// The <option> children, as the searchable list's choices
function optionsFrom(children: ReactNode): SelectOption[] {
  return Children.toArray(children)
    .filter((c): c is ReactElement<OptionHTMLAttributes<HTMLOptionElement>> => isValidElement(c) && c.type === "option")
    .map((o) => ({
      value: String(o.props.value ?? ""),
      label: Children.toArray(o.props.children).join(""),
      disabled: o.props.disabled,
    }));
}

/** A compact pill select for toolbars (searchable when long). `label` is for screen readers. */
export function Select({ label, icon, className, children, value, onChange, ...rest }: SelectProps & { label: string; icon: LucideIcon }) {
  return (
    <SearchSelect
      pill
      label={label}
      icon={icon}
      className={className}
      options={optionsFrom(children)}
      value={String(value)}
      onChange={(v) => onChange?.({ target: { value: v } })}
      {...rest}
    />
  );
}

/** A labelled select for forms, matching TextField (searchable when long). */
export function SelectField({ label, icon, error, hint, optional, className, children, value, onChange, ...rest }: FieldProps & SelectProps) {
  const id = useId();
  // on a required field, an empty "Choose a type" option is the prompt, not a choice
  const all = optionsFrom(children);
  const prompt = rest.required ? all.find((o) => o.value === "") : undefined;
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} optional={optional}>
      <SearchSelect
        id={id}
        label={label}
        icon={icon}
        invalid={!!error}
        describedBy={describedBy(id, error, hint)}
        className={className}
        options={prompt ? all.filter((o) => o !== prompt) : all}
        placeholder={prompt?.label}
        value={String(value)}
        onChange={(v) => onChange?.({ target: { value: v } })}
        {...rest}
      />
    </FieldShell>
  );
}
