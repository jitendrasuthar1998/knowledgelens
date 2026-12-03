export type FieldType =
  | 'text'
  | 'email'
  | 'number'
  | 'select'
  | 'textarea'
  | 'checkbox';

export interface FieldOption {
  label: string;
  value: string;
}

export interface FieldConfig {
  id: string;
  name: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  required: boolean;
  options?: FieldOption[];
  helperText?: string;
}

export interface StepConfig {
  id: string;
  title: string;
  description: string;
  fields: FieldConfig[];
}

export interface CategoryConfig {
  id: string;
  label: string;
  description: string;
  steps: StepConfig[];
}

export type FormValue = string | boolean;
export type FormValues = Record<string, FormValue>;
export type FormErrors = Record<string, string>;

export interface ValidationResult {
  isValid: boolean;
  errors: FormErrors;
  stepErrorCounts: Record<string, number>;
  firstErrorStepIndex: number | null;
}

