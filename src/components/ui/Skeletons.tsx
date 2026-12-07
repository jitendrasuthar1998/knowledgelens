import React from "react";

export function SidebarListSkeleton() {
  const widths = ["w-4/5", "w-3/5", "w-11/12", "w-2/3", "w-3/4"];
  return (
    <div className="space-y-1.5 px-1 py-1" aria-label="Loading conversations">
      {widths.map((width, idx) => (
        <div
          key={idx}
          className="flex items-center gap-2 px-2 py-2 rounded-lg"
        >
          <div className="w-3.5 h-3.5 rounded shimmer flex-shrink-0" />
          <div className={`h-3 rounded shimmer ${width}`} />
        </div>
      ))}
    </div>
  );
}

export function DocumentListSkeleton() {
  return (
    <div className="space-y-2" aria-label="Loading documents">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-zinc-200 bg-white"
        >
          <div className="w-4 h-4 rounded shimmer flex-shrink-0" />
          <div className="flex-1 space-y-1.5 min-w-0">
            <div className="h-3 w-3/5 rounded shimmer" />
            <div className="h-2.5 w-1/3 rounded shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AssistantReplySkeleton() {
  return (
    <div
      className="flex items-start gap-3 w-full max-w-2xl mx-auto"
      aria-label="Generating response"
    >
      <div
        className="flex-shrink-0 w-6 h-6 mt-0.5 rounded-md border border-zinc-200 bg-zinc-50 flex items-center justify-center text-[10px] font-semibold tracking-tight text-zinc-700"
        aria-hidden="true"
      >
        KL
      </div>
      <div className="flex-1 space-y-2 pt-1 max-w-lg">
        <div className="h-3.5 w-full rounded shimmer" />
        <div className="h-3.5 w-5/6 rounded shimmer" />
        <div className="h-3.5 w-2/3 rounded shimmer" />
      </div>
    </div>
  );
}

export function ChatMessagesSkeleton() {
  return (
    <div
      className="flex flex-col h-[calc(100dvh-3rem)] w-full bg-white"
      aria-label="Loading conversation"
    >
      <div className="flex-1 overflow-hidden px-4 sm:px-6 py-8 space-y-7 max-w-2xl mx-auto w-full">
        {/* User message skeleton */}
        <div className="flex justify-end">
          <div className="h-10 w-56 sm:w-72 rounded-2xl rounded-br-sm shimmer" />
        </div>

        {/* Assistant message skeleton */}
        <div className="flex items-start gap-3">
          <div className="w-6 h-6 rounded-md shimmer flex-shrink-0" />
          <div className="flex-1 space-y-2.5">
            <div className="h-3.5 w-full rounded shimmer" />
            <div className="h-3.5 w-11/12 rounded shimmer" />
            <div className="h-3.5 w-4/5 rounded shimmer" />
            <div className="flex gap-2 pt-1">
              <div className="h-6 w-32 rounded-lg shimmer" />
              <div className="h-6 w-28 rounded-lg shimmer" />
            </div>
          </div>
        </div>

        {/* Second turn skeleton */}
        <div className="flex justify-end">
          <div className="h-10 w-44 sm:w-60 rounded-2xl rounded-br-sm shimmer" />
        </div>

        <div className="flex items-start gap-3">
          <div className="w-6 h-6 rounded-md shimmer flex-shrink-0" />
          <div className="flex-1 space-y-2.5">
            <div className="h-3.5 w-5/6 rounded shimmer" />
            <div className="h-3.5 w-3/4 rounded shimmer" />
          </div>
        </div>
      </div>

      {/* Bottom composer skeleton */}
      <div className="px-4 sm:px-6 pb-4 pt-2">
        <div className="max-w-2xl mx-auto h-12 rounded-2xl border border-zinc-200 bg-zinc-50/60 flex items-center justify-between px-4">
          <div className="h-3.5 w-32 rounded shimmer" />
          <div className="w-8 h-8 rounded-xl shimmer" />
        </div>
      </div>
    </div>
  );
}

export function WorkspaceShellSkeleton() {
  return (
    <div
      className="h-[100dvh] overflow-hidden bg-white grid grid-rows-[3rem_1fr]"
      aria-label="Loading workspace"
    >
      {/* Top nav skeleton */}
      <div className="border-b border-zinc-200 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg shimmer" />
          <div className="w-28 h-4 rounded shimmer hidden sm:block" />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-28 h-7 rounded-lg shimmer" />
          <div className="w-16 h-7 rounded-lg shimmer" />
        </div>
      </div>

      {/* Sidebar + main skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] min-h-0">
        <div className="hidden lg:block border-r border-zinc-200 bg-zinc-50 p-3 space-y-4">
          <div className="h-9 rounded-lg shimmer" />
          <SidebarListSkeleton />
        </div>
        <ChatMessagesSkeleton />
      </div>
    </div>
  );
}

