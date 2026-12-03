'use client';

import { useMemo, useState } from 'react';
import { FORM_CATEGORIES } from '@/lib/dynamic-form/schema';
import type { FormErrors, FormValue, FormValues } from '@/lib/dynamic-form/types';
import { validateCategoryForm } from '@/lib/dynamic-form/validation';
import { AlertTriangle, FileText } from 'lucide-react';
import { CategorySelector } from './CategorySelector';
import { FormStepPanel } from './FormStepPanel';
import { StepTabs } from './StepTabs';
import { SubmissionSummaryModal } from './SubmissionSummaryModal';

export function DynamicFormApp() {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    FORM_CATEGORIES[0].id
  );
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [formValues, setFormValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);

  const activeCategory = useMemo(
    () =>
      FORM_CATEGORIES.find((cat) => cat.id === selectedCategoryId) ??
      FORM_CATEGORIES[0],
    [selectedCategoryId]
  );

  const activeStep =
    activeCategory.steps[activeStepIndex] ?? activeCategory.steps[0];

  // Derive per-step error counts from current errors so badges update live as fields are fixed
  const stepErrorCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const step of activeCategory.steps) {
      let count = 0;
      for (const field of step.fields) {
        if (errors[field.name]) {
          count += 1;
        }
      }
      counts[step.id] = count;
    }
    return counts;
  }, [activeCategory, errors]);

  const totalErrorCount = useMemo(
    () => Object.keys(errors).length,
    [errors]
  );

  const handleSelectCategory = (categoryId: string) => {
    if (categoryId === selectedCategoryId) return;
    setSelectedCategoryId(categoryId);
    setActiveStepIndex(0);
    setFormValues({});
    setErrors({});
    setIsSubmitted(false);
  };

  const handleFieldChange = (name: string, value: FormValue) => {
    setFormValues((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handlePrevious = () => {
    setActiveStepIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setActiveStepIndex((prev) =>
      Math.min(activeCategory.steps.length - 1, prev + 1)
    );
  };

  const handleSubmit = () => {
    const result = validateCategoryForm(activeCategory, formValues);

    if (!result.isValid) {
      setErrors(result.errors);
      if (result.firstErrorStepIndex !== null) {
        setActiveStepIndex(result.firstErrorStepIndex);
      }
      return;
    }

    setErrors({});
    setIsSubmitted(true);
  };

  const handleReset = () => {
    setFormValues({});
    setErrors({});
    setActiveStepIndex(0);
    setIsSubmitted(false);
  };

  return (
    <div className="min-h-screen bg-slate-50/70 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Page Header */}
        <header className="flex flex-col gap-2 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
              <FileText className="h-3.5 w-3.5" />
              Config-Driven Engine
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Multi-Step Dynamic Form
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Jump freely between steps. All fields across every step are validated on final submit.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 sm:self-auto"
          >
            Reset Form
          </button>
        </header>

        {/* Category Selector */}
        <CategorySelector
          categories={FORM_CATEGORIES}
          selectedCategoryId={activeCategory.id}
          onSelectCategory={handleSelectCategory}
        />

        {/* Global Validation Banner */}
        {totalErrorCount > 0 && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <p className="font-semibold">
                {totalErrorCount} validation{' '}
                {totalErrorCount === 1 ? 'error' : 'errors'} found across your form
              </p>
              <p className="text-xs text-red-700">
                Highlighted tabs contain missing or invalid fields. Please review and fix them before submitting.
              </p>
            </div>
          </div>
        )}

        {/* Non-Linear Step Tabs */}
        <StepTabs
          steps={activeCategory.steps}
          activeStepIndex={activeStepIndex}
          formValues={formValues}
          errors={errors}
          stepErrorCounts={stepErrorCounts}
          onSelectStep={setActiveStepIndex}
        />

        {/* Active Step Form Card */}
        <FormStepPanel
          step={activeStep}
          stepIndex={activeStepIndex}
          totalSteps={activeCategory.steps.length}
          formValues={formValues}
          errors={errors}
          onFieldChange={handleFieldChange}
          onPrevious={handlePrevious}
          onNext={handleNext}
          onSubmit={handleSubmit}
        />
      </div>

      {/* Submission Summary Modal */}
      {isSubmitted && (
        <SubmissionSummaryModal
          category={activeCategory}
          formValues={formValues}
          onClose={() => setIsSubmitted(false)}
          onReset={handleReset}
        />
      )}
    </div>
  );
}

