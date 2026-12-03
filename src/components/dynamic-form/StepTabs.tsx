'use client';

import type { FormErrors, FormValues, StepConfig } from '@/lib/dynamic-form/types';
import { isStepCompleted } from '@/lib/dynamic-form/validation';
import { AlertCircle, Check } from 'lucide-react';

interface StepTabsProps {
  steps: StepConfig[];
  activeStepIndex: number;
  formValues: FormValues;
  errors: FormErrors;
  stepErrorCounts: Record<string, number>;
  onSelectStep: (index: number) => void;
}

export function StepTabs({
  steps,
  activeStepIndex,
  formValues,
  errors,
  stepErrorCounts,
  onSelectStep,
}: StepTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Form steps"
      className="flex gap-2 overflow-x-auto pb-1"
    >
      {steps.map((step, index) => {
        const isActive = index === activeStepIndex;
        const errorCount = stepErrorCounts[step.id] ?? 0;
        const hasErrors = errorCount > 0;
        const isCompleted =
          !hasErrors && isStepCompleted(step, formValues, errors);

        let containerClasses =
          'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50';
        let badgeClasses = 'bg-slate-100 text-slate-600';

        if (hasErrors && isActive) {
          containerClasses =
            'border-red-500 bg-red-50/70 text-red-900 ring-2 ring-red-500/15';
          badgeClasses = 'bg-red-600 text-white';
        } else if (hasErrors) {
          containerClasses =
            'border-red-300 bg-red-50/40 text-red-800 hover:border-red-400 hover:bg-red-50/70';
          badgeClasses = 'bg-red-600 text-white';
        } else if (isActive) {
          containerClasses =
            'border-indigo-600 bg-indigo-50/70 text-indigo-950 ring-2 ring-indigo-600/15';
          badgeClasses = 'bg-indigo-600 text-white';
        } else if (isCompleted) {
          containerClasses =
            'border-emerald-200 bg-emerald-50/40 text-emerald-900 hover:border-emerald-300';
          badgeClasses = 'bg-emerald-600 text-white';
        }

        return (
          <button
            key={step.id}
            type="button"
            role="tab"
            id={`tab-${step.id}`}
            aria-selected={isActive}
            aria-controls={`panel-${step.id}`}
            onClick={() => onSelectStep(index)}
            className={`relative flex min-w-[155px] flex-1 items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${containerClasses}`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${badgeClasses}`}
              >
                {hasErrors ? (
                  <AlertCircle className="h-3.5 w-3.5" />
                ) : isCompleted ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  index + 1
                )}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">{step.title}</p>
                <p className="truncate text-[11px] opacity-75">
                  {hasErrors
                    ? `${errorCount} ${errorCount === 1 ? 'issue' : 'issues'}`
                    : isCompleted
                      ? 'Completed'
                      : `Step ${index + 1}`}
                </p>
              </div>
            </div>

            {hasErrors && (
              <span
                aria-label={`${errorCount} validation errors`}
                className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white"
              >
                {errorCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

