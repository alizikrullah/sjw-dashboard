import { type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import clsx from 'clsx';

const FIELD_CLASS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500';

function Label({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="mb-1.5 block text-xs font-medium text-slate-600">
      {children} {required && <span className="text-rose-500">*</span>}
    </label>
  );
}

interface FieldMeta {
  label: string;
  required?: boolean;
  error?: string;
  wrapClassName?: string;
}

function FieldWrap({ label, required, error, wrapClassName, children }: FieldMeta & { children: ReactNode }) {
  return (
    <div className={wrapClassName}>
      <Label required={required}>{label}</Label>
      {children}
      {error && <p className="mt-1 text-xs text-rose-500">{error}</p>}
    </div>
  );
}

export function TextField({
  label,
  required,
  error,
  wrapClassName,
  className,
  ...inputRest
}: FieldMeta & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <FieldWrap label={label} required={required} error={error} wrapClassName={wrapClassName}>
      <input className={clsx(FIELD_CLASS, error && 'border-rose-400', className)} {...inputRest} />
    </FieldWrap>
  );
}

export function SelectField({
  label,
  required,
  error,
  wrapClassName,
  className,
  children,
  ...selectRest
}: FieldMeta & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <FieldWrap label={label} required={required} error={error} wrapClassName={wrapClassName}>
      <select className={clsx(FIELD_CLASS, error && 'border-rose-400', className)} {...selectRest}>
        {children}
      </select>
    </FieldWrap>
  );
}

export function TextareaField({
  label,
  required,
  error,
  wrapClassName,
  className,
  ...areaRest
}: FieldMeta & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <FieldWrap label={label} required={required} error={error} wrapClassName={wrapClassName}>
      <textarea className={clsx(FIELD_CLASS, 'min-h-[80px]', error && 'border-rose-400', className)} {...areaRest} />
    </FieldWrap>
  );
}
