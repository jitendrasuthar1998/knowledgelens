"use client";

import React, { useState, useRef } from "react";
import { UploadCloud, AlertCircle, Loader2 } from "lucide-react";
import { DocumentUploadResponse, DocumentUploadError } from "@/types/document";

interface DocumentUploaderProps {
  onUploadSuccess: (data: DocumentUploadResponse) => void;
  disabled?: boolean;
}

export function DocumentUploader({ onUploadSuccess, disabled = false }: DocumentUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setErrorMessage(null);

    // Frontend pre-validation
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setErrorMessage("Please upload a valid .pdf document.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage(
        `File is too large (${(file.size / (1024 * 1024)).toFixed(1)}MB). Maximum allowed size is 10MB.`
      );
      return;
    }

    setIsUploading(true);
    setUploadStatus("Uploading & validating magic bytes...");

    const formData = new FormData();
    formData.append("file", file);

    try {
      setUploadStatus("Extracting digital text & detecting pages...");
      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      const data: DocumentUploadResponse | DocumentUploadError = await response.json();

      if (!response.ok || !data.success) {
        const errorMsg = "message" in data ? data.message : `Upload failed with status ${response.status}`;
        throw new Error(errorMsg);
      }

      setUploadStatus("Chunking document with sliding overlap...");
      // Trigger parent callback
      onUploadSuccess(data);
      setUploadStatus(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to upload and process PDF.";
      setErrorMessage(msg);
    } finally {
      setIsUploading(false);
      setUploadStatus(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const onDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!disabled && !isUploading) {
      setIsDragging(true);
    }
  };

  const onDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled || isUploading) return;

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  };

  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  };

  return (
    <div className="w-full space-y-3">
      {/* Hidden native input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={onFileSelect}
        disabled={disabled || isUploading}
      />

      {/* Dropzone container */}
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => !isUploading && !disabled && fileInputRef.current?.click()}
        className={`group relative flex flex-col items-center justify-center p-6 border border-dashed rounded-xl transition-colors cursor-pointer text-center ${
          isDragging
            ? "border-zinc-500 bg-zinc-100"
            : "border-zinc-300 bg-zinc-50/70 hover:bg-zinc-100/70 hover:border-zinc-400"
        } ${isUploading || disabled ? "opacity-60 cursor-not-allowed" : ""}`}
      >
        <div className="w-10 h-10 rounded-lg bg-white border border-zinc-200 flex items-center justify-center text-zinc-600 mb-3">
          {isUploading ? (
            <Loader2 className="w-5 h-5 animate-spin text-zinc-700" />
          ) : (
            <UploadCloud className="w-5 h-5 text-zinc-600" />
          )}
        </div>

        <div className="space-y-1">
          <p className="text-sm font-medium text-zinc-800">
            {isUploading ? (
              <span className="text-zinc-700">
                {uploadStatus || "Processing document..."}
              </span>
            ) : (
              <>
                <span className="underline underline-offset-2">Choose a PDF</span> or drag and drop
              </>
            )}
          </p>
          <p className="text-xs text-zinc-400">PDF up to 4.5MB (10MB local)</p>
        </div>
      </div>

      {/* Error state alert */}
      {errorMessage && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs">
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <span>{errorMessage}</span>
          </div>
        </div>
      )}

      <p className="text-[11px] text-zinc-400 text-center">
        Need a test file?{" "}
        <a
          href="/sample-handbook.pdf"
          download="Employee_Handbook_2026.pdf"
          className="text-zinc-600 underline underline-offset-2 hover:text-zinc-900"
        >
          Download sample PDF
        </a>
      </p>
    </div>
          );
}
