export type AnalyticsTab =
  "platform-stats" | "device-usage" | "owners" | "performance";

export type DateRangePreset = "24h" | "7d" | "30d" | "90d" | "1y" | "custom";

export interface DateFilterState {
  preset: DateRangePreset;
  startDate?: string;
  endDate?: string;
  district?: string;
}

export * from "@/services/report.service";
