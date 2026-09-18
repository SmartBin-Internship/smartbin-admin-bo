"use client";

import React from "react";
import { ShieldCheck, Bell, Code2, Wrench, AlertTriangle } from "lucide-react";
import { SettingCategory } from "@/types/settings.types";
import { cn } from "@/lib/utils";

interface SettingsTabsProps {
  activeCategory: SettingCategory;
  onSelectCategory: (category: SettingCategory) => void;
  dirtyMap: Record<SettingCategory, boolean>;
  isMaintenanceModeActive?: boolean;
}

interface TabItem {
  id: SettingCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TABS: TabItem[] = [
  {
    id: "authentication",
    label: "Authentication & Security",
    icon: ShieldCheck,
  },
  {
    id: "notifications",
    label: "Notifications",
    icon: Bell,
  },
  {
    id: "api",
    label: "API Configuration",
    icon: Code2,
  },
  {
    id: "maintenance",
    label: "Maintenance Mode",
    icon: Wrench,
  },
];

export const SettingsTabs: React.FC<SettingsTabsProps> = ({
  activeCategory,
  onSelectCategory,
  dirtyMap,
  isMaintenanceModeActive,
}) => {
  return (
    <div className="border-b border-zinc-200 dark:border-zinc-800">
      <nav
        aria-label="Settings Categories"
        className="-mb-px flex space-x-2 sm:space-x-4 overflow-x-auto py-1 scrollbar-none"
      >
        {TABS.map((tab) => {
          const isActive = activeCategory === tab.id;
          const isDirty = dirtyMap[tab.id];
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectCategory(tab.id)}
              className={cn(
                "group relative inline-flex items-center gap-2 whitespace-nowrap border-b-2 py-3 px-3 sm:px-4 text-sm font-medium transition-all duration-150 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-500 rounded-t-lg",
                isActive
                  ? "border-blue-600 text-blue-600 dark:border-blue-500 dark:text-blue-400 bg-blue-50/40 dark:bg-blue-950/20"
                  : "border-transparent text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:text-zinc-200",
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0 transition-colors",
                  isActive
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-zinc-400 group-hover:text-zinc-600 dark:text-zinc-500 dark:group-hover:text-zinc-300",
                )}
              />
              <span>{tab.label}</span>

              {/* Maintenance mode active indicator */}
              {tab.id === "maintenance" && isMaintenanceModeActive && (
                <span className="flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                  <AlertTriangle className="h-2.5 w-2.5 text-amber-600 dark:text-amber-400 animate-pulse" />
                  ACTIVE
                </span>
              )}

              {/* Unsaved changes dirty badge */}
              {isDirty && (
                <span
                  title="Unsaved changes in this category"
                  className="inline-block h-2 w-2 rounded-full bg-amber-500 animate-pulse"
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
