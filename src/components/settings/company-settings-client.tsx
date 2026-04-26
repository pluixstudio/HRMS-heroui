"use client";

import * as React from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {Card, CardBody, CardFooter, CardHeader} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/layout/PageHeader";

const INDUSTRIES = [
  "Technology",
  "Healthcare",
  "Finance",
  "Retail",
  "Manufacturing",
  "Professional services",
  "Other",
] as const;

const COMPANY_SIZES = [
  "1–10",
  "11–50",
  "51–200",
  "201–500",
  "500+",
] as const;

const CURRENCIES = ["USD", "EUR", "GBP", "INR", "AUD", "CAD", "JPY"] as const;

const TIMEZONES = [
  "UTC",
  "Europe/Dublin",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Australia/Sydney",
] as const;

const DATE_FORMATS = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"] as const;

const FISCAL_MONTHS = [
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
] as const;

const REGIONS = [
  { id: "IE", label: "Ireland" },
  { id: "UK", label: "United Kingdom" },
  { id: "US", label: "United States" },
  { id: "IN", label: "India" },
] as const;

const HOLIDAYS_BY_REGION: Record<string, { name: string; date: string }[]> = {
  IE: [
    { name: "New Year's Day", date: "2026-01-01" },
    { name: "St. Patrick's Day", date: "2026-03-17" },
    { name: "Christmas Day", date: "2026-12-25" },
  ],
  UK: [
    { name: "New Year's Day", date: "2026-01-01" },
    { name: "Early May bank holiday", date: "2026-05-04" },
    { name: "Christmas Day", date: "2026-12-25" },
  ],
  US: [
    { name: "New Year's Day", date: "2026-01-01" },
    { name: "Independence Day", date: "2026-07-04" },
    { name: "Thanksgiving", date: "2026-11-26" },
  ],
  IN: [
    { name: "Republic Day", date: "2026-01-26" },
    { name: "Independence Day", date: "2026-08-15" },
    { name: "Gandhi Jayanti", date: "2026-10-02" },
  ],
};

export function CompanySettingsClient() {
  const [companyName, setCompanyName] = React.useState("Fíric");
  const [industry, setIndustry] = React.useState<string>("Technology");
  const [companySize, setCompanySize] = React.useState<string>("11–50");
  const [logoPreview, setLogoPreview] = React.useState<string | null>(null);

  const [currency, setCurrency] = React.useState<string>("USD");
  const [timezone, setTimezone] = React.useState<string>("UTC");
  const [dateFormat, setDateFormat] = React.useState<string>("DD/MM/YYYY");
  const [fiscalMonth, setFiscalMonth] = React.useState<string>("4");

  const [holidayRegion, setHolidayRegion] = React.useState<string>("IE");
  const logoInputRef = React.useRef<HTMLInputElement>(null);

  function onLogoFile(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogoPreview(typeof reader.result === "string" ? reader.result : null);
    };
    reader.readAsDataURL(file);
  }

  const holidays = HOLIDAYS_BY_REGION[holidayRegion] ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company settings"
        description="Workspace name, branding, and defaults."
      />

      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold leading-none tracking-tight">Workspace</h3>
        </CardHeader>
        <CardBody className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="co-name">
              Company name <span className="text-red-600">*</span>
            </Label>
            <Input
              id="co-name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              required
              className="h-9 max-w-md"
            />
          </div>
          <div className="space-y-2">
            <Label>Company logo</Label>
            <div className="flex flex-wrap items-end gap-4">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                tabIndex={-1}
                aria-hidden
                onChange={(e) => {
                  onLogoFile(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-2"
                onClick={() => logoInputRef.current?.click()}
              >
                <Upload className="size-4 shrink-0" aria-hidden />
                Upload logo
              </Button>
              {logoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoPreview}
                  alt="Logo preview"
                  className="h-14 w-auto max-w-[120px] rounded border border-gray-200 object-contain p-1"
                />
              ) : null}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Industry</Label>
              <Select value={industry} onValueChange={setIndustry}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INDUSTRIES.map((i) => (
                    <SelectItem key={i} value={i}>
                      {i}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Company size</Label>
              <Select value={companySize} onValueChange={setCompanySize}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMPANY_SIZES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardBody>
        <CardFooter className="justify-end border-t border-gray-100 pt-4">
          <Button
            type="button"
            className="h-9 px-4"
            onClick={() => toast.success("Workspace settings saved")}
          >
            Save workspace
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold leading-none tracking-tight">Regional defaults</h3>
        </CardHeader>
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Default currency</Label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Default timezone</Label>
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz} value={tz}>
                    {tz}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Date format</Label>
            <Select value={dateFormat} onValueChange={setDateFormat}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DATE_FORMATS.map((df) => (
                  <SelectItem key={df} value={df}>
                    {df}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Fiscal year start</Label>
            <Select value={fiscalMonth} onValueChange={setFiscalMonth}>
              <SelectTrigger className="h-9">
                <SelectValue placeholder="Month" />
              </SelectTrigger>
              <SelectContent>
                {FISCAL_MONTHS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardBody>
        <CardFooter className="justify-end border-t border-gray-100 pt-4">
          <Button
            type="button"
            className="h-9 px-4"
            onClick={() => toast.success("Regional defaults saved")}
          >
            Save defaults
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold leading-none tracking-tight">Public holidays</h3>
        </CardHeader>
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-2">
              <Label>Region</Label>
              <Select value={holidayRegion} onValueChange={setHolidayRegion}>
                <SelectTrigger className="h-9 w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REGIONS.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-9 px-3 text-sm"
              onClick={() => toast.success("Holiday calendar synced")}
            >
              Sync holidays
            </Button>
          </div>
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-gray-50/50 text-sm">
            {holidays.map((h) => (
              <li
                key={`${h.date}-${h.name}`}
                className="flex items-center justify-between gap-4 px-3 py-2"
              >
                <span className="font-medium text-gray-900">{h.name}</span>
                <span className="tabular-nums text-gray-500">{h.date}</span>
              </li>
            ))}
          </ul>
        </CardBody>
        <CardFooter className="justify-end border-t border-gray-100 pt-4">
          <Button
            type="button"
            className="h-9 px-4"
            onClick={() => toast.success("Public holidays saved")}
          >
            Save holidays
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
