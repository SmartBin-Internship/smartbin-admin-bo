import {
  DashboardStats,
  MapBin,
  DashboardAlert,
} from "../services/dashboard.service";

/**
 * Downloads raw text content as a file in the browser
 */
function downloadFile(content: string, fileName: string, contentType: string) {
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Formats a Date range and location/district/gateway label for report headers
 */
export function getFilterLabel(
  dateRange: string,
  regionOrDistrict: string = "all",
  gatewayLabel?: string,
): { dateLabel: string; regionLabel: string } {
  let dateLabel = "Today (24h)";
  if (dateRange === "7d") dateLabel = "Last 7 Days";
  if (dateRange === "30d") dateLabel = "Last 30 Days";

  let regionLabel =
    regionOrDistrict === "all" || !regionOrDistrict
      ? "All Districts"
      : regionOrDistrict;

  if (gatewayLabel && gatewayLabel !== "all") {
    regionLabel = `${regionLabel} (Gateway: ${gatewayLabel})`;
  }

  return { dateLabel, regionLabel };
}

/**
 * Export Telemetry Data as CSV
 */
export function exportTelemetryCSV(
  bins: MapBin[],
  stats: DashboardStats | null,
  dateRange: string = "7d",
  regionOrDistrict: string = "all",
  gatewayLabel?: string,
) {
  const { dateLabel, regionLabel } = getFilterLabel(
    dateRange,
    regionOrDistrict,
    gatewayLabel,
  );
  const generatedAt = new Date().toLocaleString();

  let csvContent = `SMARTBIN IOT TELEMETRY REPORT\n`;
  csvContent += `Generated At,${generatedAt}\n`;
  csvContent += `Date Range,${dateLabel}\n`;
  csvContent += `District/Gateway,${regionLabel}\n\n`;

  // Summary Metrics Section
  csvContent += `TELEMETRY SUMMARY METRICS\n`;
  csvContent += `Total Bins,${stats?.totalBins ?? bins.length}\n`;
  csvContent += `Online Bins,${stats?.onlineCount ?? 0}\n`;
  csvContent += `Offline Bins,${stats?.offlineCount ?? 0}\n`;
  csvContent += `Available Bins,${stats?.availableCount ?? 0}\n`;
  csvContent += `Warning Bins,${stats?.warningCount ?? 0}\n`;
  csvContent += `Full Bins,${stats?.fullCount ?? 0}\n`;
  csvContent += `Network Uptime,${stats?.systemUptime ?? "N/A"}\n`;
  csvContent += `Signal Avg,${stats?.signalAvg ?? "N/A"}\n\n`;

  // Detailed Bins Table
  csvContent += `BIN ID,DEVICE EUI,BIN NAME,LOCATION,STATUS,FILL LEVEL (%),BATTERY (%),LAST RECORDED\n`;

  bins.forEach((b) => {
    const fill = b.fillLevelPct !== null ? `${b.fillLevelPct}%` : "N/A";
    const battery = b.batteryPct !== null ? `${b.batteryPct}%` : "N/A";
    const recorded = b.recordedAt
      ? new Date(b.recordedAt).toLocaleString()
      : "N/A";

    const idEscaped = sanitizeCsvCell(b.id);
    const euiEscaped = sanitizeCsvCell(b.deviceEui);
    const nameEscaped = sanitizeCsvCell(b.name);
    const locEscaped = sanitizeCsvCell(b.locationName);
    const statusEscaped = sanitizeCsvCell(b.status);

    csvContent += `${idEscaped},${euiEscaped},${nameEscaped},${locEscaped},${statusEscaped},"${fill}","${battery}","${recorded}"\n`;
  });

  const filename = `SmartBin_Telemetry_Summary_${dateRange}_${Date.now()}.csv`;
  downloadFile(csvContent, filename, "text/csv;charset=utf-8;");
}

/**
 * Sanitizes cell values to prevent CSV Formula Injection in spreadsheet software
 */
function sanitizeCsvCell(value: string | null | undefined): string {
  if (!value) return '""';
  const str = String(value);
  // Prepend single quote if string starts with formula trigger characters
  const safeStr = /^[=+@\t\r-]/.test(str) ? `'${str}` : str;
  // Escape inner double quotes for standard CSV compliance
  return `"${safeStr.replace(/"/g, '""')}"`;
}

/**
 * Export Alert History as CSV
 */
export function exportAlertsCSV(
  alerts: DashboardAlert[],
  dateRange: string = "7d",
  region: string = "all",
) {
  const { dateLabel, regionLabel } = getFilterLabel(dateRange, region);
  const generatedAt = new Date().toLocaleString();

  let csvContent = `SMARTBIN ACTIVE ALERTS & INCIDENT REPORT\n`;
  csvContent += `Generated At,${generatedAt}\n`;
  csvContent += `Date Range,${dateLabel}\n`;
  csvContent += `Region/Station,${regionLabel}\n`;
  csvContent += `Total Alerts,${alerts.length}\n\n`;

  csvContent += `ALERT ID,BIN ID,BIN NAME,LOCATION,TYPE/SEVERITY,TRIGGERED TIME,MESSAGE\n`;

  alerts.forEach((a) => {
    const triggered = new Date(a.triggeredAt).toLocaleString();

    const idEscaped = sanitizeCsvCell(a.id);
    const binIdEscaped = sanitizeCsvCell(a.binId);
    const binNameEscaped = sanitizeCsvCell(a.binName);
    const locEscaped = sanitizeCsvCell(a.locationName);
    const typeEscaped = sanitizeCsvCell(a.type);
    const msgEscaped = sanitizeCsvCell(a.message);

    csvContent += `${idEscaped},${binIdEscaped},${binNameEscaped},${locEscaped},${typeEscaped},"${triggered}",${msgEscaped}\n`;
  });

  const filename = `SmartBin_Alert_History_${dateRange}_${Date.now()}.csv`;
  downloadFile(csvContent, filename, "text/csv;charset=utf-8;");
}

/**
 * Escapes unsafe HTML characters to prevent DOM-based XSS when string-interpolating into HTML templates
 */
export function escapeHtml(str: string | null | undefined): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Generate formatted HTML report for PDF export / print preview
 */
function openPrintWindow(title: string, bodyContent: string) {
  const printWindow = window.open("", "_blank", "width=900,height=800");
  if (!printWindow) {
    alert("Please allow popups to export PDF reports.");
    return;
  }

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${escapeHtml(title)}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: 'Inter', system-ui, -apple-system, sans-serif;
            color: #0f172a;
            background: #fff;
            padding: 32px;
            line-height: 1.5;
            font-size: 13px;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 2px solid #e2e8f0;
            padding-bottom: 20px;
            margin-bottom: 24px;
          }
          .logo-title {
            display: flex;
            align-items: center;
            gap: 12px;
          }
          .logo-badge {
            background: #0284c7;
            color: white;
            font-weight: 700;
            padding: 6px 12px;
            border-radius: 8px;
            font-size: 14px;
            letter-spacing: 0.5px;
          }
          .title { font-size: 22px; font-weight: 700; color: #0f172a; }
          .subtitle { font-size: 12px; color: #64748b; margin-top: 2px; }
          .meta-info { text-align: right; font-size: 11px; color: #64748b; }
          .meta-info strong { color: #0f172a; }
          .filters-summary {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 12px 16px;
            margin-bottom: 24px;
            display: flex;
            gap: 24px;
            font-size: 12px;
          }
          .filter-pill { display: flex; align-items: center; gap: 6px; }
          .filter-label { color: #64748b; font-weight: 500; }
          .filter-val { font-weight: 600; color: #0284c7; }
          .metrics-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 12px;
            margin-bottom: 24px;
          }
          .card {
            border: 1px solid #e2e8f0;
            background: #f8fafc;
            border-radius: 10px;
            padding: 14px;
          }
          .card-label { font-size: 10px; font-weight: 600; text-transform: uppercase; color: #64748b; tracking: 0.5px; }
          .card-value { font-size: 20px; font-weight: 700; color: #0f172a; margin-top: 4px; }
          .table-title { font-size: 15px; font-weight: 700; margin-bottom: 12px; color: #0f172a; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
          th {
            background: #f1f5f9;
            color: #475569;
            text-align: left;
            padding: 8px 12px;
            font-weight: 600;
            border-bottom: 1px solid #cbd5e1;
            text-transform: uppercase;
            font-size: 10px;
          }
          td { padding: 9px 12px; border-bottom: 1px solid #e2e8f0; color: #334155; }
          tr:nth-child(even) { background: #fafafa; }
          .status-badge {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 9999px;
            font-weight: 600;
            font-size: 10px;
            text-transform: capitalize;
          }
          .status-available { background: #dcfce7; color: #15803d; }
          .status-warning { background: #fef3c7; color: #b45309; }
          .status-full { background: #ffe4e6; color: #be123c; }
          .status-offline { background: #f1f5f9; color: #475569; }
          .footer {
            margin-top: 32px;
            padding-top: 16px;
            border-top: 1px solid #e2e8f0;
            display: flex;
            justify-content: space-between;
            font-size: 10px;
            color: #94a3b8;
          }
          @media print {
            body { padding: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="no-print" style="text-align: right; margin-bottom: 16px;">
          <button onclick="window.print()" style="background:#0284c7; color:white; border:none; padding:8px 16px; border-radius:6px; font-weight:600; cursor:pointer;">
            Print / Save as PDF
          </button>
        </div>
        ${bodyContent}
      </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
  setTimeout(() => {
    printWindow.print();
  }, 400);
}

/**
 * Export Telemetry Summary as PDF Report
 */
export function exportTelemetryPDF(
  bins: MapBin[],
  stats: DashboardStats | null,
  dateRange: string = "7d",
  regionOrDistrict: string = "all",
  gatewayLabel?: string,
) {
  const { dateLabel, regionLabel } = getFilterLabel(
    dateRange,
    regionOrDistrict,
    gatewayLabel,
  );
  const generatedAt = new Date().toLocaleString();

  const totalBins = stats?.totalBins ?? bins.length;
  const onlineCount =
    stats?.onlineCount ?? bins.filter((b) => b.status !== "offline").length;
  const offlineCount =
    stats?.offlineCount ?? bins.filter((b) => b.status === "offline").length;
  const fullCount =
    stats?.fullCount ?? bins.filter((b) => b.status === "full").length;

  const rows = bins
    .map(
      (b) => `
    <tr>
      <td><strong>${escapeHtml(b.name)}</strong></td>
      <td>${escapeHtml(b.deviceEui)}</td>
      <td>${escapeHtml(b.locationName)}</td>
      <td>
        <span class="status-badge status-${escapeHtml(b.status)}">${escapeHtml(b.status)}</span>
      </td>
      <td>${b.fillLevelPct !== null ? `${b.fillLevelPct}%` : "N/A"}</td>
      <td>${b.batteryPct !== null ? `${b.batteryPct}%` : "N/A"}</td>
      <td>${b.recordedAt ? escapeHtml(new Date(b.recordedAt).toLocaleString()) : "N/A"}</td>
    </tr>
  `,
    )
    .join("");

  const bodyContent = `
    <div class="header">
      <div class="logo-title">
        <div class="logo-badge">SMARTBIN</div>
        <div>
          <h1 class="title">Telemetry Executive Summary</h1>
          <p class="subtitle">SmartBin IoT Infrastructure Operations Report</p>
        </div>
      </div>
      <div class="meta-info">
        <p>Report Date: <strong>${escapeHtml(generatedAt)}</strong></p>
        <p>Scope: <strong>Global Operations</strong></p>
      </div>
    </div>

    <div class="filters-summary">
      <div class="filter-pill">
        <span class="filter-label">Timeframe:</span>
        <span class="filter-val">${escapeHtml(dateLabel)}</span>
      </div>
      <div class="filter-pill">
        <span class="filter-label">Location Filter:</span>
        <span class="filter-val">${escapeHtml(regionLabel)}</span>
      </div>
      <div class="filter-pill">
        <span class="filter-label">Total Devices Matched:</span>
        <span class="filter-val">${bins.length}</span>
      </div>
    </div>

    <div class="metrics-grid">
      <div class="card">
        <div class="card-label">Total SmartBins</div>
        <div class="card-value">${totalBins}</div>
      </div>
      <div class="card">
        <div class="card-label">Online Status</div>
        <div class="card-value">${onlineCount} / ${totalBins}</div>
      </div>
      <div class="card">
        <div class="card-label">Offline Devices</div>
        <div class="card-value">${offlineCount}</div>
      </div>
      <div class="card">
        <div class="card-label">Capacity Alerts (Full)</div>
        <div class="card-value">${fullCount}</div>
      </div>
    </div>

    <h2 class="table-title">SmartBin Telemetry & Network Inventory</h2>
    <table>
      <thead>
        <tr>
          <th>Bin Name</th>
          <th>Device EUI</th>
          <th>Location / Region</th>
          <th>Status</th>
          <th>Fill Level</th>
          <th>Battery</th>
          <th>Last Recorded</th>
        </tr>
      </thead>
      <tbody>
        ${rows || '<tr><td colspan="7" style="text-align:center;">No telemetry data available</td></tr>'}
      </tbody>
    </table>

    <div class="footer">
      <span>SmartBin Admin BO &bull; Confidential Telemetry Report</span>
      <span>Page 1 of 1</span>
    </div>
  `;

  openPrintWindow(
    `SmartBin Telemetry Summary Report - ${escapeHtml(dateLabel)}`,
    bodyContent,
  );
}

/**
 * Export Alerts History as PDF Report
 */
export function exportAlertsPDF(
  alerts: DashboardAlert[],
  dateRange: string = "7d",
  region: string = "all",
) {
  const { dateLabel, regionLabel } = getFilterLabel(dateRange, region);
  const generatedAt = new Date().toLocaleString();

  const criticalCount = alerts.filter(
    (a) => a.type.includes("full") || a.type.includes("offline"),
  ).length;
  const warningCount = alerts.length - criticalCount;

  const rows = alerts
    .map(
      (a) => `
    <tr>
      <td><strong>${escapeHtml(a.binName)}</strong></td>
      <td>${escapeHtml(a.locationName)}</td>
      <td>
        <span class="status-badge ${a.type.includes("full") || a.type.includes("offline") ? "status-full" : "status-warning"}">
          ${escapeHtml(a.type.replace(/_/g, " ").toUpperCase())}
        </span>
      </td>
      <td>${escapeHtml(a.message)}</td>
      <td>${escapeHtml(new Date(a.triggeredAt).toLocaleString())}</td>
    </tr>
  `,
    )
    .join("");

  const bodyContent = `
    <div class="header">
      <div class="logo-title">
        <div class="logo-badge" style="background:#e11d48;">ALERTS</div>
        <div>
          <h1 class="title">SmartBin Incident & Alert History</h1>
          <p class="subtitle">Active Warnings, Full Capacity Notifications, and Disconnections</p>
        </div>
      </div>
      <div class="meta-info">
        <p>Report Date: <strong>${escapeHtml(generatedAt)}</strong></p>
        <p>Scope: <strong>System Incidents</strong></p>
      </div>
    </div>

    <div class="filters-summary">
      <div class="filter-pill">
        <span class="filter-label">Timeframe:</span>
        <span class="filter-val">${escapeHtml(dateLabel)}</span>
      </div>
      <div class="filter-pill">
        <span class="filter-label">Region/Station:</span>
        <span class="filter-val">${escapeHtml(regionLabel)}</span>
      </div>
      <div class="filter-pill">
        <span class="filter-label">Alert Count:</span>
        <span class="filter-val">${alerts.length}</span>
      </div>
    </div>

    <div class="metrics-grid">
      <div class="card">
        <div class="card-label">Total Active Alerts</div>
        <div class="card-value">${alerts.length}</div>
      </div>
      <div class="card">
        <div class="card-label">Critical / Full Alerts</div>
        <div class="card-value">${criticalCount}</div>
      </div>
      <div class="card">
        <div class="card-label">Warning Notifications</div>
        <div class="card-value">${warningCount}</div>
      </div>
      <div class="card">
        <div class="card-label">Resolution Status</div>
        <div class="card-value" style="font-size:14px; font-weight:600; color:#e11d48;">Requires Action</div>
      </div>
    </div>

    <h2 class="table-title">Detailed Incident Log</h2>
    <table>
      <thead>
        <tr>
          <th>Bin Name</th>
          <th>Location / Region</th>
          <th>Type / Severity</th>
          <th>Alert Description</th>
          <th>Triggered Time</th>
        </tr>
      </thead>
      <tbody>
        ${rows || '<tr><td colspan="5" style="text-align:center;">No active alerts matching filter criteria</td></tr>'}
      </tbody>
    </table>

    <div class="footer">
      <span>SmartBin Admin BO &bull; Confidential Incident Log</span>
      <span>Page 1 of 1</span>
    </div>
  `;

  openPrintWindow(
    `SmartBin Alert History Report - ${escapeHtml(dateLabel)}`,
    bodyContent,
  );
}

// User management export utilities (re-exported for backward compatibility)
export type { UserExportRecord } from "./userExport.utils";
export {
  exportUsersToCSV,
  exportUsersToPDF,
  exportToCSV,
  exportToPDF,
} from "./userExport.utils";
