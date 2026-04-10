"use client";

import * as React from "react";
import { Slider } from "@/components/ui/slider";

const MIN = 0;
const MAX = 500_000;
const STEP = 5_000;

export type SalaryRangeSliderProps = {
  value: [number, number];
  onChange: (range: [number, number]) => void;
  disabled?: boolean;
  className?: string;
};

export function SalaryRangeSlider({
  value,
  onChange,
  disabled,
  className,
}: SalaryRangeSliderProps) {
  const safe: [number, number] = [
    Math.min(Math.max(value[0], MIN), MAX),
    Math.min(Math.max(value[1], MIN), MAX),
  ];
  if (safe[0] > safe[1]) {
    safe[0] = safe[1];
  }

  return (
    <div className={className}>
      <Slider
        min={MIN}
        max={MAX}
        step={STEP}
        value={safe}
        disabled={disabled}
        onValueChange={(v) => {
          if (v.length >= 2) {
            onChange([v[0]!, v[1]!]);
          }
        }}
        className="py-3"
        aria-label="Salary range"
      />
      <div className="flex justify-between text-xs text-gray-500">
        <span>
          Min:{" "}
          <span className="font-medium text-[#111827]">
            ${safe[0].toLocaleString()}
          </span>
        </span>
        <span>
          Max:{" "}
          <span className="font-medium text-[#111827]">
            ${safe[1].toLocaleString()}
          </span>
        </span>
      </div>
    </div>
  );
}

export { MIN as SALARY_MIN, MAX as SALARY_MAX, STEP as SALARY_STEP };
