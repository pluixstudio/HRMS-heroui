"use client";

import * as React from "react";
import { Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export type FileUploadProps = {
  id: string;
  label?: string;
  accept?: string;
  disabled?: boolean;
  className?: string;
  onFileChange?: (file: File | null) => void;
  /** 0–100 while uploading */
  progress?: number | null;
  value?: File | null;
};

export function FileUpload({
  id,
  label = "Upload file",
  accept,
  disabled,
  className,
  onFileChange,
  progress,
  value: controlledFile,
}: FileUploadProps) {
  const [internal, setInternal] = React.useState<File | null>(null);
  const [drag, setDrag] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const file =
    controlledFile !== undefined ? controlledFile : internal;

  function setFile(next: File | null) {
    if (controlledFile === undefined) setInternal(next);
    onFileChange?.(next);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className={cn("space-y-2", className)}>
      {label ? <Label htmlFor={id}>{label}</Label> : null}
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDrag(false);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (disabled) return;
          const f = e.dataTransfer.files?.[0];
          if (f) setFile(f);
        }}
        className={cn(
          "relative flex w-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-6 py-10 text-center text-sm transition-colors",
          drag
            ? "border-[#2E7D32] bg-[#E8F5E9]/40"
            : "border-border bg-muted/30 hover:bg-muted/50",
          disabled && "cursor-not-allowed opacity-60"
        )}
      >
        <Upload className="h-8 w-8 opacity-50" aria-hidden />
        <span className="text-muted-foreground">
          {file ? file.name : "Drag and drop a file here, or click to browse"}
        </span>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          className="sr-only"
          disabled={disabled}
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setFile(f);
          }}
        />
        {!file ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            isDisabled={disabled}
            className="gap-2"
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="size-4 shrink-0" aria-hidden />
            Browse files
          </Button>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              isDisabled={disabled}
              className="gap-2"
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="size-4 shrink-0" aria-hidden />
              Replace file
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              isDisabled={disabled}
              onClick={() => setFile(null)}
            >
              <X className="mr-1 h-4 w-4" aria-hidden />
              Remove
            </Button>
          </div>
        )}
      </div>
      {progress != null && progress >= 0 && progress < 100 ? (
        <Progress value={progress} className="h-2" />
      ) : null}
    </div>
  );
}

export type FileUploadButtonProps = {
  id: string;
  label?: string;
  accept?: string;
  disabled?: boolean;
  className?: string;
  onFileChange?: (file: File | null) => void;
};

/** Hidden native file input + outline button with upload icon. */
export function FileUploadButton({
  id,
  label = "Choose file",
  accept,
  disabled,
  className,
  onFileChange,
}: FileUploadButtonProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <div className={cn("inline-flex flex-col gap-1", className)}>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        className="hidden"
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          onFileChange?.(e.target.files?.[0] ?? null);
          e.target.value = "";
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-9 gap-2"
        isDisabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="size-4 shrink-0" aria-hidden />
        {label}
      </Button>
    </div>
  );
}
