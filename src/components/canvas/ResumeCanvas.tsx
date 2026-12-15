"use client";

import React, { forwardRef, useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical,
  Plus,
  Trash2,
  Copy,
  EyeOff,
  Mail,
  Phone,
  MapPin,
  Globe,
  Code2,
  Link2,
  ListChecks,
  Check,
  X,
} from "lucide-react";
import {
  useResumeStore,
  type SectionId,
  type ExperienceItem,
  type ProjectItem,
  type SkillCategory,
  type EducationItem,
  type BulletItem,
} from "@/store/useResumeStore";
import { EditableText } from "@/components/canvas/EditableText";

function useDndSensors() {
  return useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 4 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );
}

interface SortableSectionWrapperProps {
  id: SectionId;
  title: string;
  accentColor: string;
  isClassic: boolean;
  onTitleChange: (title: string) => void;
  onHide: () => void;
  onAddItem?: () => void;
  addLabel?: string;
  children: React.ReactNode;
}

function SortableSectionWrapper({
  id,
  title,
  accentColor,
  isClassic,
  onTitleChange,
  onHide,
  onAddItem,
  addLabel = "Add Item",
  children,
}: SortableSectionWrapperProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <section
      ref={setNodeRef}
      style={style}
      className="group/section relative rounded-sm transition-shadow hover:bg-zinc-50/40 print:hover:bg-transparent"
    >
      {/* Floating Section Mini-Toolbar (hidden in print) */}
      <div className="print:hidden absolute -top-3.5 right-0 z-20 flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 shadow-sm opacity-0 transition-opacity group-hover/section:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          {...attributes}
          {...listeners}
          title="Drag to reorder section"
          className="cursor-grab active:cursor-grabbing rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
        {onAddItem && (
          <button
            type="button"
            onClick={onAddItem}
            className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-zinc-700 hover:bg-zinc-100"
          >
            <Plus className="h-3 w-3" />
            <span>{addLabel}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onHide}
          title="Hide section"
          className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-zinc-500 hover:bg-red-50 hover:text-red-600"
        >
          <EyeOff className="h-3 w-3" />
          <span>Hide</span>
        </button>
      </div>

      {/* Section Heading */}
      <div
        className={`print:break-after-avoid ${
          isClassic ? "mb-1" : "mb-1.5 border-b pb-0.5"
        }`}
        style={isClassic ? undefined : { borderColor: accentColor }}
      >
        <EditableText
          value={title}
          onChange={onTitleChange}
          singleLine
          placeholder="Section Title"
          style={{ color: accentColor }}
          className={
            isClassic
              ? "text-[12px] font-bold uppercase tracking-wider"
              : "text-[11.5px] font-bold uppercase tracking-wider"
          }
        />
      </div>

      {children}
    </section>
  );
}

interface BulkBulletsEditorProps {
  bullets: BulletItem[];
  onSave: (lines: string[]) => void;
  onCancel: () => void;
}

function BulkBulletsEditor({
  bullets,
  onSave,
  onCancel,
}: BulkBulletsEditorProps) {
  const [draft, setDraft] = useState(() =>
    bullets.map((b) => b.text).join("\n")
  );
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 60)}px`;
  }, [draft]);

  React.useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.focus();
      el.select();
    }
  }, []);

  const commit = () => {
    const lines = draft.split(/\r?\n/);
    onSave(lines);
  };

  return (
    <div className="rounded-md border border-blue-300 bg-blue-50/30 p-2 print:hidden">
      <div className="mb-1.5 flex items-center justify-between text-[10.5px] text-zinc-500">
        <span>One bullet per line — Ctrl+A &amp; paste to replace all</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setDraft("");
              textareaRef.current?.focus();
            }}
            className="rounded px-1.5 py-0.5 text-zinc-500 hover:bg-red-50 hover:text-red-600"
          >
            Clear
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onCancel}
            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-zinc-600 hover:bg-zinc-200/70"
          >
            <X className="h-3 w-3" />
            Cancel
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={commit}
            className="inline-flex items-center gap-0.5 rounded bg-blue-600 px-2 py-0.5 font-medium text-white hover:bg-blue-700"
          >
            <Check className="h-3 w-3" />
            Apply
          </button>
        </div>
      </div>
      <textarea
        ref={textareaRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
          }
        }}
        placeholder="Paste or type one bullet point per line..."
        className="w-full resize-none overflow-hidden bg-transparent text-zinc-800 outline-none placeholder:text-zinc-400"
      />
    </div>
  );
}

interface SortableBulletProps {
  bullet: BulletItem;
  autoFocus: boolean;
  onChange: (text: string) => void;
  onAddAfter: () => void;
  onDelete: () => void;
  onMultiLinePaste?: (lines: string[]) => void;
  canDelete: boolean;
}

function SortableBullet({
  bullet,
  autoFocus,
  onChange,
  onAddAfter,
  onDelete,
  onMultiLinePaste,
  canDelete,
}: SortableBulletProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: bullet.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className="group/bullet relative flex items-start gap-1.5 pl-1"
    >
      <span className="mt-[0.42em] h-1 w-1 shrink-0 rounded-full bg-zinc-700" />
      <div className="min-w-0 flex-1">
        <EditableText
          value={bullet.text}
          onChange={onChange}
          onEnter={onAddAfter}
          onBackspaceEmpty={canDelete ? onDelete : undefined}
          onMultiLinePaste={onMultiLinePaste}
          autoFocus={autoFocus}
          placeholder="Describe your achievement with metrics..."
          className="text-zinc-800"
        />
      </div>

      {/* Bullet Hover Controls */}
      <div className="print:hidden flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover/bullet:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          {...attributes}
          {...listeners}
          title="Reorder bullet"
          className="cursor-grab active:cursor-grabbing rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <GripVertical className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={onAddAfter}
          title="Add bullet below"
          className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <Plus className="h-3 w-3" />
        </button>
        {canDelete && (
          <button
            type="button"
            onClick={onDelete}
            title="Delete bullet"
            className="rounded p-0.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </div>
    </li>
  );
}

interface SortableExperienceCardProps {
  item: ExperienceItem;
  accentColor: string;
  isClassic: boolean;
  focusedBulletId: string | null;
  onFocusBullet: (id: string | null) => void;
}

function SortableExperienceCard({
  item,
  accentColor,
  isClassic,
  focusedBulletId,
  onFocusBullet,
}: SortableExperienceCardProps) {
  const {
    updateExperience,
    duplicateExperience,
    deleteExperience,
    addExperienceBullet,
    updateExperienceBullet,
    deleteExperienceBullet,
    replaceExperienceBullets,
    reorderExperienceBullets,
  } = useResumeStore();

  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const sensors = useDndSensors();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  const handleBulletDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorderExperienceBullets(
        item.id,
        String(active.id),
        String(over.id)
      );
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group/entry break-inside-avoid relative rounded-sm py-0.5"
    >
      {/* Entry Hover Controls */}
      <div className="print:hidden absolute -left-7 top-0.5 flex flex-col items-center gap-0.5 rounded border border-zinc-200 bg-white p-0.5 shadow-sm opacity-0 transition-opacity group-hover/entry:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          {...attributes}
          {...listeners}
          title="Reorder entry"
          className="cursor-grab active:cursor-grabbing rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <GripVertical className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => duplicateExperience(item.id)}
          title="Duplicate entry"
          className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <Copy className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => {
            const id = addExperienceBullet(item.id);
            onFocusBullet(id);
          }}
          title="Add bullet"
          className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <Plus className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => setIsBulkEditing((v) => !v)}
          title="Bulk edit / paste all bullets"
          className={`rounded p-0.5 ${
            isBulkEditing
              ? "bg-blue-50 text-blue-600"
              : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          }`}
        >
          <ListChecks className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => deleteExperience(item.id)}
          title="Delete entry"
          className="rounded p-0.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      {/* Header Row */}
      <div className="flex items-baseline justify-between gap-4">
        <div className="min-w-0 flex-1">
          <EditableText
            value={item.role}
            onChange={(val) => updateExperience(item.id, "role", val)}
            singleLine
            placeholder="Job Title"
            className={
              isClassic
                ? "font-bold text-zinc-950"
                : "font-semibold text-zinc-900"
            }
          />
        </div>
        <div className="flex shrink-0 items-baseline gap-1 whitespace-nowrap text-zinc-700">
          <div
            style={{ width: `${Math.max(item.startDate.length, 5)}ch` }}
            className="print:!w-auto"
          >
            <EditableText
              value={item.startDate}
              onChange={(val) => updateExperience(item.id, "startDate", val)}
              singleLine
              inline
              placeholder="Start"
              className="text-right text-zinc-700"
            />
          </div>
          <span className="text-zinc-500">-</span>
          <div
            style={{ width: `${Math.max(item.endDate.length, 5)}ch` }}
            className="print:!w-auto"
          >
            <EditableText
              value={item.endDate}
              onChange={(val) => updateExperience(item.id, "endDate", val)}
              singleLine
              inline
              placeholder="End"
              className="text-right text-zinc-700"
            />
          </div>
        </div>
      </div>

      {/* Subheader Row */}
      <div className="mb-1 flex items-baseline justify-between gap-4">
        <div className="min-w-0 flex-1">
          <EditableText
            value={item.company}
            onChange={(val) => updateExperience(item.id, "company", val)}
            singleLine
            placeholder="Company Name"
            style={isClassic ? undefined : { color: accentColor }}
            className={isClassic ? "font-bold text-zinc-900" : "font-medium"}
          />
        </div>
        {(item.location || !isClassic) && (
          <div
            className={`shrink-0 ${
              !item.location ? "print:hidden" : ""
            }`}
            style={{ width: `${Math.max(item.location.length, 10)}ch` }}
          >
            <EditableText
              value={item.location}
              onChange={(val) => updateExperience(item.id, "location", val)}
              singleLine
              inline
              placeholder="Location"
              className="text-right text-zinc-500"
            />
          </div>
        )}
      </div>

      {/* Bullets */}
      {isBulkEditing ? (
        <BulkBulletsEditor
          bullets={item.bullets}
          onSave={(lines) => {
            replaceExperienceBullets(item.id, lines);
            setIsBulkEditing(false);
          }}
          onCancel={() => setIsBulkEditing(false)}
        />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleBulletDragEnd}
        >
          <SortableContext
            items={item.bullets.map((b) => b.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="space-y-0.5">
              {item.bullets.map((bullet, idx) => (
                <SortableBullet
                  key={bullet.id}
                  bullet={bullet}
                  autoFocus={focusedBulletId === bullet.id}
                  onChange={(text) =>
                    updateExperienceBullet(item.id, bullet.id, text)
                  }
                  onAddAfter={() => {
                    const newId = addExperienceBullet(item.id, bullet.id);
                    onFocusBullet(newId);
                  }}
                  onDelete={() => deleteExperienceBullet(item.id, bullet.id)}
                  onMultiLinePaste={(lines) => {
                    const merged = [
                      ...item.bullets.slice(0, idx).map((b) => b.text),
                      ...lines,
                      ...item.bullets.slice(idx + 1).map((b) => b.text),
                    ];
                    replaceExperienceBullets(item.id, merged);
                  }}
                  canDelete={item.bullets.length > 1}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

interface SortableProjectCardProps {
  item: ProjectItem;
  accentColor: string;
  focusedBulletId: string | null;
  onFocusBullet: (id: string | null) => void;
}

function SortableProjectCard({
  item,
  accentColor,
  focusedBulletId,
  onFocusBullet,
}: SortableProjectCardProps) {
  const {
    updateProject,
    duplicateProject,
    deleteProject,
    addProjectBullet,
    updateProjectBullet,
    deleteProjectBullet,
    replaceProjectBullets,
    reorderProjectBullets,
  } = useResumeStore();

  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const sensors = useDndSensors();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  const handleBulletDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorderProjectBullets(item.id, String(active.id), String(over.id));
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group/entry break-inside-avoid relative rounded-sm py-0.5"
    >
      {/* Entry Hover Controls */}
      <div className="print:hidden absolute -left-7 top-0.5 flex flex-col items-center gap-0.5 rounded border border-zinc-200 bg-white p-0.5 shadow-sm opacity-0 transition-opacity group-hover/entry:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          {...attributes}
          {...listeners}
          title="Reorder project"
          className="cursor-grab active:cursor-grabbing rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <GripVertical className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => duplicateProject(item.id)}
          title="Duplicate project"
          className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <Copy className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => {
            const id = addProjectBullet(item.id);
            onFocusBullet(id);
          }}
          title="Add bullet"
          className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <Plus className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => setIsBulkEditing((v) => !v)}
          title="Bulk edit / paste all bullets"
          className={`rounded p-0.5 ${
            isBulkEditing
              ? "bg-blue-50 text-blue-600"
              : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          }`}
        >
          <ListChecks className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => deleteProject(item.id)}
          title="Delete project"
          className="rounded p-0.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      {/* Header Row */}
      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0 flex-1">
          <EditableText
            value={item.name}
            onChange={(val) => updateProject(item.id, "name", val)}
            singleLine
            placeholder="Project Name"
            className="font-semibold text-zinc-900"
          />
        </div>
        <div className="w-20 shrink-0">
          <EditableText
            value={item.date}
            onChange={(val) => updateProject(item.id, "date", val)}
            singleLine
            placeholder="Year"
            className="text-right text-zinc-600"
          />
        </div>
      </div>

      {/* Tech stack & Link */}
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <div className="min-w-0 flex-1">
          <EditableText
            value={item.techStack}
            onChange={(val) => updateProject(item.id, "techStack", val)}
            singleLine
            placeholder="Tech Stack (e.g., Next.js, TypeScript)"
            style={{ color: accentColor }}
            className="font-medium"
          />
        </div>
        <div className="w-48 shrink-0">
          <EditableText
            value={item.link}
            onChange={(val) => updateProject(item.id, "link", val)}
            singleLine
            placeholder="github.com/..."
            className="text-right text-zinc-500"
          />
        </div>
      </div>

      {/* Bullets */}
      {isBulkEditing ? (
        <BulkBulletsEditor
          bullets={item.bullets}
          onSave={(lines) => {
            replaceProjectBullets(item.id, lines);
            setIsBulkEditing(false);
          }}
          onCancel={() => setIsBulkEditing(false)}
        />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleBulletDragEnd}
        >
          <SortableContext
            items={item.bullets.map((b) => b.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="space-y-0.5">
              {item.bullets.map((bullet, idx) => (
                <SortableBullet
                  key={bullet.id}
                  bullet={bullet}
                  autoFocus={focusedBulletId === bullet.id}
                  onChange={(text) =>
                    updateProjectBullet(item.id, bullet.id, text)
                  }
                  onAddAfter={() => {
                    const newId = addProjectBullet(item.id, bullet.id);
                    onFocusBullet(newId);
                  }}
                  onDelete={() => deleteProjectBullet(item.id, bullet.id)}
                  onMultiLinePaste={(lines) => {
                    const merged = [
                      ...item.bullets.slice(0, idx).map((b) => b.text),
                      ...lines,
                      ...item.bullets.slice(idx + 1).map((b) => b.text),
                    ];
                    replaceProjectBullets(item.id, merged);
                  }}
                  canDelete={item.bullets.length > 1}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

function SortableSkillRow({
  item,
  isClassic,
}: {
  item: SkillCategory;
  isClassic: boolean;
}) {
  const { updateSkillCategory, deleteSkillCategory } = useResumeStore();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group/entry relative ${
        isClassic ? "space-y-0.5" : "flex items-baseline gap-2"
      }`}
    >
      <div className="print:hidden absolute -left-7 top-0 flex items-center gap-0.5 rounded border border-zinc-200 bg-white p-0.5 shadow-sm opacity-0 transition-opacity group-hover/entry:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          {...attributes}
          {...listeners}
          title="Reorder skill category"
          className="cursor-grab active:cursor-grabbing rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <GripVertical className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => deleteSkillCategory(item.id)}
          title="Delete skill category"
          className="rounded p-0.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      <div className={isClassic ? "w-full" : "w-44 shrink-0"}>
        <EditableText
          value={item.category}
          onChange={(val) => updateSkillCategory(item.id, "category", val)}
          singleLine
          placeholder="Category"
          className={
            isClassic
              ? "font-bold text-zinc-950"
              : "font-semibold text-zinc-900"
          }
        />
      </div>
      <div className={isClassic ? "w-full" : "min-w-0 flex-1"}>
        <EditableText
          value={item.items}
          onChange={(val) => updateSkillCategory(item.id, "items", val)}
          placeholder="Skill 1, Skill 2, Skill 3"
          className="text-zinc-800"
        />
      </div>
    </div>
  );
}

function SortableEducationCard({
  item,
  accentColor,
  isClassic,
}: {
  item: EducationItem;
  accentColor: string;
  isClassic: boolean;
}) {
  const { updateEducation, duplicateEducation, deleteEducation } =
    useResumeStore();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group/entry break-inside-avoid relative rounded-sm py-0.5"
    >
      <div className="print:hidden absolute -left-7 top-0.5 flex flex-col items-center gap-0.5 rounded border border-zinc-200 bg-white p-0.5 shadow-sm opacity-0 transition-opacity group-hover/entry:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          {...attributes}
          {...listeners}
          title="Reorder education"
          className="cursor-grab active:cursor-grabbing rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <GripVertical className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => duplicateEducation(item.id)}
          title="Duplicate education"
          className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <Copy className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => deleteEducation(item.id)}
          title="Delete education"
          className="rounded p-0.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      <div className="flex items-baseline justify-between gap-4">
        <div className="min-w-0 flex-1">
          <EditableText
            value={item.degree}
            onChange={(val) => updateEducation(item.id, "degree", val)}
            singleLine
            placeholder="Degree"
            className={
              isClassic
                ? "font-bold text-zinc-950"
                : "font-semibold text-zinc-900"
            }
          />
        </div>
        <div
          style={{ width: `${Math.max(item.graduationDate.length, 6)}ch` }}
          className="shrink-0 whitespace-nowrap print:!w-auto"
        >
          <EditableText
            value={item.graduationDate}
            onChange={(val) =>
              updateEducation(item.id, "graduationDate", val)
            }
            singleLine
            inline
            placeholder="May 2024"
            className="text-right text-zinc-700"
          />
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-4">
        <div className="min-w-0 flex-1">
          <EditableText
            value={item.school}
            onChange={(val) => updateEducation(item.id, "school", val)}
            singleLine
            placeholder="University"
            style={isClassic ? undefined : { color: accentColor }}
            className={isClassic ? "font-bold text-zinc-900" : "font-medium"}
          />
        </div>
        {(item.location || !isClassic) && (
          <div
            className={`shrink-0 ${
              !item.location ? "print:hidden" : ""
            }`}
            style={{ width: `${Math.max(item.location.length, 8)}ch` }}
          >
            <EditableText
              value={item.location}
              onChange={(val) => updateEducation(item.id, "location", val)}
              singleLine
              inline
              placeholder="Location"
              className="text-right text-zinc-500"
            />
          </div>
        )}
      </div>

      <div className={!item.details ? "print:hidden" : ""}>
        <EditableText
          value={item.details}
          onChange={(val) => updateEducation(item.id, "details", val)}
          placeholder="GPA, Honors, or Relevant Coursework"
          className="text-zinc-700"
        />
      </div>
    </div>
  );
}

export const ResumeCanvas = forwardRef<HTMLDivElement>(function ResumeCanvas(
  _props,
  ref
) {
  const {
    header,
    summary,
    sectionOrder,
    sectionTitles,
    hiddenSections,
    experience,
    projects,
    skills,
    education,
    style: resumeStyle,
    updateHeader,
    updateSummary,
    updateSectionTitle,
    toggleSectionVisibility,
    reorderSections,
    addExperience,
    reorderExperience,
    addProject,
    reorderProjects,
    addSkillCategory,
    reorderSkillCategories,
    addEducation,
    reorderEducation,
  } = useResumeStore();

  const [focusedBulletId, setFocusedBulletId] = useState<string | null>(null);
  const sensors = useDndSensors();

  const visibleSections = sectionOrder.filter(
    (id) => !hiddenSections.includes(id)
  );

  const isClassic = (resumeStyle.template ?? "modern") === "classic";

  const fontSizeClass =
    resumeStyle.fontSize === "compact"
      ? "text-[10.5px]"
      : resumeStyle.fontSize === "large"
        ? "text-[12.5px]"
        : "text-[11.5px]";

  const lineSpacingClass =
    resumeStyle.lineSpacing === "tight"
      ? "leading-[1.35]"
      : resumeStyle.lineSpacing === "relaxed"
        ? "leading-[1.6]"
        : "leading-[1.45]";

  const handleSectionDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorderSections(active.id as SectionId, over.id as SectionId);
    }
  };

  const handleListDragEnd =
    (reorderFn: (a: string, b: string) => void) => (event: DragEndEvent) => {
      const { active, over } = event;
      if (over && active.id !== over.id) {
        reorderFn(String(active.id), String(over.id));
      }
    };

  const renderSectionContent = (sectionId: SectionId) => {
    switch (sectionId) {
      case "summary":
        return (
          <SortableSectionWrapper
            key="summary"
            id="summary"
            title={sectionTitles.summary}
            accentColor={resumeStyle.accentColor}
            isClassic={isClassic}
            onTitleChange={(t) => updateSectionTitle("summary", t)}
            onHide={() => toggleSectionVisibility("summary")}
          >
            <EditableText
              value={summary}
              onChange={updateSummary}
              placeholder="Write a concise 2-3 sentence summary highlighting your core stack and impact..."
              className="text-zinc-800"
            />
          </SortableSectionWrapper>
        );

      case "experience":
        return (
          <SortableSectionWrapper
            key="experience"
            id="experience"
            title={sectionTitles.experience}
            accentColor={resumeStyle.accentColor}
            isClassic={isClassic}
            onTitleChange={(t) => updateSectionTitle("experience", t)}
            onHide={() => toggleSectionVisibility("experience")}
            onAddItem={addExperience}
            addLabel="Add Role"
          >
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleListDragEnd(reorderExperience)}
            >
              <SortableContext
                items={experience.map((e) => e.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2.5">
                  {experience.map((exp) => (
                    <SortableExperienceCard
                      key={exp.id}
                      item={exp}
                      accentColor={resumeStyle.accentColor}
                      isClassic={isClassic}
                      focusedBulletId={focusedBulletId}
                      onFocusBullet={setFocusedBulletId}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </SortableSectionWrapper>
        );

      case "projects":
        return (
          <SortableSectionWrapper
            key="projects"
            id="projects"
            title={sectionTitles.projects}
            accentColor={resumeStyle.accentColor}
            isClassic={isClassic}
            onTitleChange={(t) => updateSectionTitle("projects", t)}
            onHide={() => toggleSectionVisibility("projects")}
            onAddItem={addProject}
            addLabel="Add Project"
          >
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleListDragEnd(reorderProjects)}
            >
              <SortableContext
                items={projects.map((p) => p.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2.5">
                  {projects.map((proj) => (
                    <SortableProjectCard
                      key={proj.id}
                      item={proj}
                      accentColor={resumeStyle.accentColor}
                      focusedBulletId={focusedBulletId}
                      onFocusBullet={setFocusedBulletId}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </SortableSectionWrapper>
        );

      case "skills":
        return (
          <SortableSectionWrapper
            key="skills"
            id="skills"
            title={sectionTitles.skills}
            accentColor={resumeStyle.accentColor}
            isClassic={isClassic}
            onTitleChange={(t) => updateSectionTitle("skills", t)}
            onHide={() => toggleSectionVisibility("skills")}
            onAddItem={addSkillCategory}
            addLabel="Add Group"
          >
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleListDragEnd(reorderSkillCategories)}
            >
              <SortableContext
                items={skills.map((s) => s.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className={isClassic ? "space-y-2" : "space-y-1"}>
                  {skills.map((skill) => (
                    <SortableSkillRow
                      key={skill.id}
                      item={skill}
                      isClassic={isClassic}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </SortableSectionWrapper>
        );

      case "education":
        return (
          <SortableSectionWrapper
            key="education"
            id="education"
            title={sectionTitles.education}
            accentColor={resumeStyle.accentColor}
            isClassic={isClassic}
            onTitleChange={(t) => updateSectionTitle("education", t)}
            onHide={() => toggleSectionVisibility("education")}
            onAddItem={addEducation}
            addLabel="Add School"
          >
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleListDragEnd(reorderEducation)}
            >
              <SortableContext
                items={education.map((e) => e.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2">
                  {education.map((edu) => (
                    <SortableEducationCard
                      key={edu.id}
                      item={edu}
                      accentColor={resumeStyle.accentColor}
                      isClassic={isClassic}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </SortableSectionWrapper>
        );
    }
  };

  const contactFields: Array<{
    key: keyof typeof header;
    placeholder: string;
    icon: React.ReactNode;
  }> = [
    {
      key: "phone",
      placeholder: "+91-0000000000",
      icon: <Phone className="h-3 w-3 shrink-0 text-zinc-400" />,
    },
    {
      key: "email",
      placeholder: "email@example.com",
      icon: <Mail className="h-3 w-3 shrink-0 text-zinc-400" />,
    },
    {
      key: "linkedin",
      placeholder: "linkedin.com/in/username",
      icon: <Link2 className="h-3 w-3 shrink-0 text-zinc-400" />,
    },
    {
      key: "github",
      placeholder: "github.com/username",
      icon: <Code2 className="h-3 w-3 shrink-0 text-zinc-400" />,
    },
    {
      key: "website",
      placeholder: "portfolio.dev",
      icon: <Globe className="h-3 w-3 shrink-0 text-zinc-400" />,
    },
    {
      key: "location",
      placeholder: "City, State",
      icon: <MapPin className="h-3 w-3 shrink-0 text-zinc-400" />,
    },
  ];

  const nonEmptyContacts = contactFields.filter((f) => header[f.key].trim());

  return (
    <div
      ref={ref}
      style={
        isClassic
          ? { fontFamily: "Georgia, 'Times New Roman', Times, serif" }
          : undefined
      }
      className={`resume-a4-sheet mx-auto w-[210mm] min-h-[297mm] bg-white px-[14mm] py-[12mm] text-zinc-900 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.12)] ring-1 ring-zinc-200/80 print:w-full print:min-h-0 print:px-0 print:py-0 print:shadow-none print:ring-0 ${fontSizeClass} ${lineSpacingClass}`}
    >
      {/* Resume Header */}
      <header
        className={
          isClassic
            ? "mb-3 border-b border-zinc-300 pb-2"
            : "mb-4"
        }
      >
        <EditableText
          value={header.name}
          onChange={(val) => updateHeader("name", val)}
          singleLine
          placeholder="Your Full Name"
          className={
            isClassic
              ? "text-[26px] font-bold tracking-tight text-zinc-950 leading-tight"
              : "text-[24px] font-bold tracking-tight text-zinc-950 leading-tight"
          }
        />
        <EditableText
          value={header.title}
          onChange={(val) => updateHeader("title", val)}
          singleLine
          placeholder="Target Role / Title"
          style={{ color: resumeStyle.accentColor }}
          className={
            isClassic
              ? "mt-0.5 text-[11.5px] font-bold"
              : "mt-0.5 text-[13px] font-semibold"
          }
        />

        {/* Contact Bar */}
        {isClassic ? (
          <div className="mt-1.5 flex flex-wrap items-baseline gap-y-0.5 text-[10.5px] text-zinc-800">
            {contactFields.map((field) => {
              const val = header[field.key];
              const isEmpty = !val.trim();
              const nonEmptyIdx = nonEmptyContacts.findIndex(
                (c) => c.key === field.key
              );
              const showPipeAfter =
                !isEmpty &&
                nonEmptyIdx !== -1 &&
                nonEmptyIdx < nonEmptyContacts.length - 1;

              return (
                <React.Fragment key={field.key}>
                  <span
                    className={`inline-flex items-baseline print:!w-auto ${
                      isEmpty ? "print:hidden" : ""
                    }`}
                    style={{
                      width: `${Math.max(val.length || field.placeholder.length, 8)}ch`,
                    }}
                  >
                    <EditableText
                      value={val}
                      onChange={(v) => updateHeader(field.key, v)}
                      singleLine
                      inline
                      placeholder={field.placeholder}
                      className="text-zinc-800"
                    />
                  </span>
                  {showPipeAfter && (
                    <span className="mx-2 text-zinc-400 select-none">|</span>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] text-zinc-600">
            {contactFields.map((field) => {
              const val = header[field.key];
              const isEmpty = !val.trim();
              return (
                <div
                  key={field.key}
                  className={`flex items-center gap-1 ${
                    isEmpty ? "print:hidden" : ""
                  }`}
                >
                  {field.icon}
                  <div
                    style={{
                      width: `${Math.max(val.length || field.placeholder.length, 10)}ch`,
                    }}
                    className="print:!w-auto"
                  >
                    <EditableText
                      value={val}
                      onChange={(v) => updateHeader(field.key, v)}
                      singleLine
                      inline
                      placeholder={field.placeholder}
                      className="text-zinc-700"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </header>

      {/* Sortable Resume Sections */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleSectionDragEnd}
      >
        <SortableContext
          items={visibleSections}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-3.5">
            {visibleSections.map((sectionId) => renderSectionContent(sectionId))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
});
