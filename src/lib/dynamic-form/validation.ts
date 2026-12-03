import type {
  CategoryConfig,
  FieldConfig,
  FormErrors,
  FormValue,
  FormValues,
  StepConfig,
  ValidationResult,
} from './types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates a single field against its schema configuration.
 * Returns an error message string if invalid, or null if valid.
 */
export function validateField(
  field: FieldConfig,
  value: FormValue | undefined
): string | null {
  if (field.type === 'checkbox') {
    if (field.required && value !== true) {
      return 'You must agree before submitting.';
    }
    return null;
  }

  const stringValue = typeof value === 'string' ? value.trim() : '';

  if (field.required && stringValue.length === 0) {
    return `${field.label} is required.`;
  }

  if (stringValue.length === 0) {
    return null;
  }

  if (field.type === 'email' && !EMAIL_REGEX.test(stringValue)) {
    return 'Please enter a valid email address.';
  }

  if (field.type === 'number' && !Number.isFinite(Number(stringValue))) {
    return 'Please enter a valid number.';
  }

  return null;
}

/**
 * Validates all steps and all fields for the active category.
 * Returns field errors, per-step error counts, and the first failing step index.
 */
export function validateCategoryForm(
  category: CategoryConfig,
  values: FormValues
): ValidationResult {
  const errors: FormErrors = {};
  const stepErrorCounts: Record<string, number> = {};
  let firstErrorStepIndex: number | null = null;

  category.steps.forEach((step, stepIndex) => {
    let stepErrors = 0;

    for (const field of step.fields) {
      const error = validateField(field, values[field.name]);
      if (error) {
        errors[field.name] = error;
        stepErrors += 1;
      }
    }

    stepErrorCounts[step.id] = stepErrors;

    if (stepErrors > 0 && firstErrorStepIndex === null) {
      firstErrorStepIndex = stepIndex;
    }
  });

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    stepErrorCounts,
    firstErrorStepIndex,
  };
}

/**
 * Returns true if all required fields in a step are satisfied and error-free.
 */
export function isStepCompleted(
  step: StepConfig,
  values: FormValues,
  errors: FormErrors
): boolean {
  const requiredFields = step.fields.filter((field) => field.required);
  if (requiredFields.length === 0) {
    return step.fields.some((field) => {
      const val = values[field.name];
      return typeof val === 'boolean' ? val : Boolean(val?.trim());
    });
  }

  return requiredFields.every(
    (field) => !errors[field.name] && validateField(field, values[field.name]) === null
  );
}

/**
 * Formats a field's raw value into a human-readable string for the summary modal.
 */
export function getDisplayValue(
  field: FieldConfig,
  value: FormValue | undefined
): string {
  if (field.type === 'checkbox') {
    return value === true ? 'Yes' : 'No';
  }

  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) {
    return '—';
  }

  if (field.type === 'select' && field.options) {
    const matched = field.options.find((opt) => opt.value === raw);
    return matched ? matched.label : raw;
  }

  return raw;
}

