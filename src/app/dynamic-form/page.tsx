import type { Metadata } from 'next';
import { DynamicFormApp } from '@/components/dynamic-form/DynamicFormApp';

export const metadata: Metadata = {
  title: 'Multi-Step Dynamic Form | Config-Driven Demo',
  description:
    'Config-driven multi-step dynamic form with non-linear tab navigation and global cross-step validation.',
};

export default function DynamicFormPage() {
  return <DynamicFormApp />;
}

