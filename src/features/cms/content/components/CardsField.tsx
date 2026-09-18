"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  DEFAULT_CARD_ICON,
  ICON_LIBRARY,
  ICON_OPTIONS,
} from "../schema/iconLibrary";
import type { CardItem } from "../schema/pageContentSchema";

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15";

/**
 * Editor for a "cards" field: an ordered list of {icon, title, description}
 * cards (stored as JSON via `serializeCards`/`parseCards`). Used for the Home
 * page's Overview highlight cards and Feature cards.
 */
export default function CardsField({
  label,
  help,
  cards,
  isDefault,
  onChange,
  onResetToDefault,
}: {
  label: string;
  help?: string;
  cards: CardItem[];
  isDefault: boolean;
  onChange: (updater: (cards: CardItem[]) => CardItem[]) => void;
  onResetToDefault: () => void;
}) {
  const move = (index: number, delta: number) =>
    onChange((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const updateCard = (index: number, patch: Partial<CardItem>) =>
    onChange((list) =>
      list.map((card, i) => (i === index ? { ...card, ...patch } : card)),
    );

  const removeCard = (index: number) =>
    onChange((list) => list.filter((_, i) => i !== index));

  const addCard = () =>
    onChange((list) => [
      ...list,
      { icon: DEFAULT_CARD_ICON, title: "", description: "" },
    ]);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
          {label}
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          {cards.length} {cards.length === 1 ? "card" : "cards"}
        </span>
        {isDefault && (
          <span className="inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            Default
          </span>
        )}
        {!isDefault && (
          <button
            type="button"
            onClick={onResetToDefault}
            className="text-[10px] font-semibold text-slate-500 transition hover:text-cyan-700 dark:text-slate-400 dark:hover:text-cyan-300"
          >
            Reset to default
          </button>
        )}
      </div>

      <div className="space-y-3">
        {cards.map((card, index) => (
          <div
            key={index}
            className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950"
          >
            <div className="flex items-start gap-2">
              <IconPicker
                value={card.icon}
                onChange={(icon) => updateCard(index, { icon })}
              />
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  value={card.title}
                  placeholder="Card title"
                  onChange={(event) =>
                    updateCard(index, { title: event.target.value })
                  }
                  className={INPUT_CLASS}
                />
                <textarea
                  value={card.description}
                  placeholder="Card description"
                  rows={2}
                  onChange={(event) =>
                    updateCard(index, { description: event.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex shrink-0 flex-col gap-1">
                <button
                  type="button"
                  aria-label={`Move card ${index + 1} earlier`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Move card ${index + 1} later`}
                  disabled={index === cards.length - 1}
                  onClick={() => move(index, 1)}
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove card ${index + 1}`}
                  onClick={() => removeCard(index)}
                  className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={addCard}
        className="mt-3 inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-2.5 text-sm font-medium text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50 dark:border-slate-700 dark:text-cyan-300 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/25"
      >
        <Plus className="h-4 w-4" />
        Add card
      </button>

      {help && (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {help}
        </p>
      )}
    </div>
  );
}

/** Icon swatch button that opens a small grid to pick a `lucide-react` icon by name. */
function IconPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (icon: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const Icon = ICON_LIBRARY[value] ?? ICON_LIBRARY[DEFAULT_CARD_ICON];

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-label="Choose icon"
        onClick={() => setOpen((current) => !current)}
        className="flex h-10 w-10 items-center justify-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition hover:border-cyan-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
      >
        <Icon className="h-4.5 w-4.5" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 grid w-56 grid-cols-6 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
          {ICON_OPTIONS.map(({ value: name, icon: OptionIcon }) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              title={name}
              onClick={() => {
                onChange(name);
                setOpen(false);
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-cyan-50 dark:hover:bg-cyan-950/30 ${
                name === value
                  ? "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <OptionIcon className="h-4 w-4" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
