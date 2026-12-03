'use client';

import type { CategoryConfig } from '@/lib/dynamic-form/types';
import { Layers } from 'lucide-react';

interface CategorySelectorProps {
  categories: CategoryConfig[];
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
}

export function CategorySelector({
  categories,
  selectedCategoryId,
  onSelectCategory,
}: CategorySelectorProps) {
  return (
    <section aria-label="Form category selector" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="category-select-mobile"
          className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500"
        >
          <Layers className="h-3.5 w-3.5 text-indigo-600" />
          Select Workflow Category
        </label>
        <span className="text-xs text-slate-400">
          Switching resets form state
        </span>
      </div>

      {/* Mobile dropdown for compact screens */}
      <div className="sm:hidden">
        <select
          id="category-select-mobile"
          value={selectedCategoryId}
          onChange={(e) => onSelectCategory(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.label} ({category.steps.length} steps)
            </option>
          ))}
        </select>
      </div>

      {/* Desktop / tablet interactive cards */}
      <div className="hidden grid-cols-1 gap-3 sm:grid sm:grid-cols-3">
        {categories.map((category) => {
          const isSelected = category.id === selectedCategoryId;

          return (
            <button
              key={category.id}
              type="button"
              onClick={() => onSelectCategory(category.id)}
              aria-pressed={isSelected}
              className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                isSelected
                  ? 'border-indigo-600 bg-indigo-50/60 shadow-sm ring-1 ring-indigo-600/20'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`text-sm font-semibold ${
                    isSelected ? 'text-indigo-950' : 'text-slate-900'
                  }`}
                >
                  {category.label}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    isSelected
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'
                  }`}
                >
                  {category.steps.length} steps
                </span>
              </div>
              <p
                className={`mt-1.5 text-xs leading-relaxed ${
                  isSelected ? 'text-indigo-800/80' : 'text-slate-500'
                }`}
              >
                {category.description}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

