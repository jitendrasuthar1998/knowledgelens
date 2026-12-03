'use client';

import type { FieldConfig, FormValue } from '@/lib/dynamic-form/types';

interface DynamicFieldProps {
  field: FieldConfig;
  value: FormValue | undefined;
  error?: string;
  onChange: (name: string, value: FormValue) => void;
}

export function DynamicField({
  field,
  value,
  error,
  onChange,
}: DynamicFieldProps) {
  const errorId = `${field.id}-error`;
  const hasError = Boolean(error);

  const baseInputClasses = `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
      : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
  }`;

  if (field.type === 'checkbox') {
    const checked = value === true;

    return (
      <div className="space-y-1.5">
        <label
          htmlFor={field.id}
          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
            hasError
              ? 'border-red-300 bg-red-50/40'
              : checked
                ? 'border-indigo-200 bg-indigo-50/40'
                : 'border-slate-200 bg-slate-50/40 hover:bg-slate-50'
          }`}
        >
          <input
            id={field.id}
            name={field.name}
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(field.name, e.target.checked)}
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : undefined}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span className="text-sm leading-snug text-slate-700">
            {field.label}
            {field.required && (
              <span className="ml-1 font-semibold text-red-500" aria-hidden="true">
                *
              </span>
            )}
          </span>
        </label>
        {hasError && (
          <p id={errorId} role="alert" className="text-xs font-medium text-red-600">
            {error}
          </p>
        )}
      </div>
    );
  }

  const stringValue = typeof value === 'string' ? value : '';

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={field.id}
        className="block text-sm font-medium text-slate-800"
      >
        {field.label}
        {field.required && (
          <span className="ml-1 font-semibold text-red-500" aria-hidden="true">
            *
          </span>
        )}
      </label>

      {field.type === 'textarea' ? (
        <textarea
          id={field.id}
          name={field.name}
          rows={3}
          value={stringValue}
          placeholder={field.placeholder}
          onChange={(e) => onChange(field.name, e.target.value)}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          className={baseInputClasses}
        />
      ) : field.type === 'select' ? (
        <select
          id={field.id}
          name={field.name}
          value={stringValue}
          onChange={(e) => onChange(field.name, e.target.value)}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          className={baseInputClasses}
        >
          <option value="">
            {field.placeholder ?? `Select ${field.label}`}
          </option>
          {(field.options ?? []).map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={field.id}
          name={field.name}
          type={field.type}
          value={stringValue}
          placeholder={field.placeholder}
          onChange={(e) => onChange(field.name, e.target.value)}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          className={baseInputClasses}
        />
      )}

      {hasError && (
        <p id={errorId} role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

