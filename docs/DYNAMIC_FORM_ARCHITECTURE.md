# Config-Driven Multi-Step Dynamic Form — Architecture & Design Doc

## 1. Overview

This document outlines the architecture, file organization, data flow, and implementation plan for a **Config-Driven Multi-Step Dynamic Form Web Application**.

It is designed to live as a **self-contained route (`/dynamic-form`)** inside the existing `knowledgelens` Next.js (App Router) + React 19 + TypeScript + Tailwind CSS v4 codebase, with all its components, schema, types, and validation logic cleanly isolated in dedicated directories.

---

## 2. Core Requirements & Behavior

### 2.1 Category Selection & Dynamic Steps
- A **Category Selector** at the top lets the user switch between 3 onboarding categories that share a **common `FIELD_REGISTRY`** but compose different steps and `required` rules:
  1. **Individual / Freelancer** (3 steps: *Basic Profile* → *Compliance & Tax* → *Bio & Consent*; skips *Organization & Work*, requires `bio`, keeps `phone` & `taxId` optional)
  2. **Startup / SMB** (3 steps: *Basic Profile* → *Organization & Work* → *Bio & Consent*; skips *Compliance & Tax*, requires `phone`, keeps `role`, `website`, `bio` optional)
  3. **Enterprise Partner** (4 steps: *Basic Profile* → *Organization & Work* → *Compliance & Tax* → *Bio & Consent*; enforces `required: true` on `phone`, `role`, `website`, `taxId`, `billingEmail`)
- Changing the category:
  - Dynamically loads that category's steps and field rules from the centralized schema.
  - Resets `formValues`, `errors`, `submittedSummary`, and resets `activeStepIndex` to `0` (first step).

### 2.2 Non-Linear Interactive Step Tabs
- Steps for the active category are rendered as **horizontal clickable tabs** above the form card.
- Users can jump freely between any tab in any order (e.g., Step 1 → Step 3 → Step 2) without being blocked by intermediate validation.
- A **single unified `formValues` state** is maintained across all tabs for the active category, so switching tabs preserves all entered values.

### 2.3 Config-Driven Dynamic Fields
Each step in the centralized schema defines an array of field configs with:
```ts
type FieldType = 'text' | 'email' | 'number' | 'select' | 'textarea' | 'checkbox';

interface FieldOption {
  label: string;
  value: string;
}

interface FieldConfig {
  id: string;
  name: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  required: boolean;
  options?: FieldOption[]; // Used when type === 'select'
}
```
- Different steps across categories mix field types and `required: true` vs `required: false` rules.

### 2.4 Global Cross-Step Validation on Submit
- Intermediate steps display a **Next** button (plus an optional **Previous** button for convenience).
- The final step displays a **Submit** button.
- Clicking **Submit** runs validation across **ALL steps and ALL fields** of the selected category—even steps the user skipped.
- **Validation rules:**
  - `required: true`:
    - `text`, `email`, `textarea`, `select`: must be non-empty after `.trim()`.
    - `number`: must not be empty and must be a valid finite number.
    - `checkbox`: must be `true` (checked).
  - Type-specific format checks (when non-empty):
    - `email`: valid email pattern check.
    - `number`: valid numeric value check.
- **If validation fails:**
  - Submission is blocked.
  - Every tab header containing 1+ invalid/missing fields displays a **red error dot/badge with the error count**.
  - The UI **automatically switches `activeStepIndex` to the first step** that has an error.
  - Clear inline error messages render directly beneath invalid/empty fields.
- **If validation passes:**
  - A **Submission Summary Modal** (or confirmation card) opens, displaying all entered data grouped cleanly by **Step Name** (showing human-readable labels, `Yes`/`No` for checkboxes, and `—` for skipped optional fields).

### 2.5 UI/UX & Accessibility Polish
- Mandatory fields show a clear red asterisk (`*`).
- Tab headers visually distinguish 4 states:
  1. **Active** (highlighted border/background)
  2. **Error** (red accent + error count badge)
  3. **Completed** (all required fields on that step filled, no errors — subtle checkmark)
  4. **Default / Pending**
- Proper `<label htmlFor={field.id}>`, `aria-invalid`, `aria-describedby` for inline errors, and `role="tablist"` / `role="tab"` for step navigation.
- Responsive layout across mobile and desktop.

---

## 3. Folder & Component Organization

All files for this mini-app are isolated from the rest of `knowledgelens` so they are easy to navigate, demo, and explain:

```text
src/
├── app/
│   └── dynamic-form/
│       └── page.tsx                    # Dedicated Next.js App Router page (/dynamic-form)
├── components/
│   └── dynamic-form/
│       ├── DynamicFormApp.tsx          # Root client orchestrator (state, handlers, layout)
│       ├── CategorySelector.tsx        # Top category cards/dropdown selector
│       ├── StepTabs.tsx                # Horizontal non-linear tabs with status/error badges
│       ├── FormStepPanel.tsx           # Active step card, fields list, Next/Prev/Submit actions
│       ├── DynamicField.tsx            # Polymorphic field renderer for all 6 input types
│       └── SubmissionSummaryModal.tsx  # Grouped summary modal on successful submission
└── lib/
    └── dynamic-form/
        ├── types.ts                    # TypeScript interfaces for schema, state, and validation
        ├── schema.ts                   # Centralized JSON-like config for all 3 categories
        └── validation.ts               # Pure cross-step validation + step completion helpers
```

---

## 4. State & Data Flow

```mermaid
flowchart TD
    A[User selects Category] --> B[Reset formValues, errors, activeStepIndex = 0]
    B --> C[Render StepTabs & FormStepPanel from Schema]
    C --> D{User Action}
    D -->|Click any Tab| E[Update activeStepIndex; preserve formValues]
    D -->|Edit Field| F[Update formValues by field.name; clear field error]
    D -->|Click Next| G[Increment activeStepIndex]
    D -->|Click Submit| H[Run validateAllSteps across ALL steps]
    H -->|Has Errors| I[Set errors map + per-tab error counts]
    I --> J[Auto-switch activeStepIndex to first step with error]
    H -->|All Valid| K[Open SubmissionSummaryModal grouped by Step]
```

### Key State in `DynamicFormApp.tsx`
- `selectedCategoryId: string` — Active category key (`'individual' | 'business' | 'event'`).
- `activeStepIndex: number` — Currently visible tab index (`0`-based).
- `formValues: Record<string, string | boolean>` — Single unified store keyed by `field.name`.
- `errors: Record<string, string>` — Field-level validation messages keyed by `field.name`.
- `hasAttemptedSubmit: boolean` — Controls when tab-level error badges are emphasized (cleared on category switch).
- `isSubmitted: boolean` — Controls visibility of `SubmissionSummaryModal`.

---

## 5. Step-by-Step Implementation Plan

### Step 1: Define Types & Centralized Schema (`src/lib/dynamic-form/`)
1. Create `src/lib/dynamic-form/types.ts`:
   - Define `FieldType`, `FieldOption`, `FieldConfig`, `StepConfig`, `CategoryConfig`, `FormValues`, `FormErrors`, and `ValidationResult`.
2. Create `src/lib/dynamic-form/schema.ts`:
   - Define the centralized `FORM_CATEGORIES` array with 3 distinct categories:
     - **Individual Profile** (3 steps: *Personal Info*, *Contact & Address*, *Preferences & Bio*)
     - **Business Registration** (4 steps: *Company Details*, *Legal & Tax*, *Authorized Signatory*, *Compliance*)
     - **Event Onboarding** (3 steps: *Attendee Info*, *Session & Track*, *Logistics & Consent*)
   - Ensure each category mixes field types (`text`, `email`, `number`, `select`, `textarea`, `checkbox`) and both `required: true` and `required: false` fields.

### Step 2: Build Pure Validation Engine (`src/lib/dynamic-form/validation.ts`)
1. Implement `validateField(field, value)` for:
   - Required checks (`trim()` for strings, finite number check for `number`, `true` check for `checkbox`).
   - Format checks (email regex for non-empty `email`, numeric check for non-empty `number`).
2. Implement `validateCategoryForm(category, formValues)`:
   - Iterate through every step and every field in `category.steps`.
   - Return `{ isValid, errors, stepErrorCounts, firstErrorStepIndex }`.
3. Implement `isStepCompleted(step, formValues, errors)` helper to show completion checkmarks on tab headers when all required fields on a step are filled and error-free.

### Step 3: Build Reusable UI Components (`src/components/dynamic-form/`)
1. `CategorySelector.tsx`:
   - Render selectable category cards/tabs at the top showing category title, description, and step count.
2. `StepTabs.tsx`:
   - Render horizontal clickable tabs (`role="tablist"` / `role="tab"`).
   - Support non-linear clicking to any step.
   - Display 4 distinct visual states: **Active**, **Error** (red dot + error count badge), **Completed** (green check), and **Default**.
3. `DynamicField.tsx`:
   - Render `text`, `email`, `number`, `select`, `textarea`, and `checkbox` inputs from `FieldConfig`.
   - Display mandatory `*` indicator, accessible `<label htmlFor>`, `aria-invalid`, `aria-describedby`, and inline error text.
4. `FormStepPanel.tsx`:
   - Render the active step's title, description, list of `DynamicField`s, and bottom navigation buttons (**Previous**, **Next** on intermediate steps, **Submit** on the final step).
5. `SubmissionSummaryModal.tsx`:
   - Render a clean modal/card grouping submitted values by **Step Name**, formatting booleans (`Yes`/`No`) and empty optional fields (`—`), with a **Close / Reset** action.

### Step 4: Wire Orchestrator & Next.js Page Route
1. Create `src/components/dynamic-form/DynamicFormApp.tsx` (`'use client'`):
   - Manage `selectedCategoryId`, `activeStepIndex`, `formValues`, `errors`, `hasAttemptedSubmit`, and `isSubmitted`.
   - Reset all form state and return to step `0` when switching categories.
   - Clear individual field errors on change.
   - On **Submit**, run `validateCategoryForm`; if invalid, set `errors` and jump `activeStepIndex` to `firstErrorStepIndex`; if valid, open `SubmissionSummaryModal`.
2. Create `src/app/dynamic-form/page.tsx`:
   - Render `DynamicFormApp` with clean page metadata and layout wrapper.

### Step 5: Verify & Polish
1. Run `npm run lint` and `npm run build` (or TypeScript check `npx tsc --noEmit`) to ensure zero type/lint errors.
2. Test in browser (`/dynamic-form`):
   - Category switching resets state and active tab.
   - Non-linear tab jumping preserves entered data.
   - Submitting on the last tab with skipped required fields flags all failing tabs, jumps to the first failing tab, and shows inline errors.
   - Fixing all errors and submitting displays the step-grouped Summary Modal.

---

## 6. Interview Story & Key Talking Points

When presenting this in an interview, you can structure the story around **problem → architecture → trade-offs**:

1. **Why Config-Driven + Shared Field Registry?**
   - Hardcoding multi-step forms creates duplicate JSX, scattered validation, and rigid flows.
   - Using a **`FIELD_REGISTRY`** with category-level `StepFieldRule` overrides (`{ field, required }`) gives a **single source of truth**: the same `phone`, `website`, `taxId`, or `bio` field is defined once, while each category decides which steps to include/omit and which fields are mandatory vs. optional.
2. **Non-Linear Navigation + Unified State:**
   - Storing all field values in a single flat `Record<string, string | boolean>` keyed by `field.name` decouples data persistence from which tab is mounted. Users can jump freely between Step 1 and Step 4 without losing state.
3. **Global Cross-Step Validation:**
   - Because users can skip intermediate tabs, per-step "Next" validation alone isn't enough.
   - On "Submit", a pure `validateCategoryForm(category, formValues)` function iterates through every step and field, returning:
     - `errors` (`Record<string, string>`)
     - `stepErrorCounts` (`Record<string, number>`)
     - `firstErrorStepIndex` (`number | null`)
   - This lets the UI simultaneously badge *all* failing tabs and auto-navigate the user straight to the first broken step.
4. **Extensibility & Separation of Concerns:**
   - Pure schema (`schema.ts`) and pure validation (`validation.ts`) are framework-agnostic and unit-testable, while `DynamicField.tsx` isolates input rendering and accessibility attributes.

