"use client";

import * as React from "react";
import { format } from "date-fns";
import type { DateRange, Matcher } from "react-day-picker";
import { Calendar as CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type DatePickerSingleProps = {
  mode?: "single";
  value?: Date;
  onChange?: (date: Date | undefined) => void;
};

type DatePickerRangeProps = {
  mode: "range";
  value?: DateRange;
  onChange?: (range: DateRange | undefined) => void;
};

export type DatePickerProps = {
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  /** Disable specific dates (e.g. weekends, booked days) */
  disabledDates?: Matcher | Matcher[];
} & (DatePickerSingleProps | DatePickerRangeProps);

export function DatePicker(props: DatePickerProps) {
  const { placeholder, disabled, id, className, disabledDates } = props;

  const singlePlaceholder = placeholder ?? "Pick a date";
  const rangePlaceholder = placeholder ?? "Pick a date range";

  if (props.mode === "range") {
    const { value, onChange } = props;
    return (
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            isDisabled={disabled}
            className={cn(
              "h-9 w-full items-center gap-2 justify-start text-left font-normal",
              !value?.from && "text-muted-foreground",
              className
            )}
          >
            <CalendarIcon className="size-4 shrink-0 text-gray-400" aria-hidden />
            {value?.from ? (
              value.to ? (
                <>
                  {format(value.from, "LLL d, y")} –{" "}
                  {format(value.to, "LLL d, y")}
                </>
              ) : (
                format(value.from, "LLL d, y")
              )
            ) : (
              <span>{rangePlaceholder}</span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="range"
            selected={value}
            onSelect={onChange}
            disabled={disabledDates}
            numberOfMonths={2}
            initialFocus
          />
        </PopoverContent>
      </Popover>
    );
  }

  const { value, onChange } = props;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          isDisabled={disabled}
          className={cn(
            "h-9 w-full items-center gap-2 justify-start text-left font-normal",
            !value && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="size-4 shrink-0 text-gray-400" aria-hidden />
          {value ? format(value, "PPP") : <span>{singlePlaceholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          onSelect={onChange}
          disabled={disabledDates}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}

/** Controlled by `yyyy-MM-dd` string (empty string = cleared). */
export function DatePickerString(
  props: {
    value: string;
    onChange: (next: string) => void;
    id?: string;
    placeholder?: string;
    disabled?: boolean;
    className?: string;
    disabledDates?: Matcher | Matcher[];
  }
) {
  const { value, onChange, ...rest } = props;
  const parsed = React.useMemo(() => {
    if (!value?.trim()) return undefined;
    const d = new Date(`${value}T12:00:00`);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }, [value]);

  return (
    <DatePicker
      {...rest}
      value={parsed}
      onChange={(d) => onChange(d ? format(d, "yyyy-MM-dd") : "")}
    />
  );
}
