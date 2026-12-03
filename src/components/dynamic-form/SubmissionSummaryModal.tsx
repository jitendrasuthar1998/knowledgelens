'use client';

import type { CategoryConfig, FormValues } from '@/lib/dynamic-form/types';
import { getDisplayValue } from '@/lib/dynamic-form/validation';
import { CheckCircle2, RotateCcw, X } from 'lucide-react';

interface SubmissionSummaryModalProps {
  category: CategoryConfig;
  formValues: FormValues;
  onClose: () => void;
  onReset: () => void;
}

export function SubmissionSummaryModal({
  category,
  formValues,
  onClose,
  onReset,
}: SubmissionSummaryModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="submission-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-emerald-50/60 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="submission-modal-title"
                className="text-lg font-semibold text-slate-900"
              >
                {category.label} Submitted
              </h2>
              <p className="text-xs text-slate-600">
                All cross-step validations passed. Here is your submission summary.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close summary modal"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Grouped Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {category.steps.map((step, index) => (
            <div
              key={step.id}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Step {index + 1}: {step.title}
              </h3>
              <dl className="mt-3 divide-y divide-slate-200/70">
                {step.fields.map((field) => (
                  <div
                    key={field.id}
                    className="flex flex-col gap-1 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                  >
                    <dt className="text-xs font-medium text-slate-500">
                      {field.label}
                    </dt>
                    <dd className="text-sm font-medium text-slate-900 sm:text-right">
                      {getDisplayValue(field, formValues[field.name])}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            <RotateCcw className="h-4 w-4" />
            Start Over
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

