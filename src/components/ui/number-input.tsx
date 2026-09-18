"use client";

import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface NumberInputProps {
  id?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  className?: string;
  error?: string;
  ariaLabel?: string;
}

export const NumberInput: React.FC<NumberInputProps> = ({
  id,
  value,
  onChange,
  min = 0,
  max = 100000,
  step = 1,
  unit,
  disabled = false,
  className,
  error,
  ariaLabel,
}) => {
  const [localStr, setLocalStr] = React.useState<string>(String(value));
  const [prevValue, setPrevValue] = React.useState<number>(value);

  if (value !== prevValue) {
    setPrevValue(value);
    setLocalStr(String(value));
  }

  const handleDecrement = () => {
    if (disabled) return;
    const next = Math.max(min, value - step);
    onChange(next);
  };

  const handleIncrement = () => {
    if (disabled) return;
    const next = Math.min(max, value + step);
    onChange(next);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setLocalStr(raw);
    const parsed = parseInt(raw, 10);
    if (!isNaN(parsed)) {
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    const parsed = parseInt(localStr, 10);
    if (isNaN(parsed)) {
      setLocalStr(String(value));
    } else {
      setLocalStr(String(parsed));
      onChange(parsed);
    }
  };

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center gap-1.5">
        <div className="relative flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20">
          <button
            type="button"
            onClick={handleDecrement}
            disabled={disabled || value <= min}
            aria-label={`Decrease ${ariaLabel || "value"}`}
            className="flex h-9 w-9 items-center justify-center rounded-l-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:pointer-events-none disabled:opacity-40 transition-colors"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>

          <input
            id={id}
            type="number"
            value={localStr}
            onChange={handleInputChange}
            onBlur={handleBlur}
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            aria-label={ariaLabel}
            className="h-9 w-20 text-center font-medium text-sm text-zinc-900 dark:text-zinc-100 bg-transparent focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-60 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />

          <button
            type="button"
            onClick={handleIncrement}
            disabled={disabled || value >= max}
            aria-label={`Increase ${ariaLabel || "value"}`}
            className="flex h-9 w-9 items-center justify-center rounded-r-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:pointer-events-none disabled:opacity-40 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {unit && (
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {unit}
          </span>
        )}
      </div>

      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
          {error}
        </p>
      )}
    </div>
  );
};
