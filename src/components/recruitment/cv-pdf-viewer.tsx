"use client";

import * as React from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { ExternalLink } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

if (typeof window !== "undefined") {
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
}

export type CvPdfViewerProps = {
  url: string;
  title?: string;
};

export function CvPdfViewer({ url, title = "CV" }: CvPdfViewerProps) {
  const [pages, setPages] = React.useState<number | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const looksPdf =
    /\.pdf(\?|$)/i.test(url) || url.toLowerCase().includes("application/pdf");

  if (!looksPdf) {
    return (
      <div className="rounded-lg border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-sm text-gray-600">
        <p className="mb-3">Preview is only available for PDF files.</p>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "font-semibold inline-flex items-center gap-2"
          )}
        >
          <ExternalLink className="size-4 shrink-0" aria-hidden />
          Open {title}
        </a>
      </div>
    );
  }

  return (
    <div className="overflow-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
      {err ? (
        <div className="space-y-3 text-center text-sm text-gray-600">
          <p>{err}</p>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "font-semibold inline-flex items-center justify-center"
            )}
          >
            Open PDF in new tab
          </a>
        </div>
      ) : (
        <Document
          file={url}
          loading={<p className="text-sm text-gray-500">Loading PDF…</p>}
          onLoadSuccess={({ numPages }) => setPages(numPages)}
          onLoadError={() =>
            setErr("Could not load PDF (check CORS or use open link).")
          }
        >
          {pages
            ? Array.from({ length: Math.min(pages, 5) }, (_, i) => (
                <Page
                  key={i + 1}
                  pageNumber={i + 1}
                  width={Math.min(720, typeof window !== "undefined" ? window.innerWidth - 80 : 720)}
                  className="mb-4 shadow-sm"
                />
              ))
            : null}
        </Document>
      )}
      {pages && pages > 5 ? (
        <p className="mt-2 text-center text-xs text-gray-500">
          Showing first 5 of {pages} pages.
        </p>
      ) : null}
    </div>
  );
}
