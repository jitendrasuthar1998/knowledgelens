import type { CategoryConfig, FieldConfig, StepConfig } from './types';

/**
 * Shared Field Registry: single source of truth for all field definitions.
 * Categories compose steps from these shared fields and override `required`
 * (or omit steps/fields) based on the selected category.
 */
type BaseFieldConfig = Omit<FieldConfig, 'id' | 'required'>;

const FIELD_REGISTRY = {
  fullName: {
    name: 'fullName',
    label: 'Full Name',
    type: 'text',
    placeholder: 'e.g., Aarav Sharma',
  },
  email: {
    name: 'email',
    label: 'Email Address',
    type: 'email',
    placeholder: 'aarav@example.com',
  },
  phone: {
    name: 'phone',
    label: 'Phone Number',
    type: 'text',
    placeholder: '+91 98765 43210',
  },
  role: {
    name: 'role',
    label: 'Primary Role',
    type: 'select',
    placeholder: 'Select your role',
    options: [
      { label: 'Frontend Engineer', value: 'frontend' },
      { label: 'Full-Stack Engineer', value: 'fullstack' },
      { label: 'Founder / Executive', value: 'founder' },
      { label: 'Engineering Manager', value: 'manager' },
    ],
  },
  companyName: {
    name: 'companyName',
    label: 'Company Name',
    type: 'text',
    placeholder: 'e.g., Acme Technologies Pvt. Ltd.',
  },
  website: {
    name: 'website',
    label: 'Company Website',
    type: 'text',
    placeholder: 'https://acme.example.com',
  },
  teamSize: {
    name: 'teamSize',
    label: 'Team Size',
    type: 'number',
    placeholder: 'e.g., 25',
  },
  country: {
    name: 'country',
    label: 'Country',
    type: 'select',
    placeholder: 'Select a country',
    options: [
      { label: 'India', value: 'IN' },
      { label: 'United States', value: 'US' },
      { label: 'United Kingdom', value: 'UK' },
      { label: 'Germany', value: 'DE' },
      { label: 'Singapore', value: 'SG' },
    ],
  },
  taxId: {
    name: 'taxId',
    label: 'Tax ID / GSTIN / EIN',
    type: 'text',
    placeholder: 'e.g., 29ABCDE1234F1Z5',
  },
  billingEmail: {
    name: 'billingEmail',
    label: 'Billing Email',
    type: 'email',
    placeholder: 'billing@acme.com',
  },
  notes: {
    name: 'notes',
    label: 'Compliance / Billing Notes',
    type: 'textarea',
    placeholder: 'Any additional tax or invoicing notes...',
  },
  bio: {
    name: 'bio',
    label: 'Profile Bio',
    type: 'textarea',
    placeholder: 'Tell us briefly about your background or organization...',
  },
  newsletter: {
    name: 'newsletter',
    label: 'Subscribe to product updates and onboarding tips.',
    type: 'checkbox',
  },
  acceptTerms: {
    name: 'acceptTerms',
    label: 'I confirm that all provided details are accurate and accept the terms.',
    type: 'checkbox',
  },
} as const satisfies Record<string, BaseFieldConfig>;

type FieldKey = keyof typeof FIELD_REGISTRY;

interface StepFieldRule {
  field: FieldKey;
  required: boolean;
}

function buildStep(
  categoryId: string,
  stepId: string,
  title: string,
  description: string,
  rules: StepFieldRule[]
): StepConfig {
  return {
    id: `${categoryId}-${stepId}`,
    title,
    description,
    fields: rules.map(({ field, required }) => ({
      ...FIELD_REGISTRY[field],
      id: `${categoryId}-${stepId}-${field}`,
      required,
    })),
  };
}

export const FORM_CATEGORIES: CategoryConfig[] = [
  {
    id: 'individual',
    label: 'Individual / Freelancer',
    description: 'Skips Organization & Work; requires Bio, keeps Phone & Tax ID optional.',
    steps: [
      buildStep(
        'individual',
        'basic',
        'Basic Profile',
        'Core identity and contact information.',
        [
          { field: 'fullName', required: true },
          { field: 'email', required: true },
          { field: 'phone', required: false },
          { field: 'role', required: true },
        ]
      ),
      buildStep(
        'individual',
        'compliance',
        'Compliance & Tax',
        'Optional tax and invoicing details for payouts.',
        [
          { field: 'taxId', required: false },
          { field: 'billingEmail', required: false },
          { field: 'notes', required: false },
        ]
      ),
      buildStep(
        'individual',
        'consent',
        'Bio & Consent',
        'Share a short bio and confirm your submission.',
        [
          { field: 'bio', required: true },
          { field: 'newsletter', required: false },
          { field: 'acceptTerms', required: true },
        ]
      ),
    ],
  },
  {
    id: 'startup',
    label: 'Startup / SMB',
    description: 'Includes Organization & Work; skips Compliance & Tax; Phone is required.',
    steps: [
      buildStep(
        'startup',
        'basic',
        'Basic Profile',
        'Primary founder or point-of-contact details.',
        [
          { field: 'fullName', required: true },
          { field: 'email', required: true },
          { field: 'phone', required: true },
          { field: 'role', required: false },
        ]
      ),
      buildStep(
        'startup',
        'organization',
        'Organization & Work',
        'Company size and operating region.',
        [
          { field: 'companyName', required: true },
          { field: 'website', required: false },
          { field: 'teamSize', required: true },
          { field: 'country', required: true },
        ]
      ),
      buildStep(
        'startup',
        'consent',
        'Bio & Consent',
        'Optional company bio and final confirmation.',
        [
          { field: 'bio', required: false },
          { field: 'newsletter', required: false },
          { field: 'acceptTerms', required: true },
        ]
      ),
    ],
  },
  {
    id: 'enterprise',
    label: 'Enterprise Partner',
    description: 'All 4 steps enabled with strict required rules on Website & Tax fields.',
    steps: [
      buildStep(
        'enterprise',
        'basic',
        'Basic Profile',
        'Authorized representative contact details.',
        [
          { field: 'fullName', required: true },
          { field: 'email', required: true },
          { field: 'phone', required: true },
          { field: 'role', required: true },
        ]
      ),
      buildStep(
        'enterprise',
        'organization',
        'Organization & Work',
        'Verified company website, headcount, and headquarters.',
        [
          { field: 'companyName', required: true },
          { field: 'website', required: true },
          { field: 'teamSize', required: true },
          { field: 'country', required: true },
        ]
      ),
      buildStep(
        'enterprise',
        'compliance',
        'Compliance & Tax',
        'Mandatory enterprise tax ID and billing contact.',
        [
          { field: 'taxId', required: true },
          { field: 'billingEmail', required: true },
          { field: 'notes', required: false },
        ]
      ),
      buildStep(
        'enterprise',
        'consent',
        'Bio & Consent',
        'Optional partnership overview and legal attestation.',
        [
          { field: 'bio', required: false },
          { field: 'newsletter', required: false },
          { field: 'acceptTerms', required: true },
        ]
      ),
    ],
  },
];
