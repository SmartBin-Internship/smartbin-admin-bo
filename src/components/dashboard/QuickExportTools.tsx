"use client";

import { useState } from "react";
import {
  Download,
  FileSpreadsheet,
  FileText,
  ChevronDown,
  Check,
} from "lucide-react";
import {
  MapBin,
  DashboardStats,
  DashboardAlert,
} from "../../services/dashboard.service";
import {
  exportTelemetryCSV,
  exportTelemetryPDF,
} from "../../utils/export.utils";

interface QuickExportToolsProps {
  bins: MapBin[];
  stats: DashboardStats | null;
  alerts: DashboardAlert[];
  dateRange: string;
  selectedDistrict?: string;
  selectedGateway?: string;
  gatewayName?: string;
  selectedRegion?: string;
}

export default function QuickExportTools({
  bins,
  stats,
  dateRange,
  selectedDistrict,
  selectedGateway,
  gatewayName,
  selectedRegion,
}: QuickExportToolsProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const activeDistrict = selectedDistrict || selectedRegion || "all";
  const activeGateway =
    gatewayName || (selectedGateway !== "all" ? selectedGateway : undefined);

  const triggerNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  const handleExportTelemetryCSV = () => {
    exportTelemetryCSV(bins, stats, dateRange, activeDistrict, activeGateway);
    triggerNotification("Downloaded Telemetry CSV Summary");
    setDropdownOpen(false);
  };

  const handleExportTelemetryPDF = () => {
    exportTelemetryPDF(bins, stats, dateRange, activeDistrict, activeGateway);
    triggerNotification("Generated Telemetry PDF Report");
    setDropdownOpen(false);
  };

  return (
    <div className="relative inline-block text-left">
      {/* EXPORT ACTION BUTTON */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className={`flex h-11 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700/80 ${
            dropdownOpen
              ? "ring-2 ring-zinc-400/20 border-zinc-400 dark:border-zinc-600"
              : ""
          }`}
        >
          <Download className="h-4 w-4 text-zinc-600 dark:text-zinc-400" />
          <span>Export Reports</span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-200 ${dropdownOpen ? "rotate-180 text-zinc-700 dark:text-zinc-300" : ""}`}
          />
        </button>

        {/* DROPDOWN MENU BOX */}
        {dropdownOpen && (
          <>
            {/* Overlay background to close menu */}
            <div
              className="fixed inset-0 z-20"
              onClick={() => setDropdownOpen(false)}
            />

            <div className="absolute right-0 z-30 mt-2 w-64 origin-top-right rounded-2xl border border-zinc-200/90 bg-white/95 p-1.5 shadow-xl shadow-zinc-900/10 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95 animate-in fade-in-0 zoom-in-95 duration-150">
              <div className="space-y-1">
                {/* Option 1: Telemetry CSV */}
                <button
                  type="button"
                  onClick={handleExportTelemetryCSV}
                  className="group flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700 transition-transform group-hover:scale-105 dark:bg-zinc-800 dark:text-zinc-300">
                    <FileSpreadsheet className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                      Telemetry CSV
                    </p>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                      Spreadsheet table of active SmartBins
                    </p>
                  </div>
                </button>

                <div className="h-px bg-zinc-100 dark:bg-zinc-800/60 my-1 mx-1" />

                {/* Option 2: Telemetry PDF */}
                <button
                  type="button"
                  onClick={handleExportTelemetryPDF}
                  className="group flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 transition-transform group-hover:scale-105 dark:bg-rose-950/40 dark:text-rose-400">
                    <FileText className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                      Telemetry PDF
                    </p>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                      Formatted executive printable PDF
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-2xl bg-zinc-900 px-4 py-3 text-xs font-semibold text-white shadow-2xl dark:bg-zinc-100 dark:text-zinc-900 animate-in fade-in slide-in-from-bottom-2">
          <Check className="h-4 w-4 text-emerald-400 dark:text-emerald-600" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
