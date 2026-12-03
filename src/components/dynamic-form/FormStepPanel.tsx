'use client';

import type {
  FormErrors,
  FormValue,
  FormValues,
  StepConfig,
} from '@/lib/dynamic-form/types';
import { ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react';
import { DynamicField } from './DynamicField';

interface FormStepPanelProps {
  step: StepConfig;
  stepIndex: number;
  totalSteps: number;
  formValues: FormValues;
  errors: FormErrors;
  onFieldChange: (name: string, value: FormValue) => void;
  onPrevious: () => void;
  onNext: () => void;
  onSubmit: () => void;
}

export function FormStepPanel({
  step,
  stepIndex,
  totalSteps,
  formValues,
  errors,
  onFieldChange,
  onPrevious,
  onNext,
  onSubmit,
}: FormStepPanelProps) {
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === totalSteps - 1;

  return (
    <div
      role="tabpanel"
      id={`panel-${step.id}`}
      aria-labelledby={`tab-${step.id}`}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
    >
      <div className="border-b border-slate-100 pb-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Step {stepIndex + 1} of {totalSteps}
            </span>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">
              {step.title}
            </h2>
          </div>
          <span className="hidden rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500 sm:inline-block">
            <span className="text-red-500">*</span> Required field
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-500">{step.description}</p>
      </div>

      <div className="mt-6 space-y-5">
        {step.fields.map((field) => (
          <DynamicField
            key={field.id}
            field={field}
            value={formValues[field.name]}
            error={errors[field.name]}
            onChange={onFieldChange}
          />
        ))}
      </div>

      <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
        <button
          type="button"
          onClick={onPrevious}
          disabled={isFirstStep}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </button>

        {isLastStep ? (
          <button
            type="button"
            onClick={onSubmit}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          >
            <CheckCircle2 className="h-4 w-4" />
            Submit
          </button>
        ) : (
          <button
            type="button"
            onClick={onNext}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

