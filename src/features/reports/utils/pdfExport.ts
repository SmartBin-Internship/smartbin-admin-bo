import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  PlatformStats,
  ReportKpis,
  DistrictStat,
  OwnerAnalytics,
  DeviceUsage,
  PlatformPerformance,
} from "../types";

export interface PDFExportData {
  timeRange: string;
  district: string;
  kpis: ReportKpis | null;
  platformStats: PlatformStats | null;
  districts: DistrictStat[];
  owners: OwnerAnalytics | null;
  deviceUsage: DeviceUsage | null;
  performance: PlatformPerformance | null;
}

export function generatePlatformAnalyticsPDF(data: PDFExportData) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const timestamp = new Date().toLocaleString();
  const dateRangeLabel = data.timeRange.toUpperCase();
  const districtLabel =
    data.district === "all" ? "All Districts" : data.district;

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 210, 32, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("SMARTBIN PLATFORM ANALYTICS REPORT", 14, 16);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text(
    `Generated: ${timestamp}  |  Range: ${dateRangeLabel}  |  District: ${districtLabel}`,
    14,
    25,
  );

  let currentY = 40;

  // 1. Executive KPIs Table
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text("1. Executive Performance & Operations Summary", 14, currentY);
  currentY += 4;

  const kpis = data.kpis;
  const stats = data.platformStats;

  const totalWasteText =
    kpis?.wasteCollected ||
    (stats?.wasteAndOperations?.totalWasteTons !== undefined
      ? `${stats.wasteAndOperations.totalWasteTons} Tons`
      : "N/A");
  const wasteTrendText =
    kpis?.wasteTrend ||
    (stats?.wasteAndOperations?.wasteTrendPct !== undefined
      ? `${stats.wasteAndOperations.wasteTrendPct}% vs last period`
      : "N/A");

  const tripsCount =
    kpis?.collectionsDone !== undefined
      ? `${kpis.collectionsDone} trips`
      : stats?.wasteAndOperations?.collectionTrips !== undefined
        ? `${stats.wasteAndOperations.collectionTrips} trips`
        : "N/A";
  const tripsTrendText =
    kpis?.collectionsTrend ||
    (stats?.wasteAndOperations?.tripsTrendPct !== undefined
      ? `${stats.wasteAndOperations.tripsTrendPct}% vs last period`
      : "N/A");

  const overflowsCount =
    kpis?.overflowPrevented !== undefined
      ? `${kpis.overflowPrevented} incidents`
      : stats?.wasteAndOperations?.overflowsPrevented !== undefined
        ? `${stats.wasteAndOperations.overflowsPrevented} incidents`
        : "N/A";
  const overflowsTrendText =
    kpis?.overflowTrend ||
    (stats?.wasteAndOperations?.overflowsTrendPct !== undefined
      ? `${stats.wasteAndOperations.overflowsTrendPct}% efficiency`
      : "N/A");

  const mttrText =
    kpis?.avgPickupTime ||
    (stats?.wasteAndOperations?.avgResponseTimeMins !== undefined
      ? `${stats.wasteAndOperations.avgResponseTimeMins} mins`
      : "N/A");
  const mttrDiffText =
    kpis?.pickupTrend ||
    (stats?.wasteAndOperations?.responseDiffMins !== undefined
      ? `${stats.wasteAndOperations.responseDiffMins} mins diff`
      : "N/A");

  const binsHealthText =
    stats?.smartBins?.total !== undefined
      ? `${stats.smartBins.total} Deployed`
      : "N/A";
  const binsBreakdownText = stats?.smartBins
    ? `Available: ${stats.smartBins.available}, Warning: ${stats.smartBins.warning}, Full: ${stats.smartBins.full}, Offline: ${stats.smartBins.offline}`
    : "Data unavailable";

  const gatewaysText =
    stats?.gateways?.online !== undefined &&
    stats?.gateways?.total !== undefined
      ? `${stats.gateways.online} / ${stats.gateways.total} Online`
      : "N/A";
  const gatewaysUptimeText =
    stats?.gateways?.onlineRatePct !== undefined
      ? `${stats.gateways.onlineRatePct}% Uptime`
      : "N/A";

  const kpiRows = [
    ["Total Waste Collected", totalWasteText, wasteTrendText],
    ["Collection Trips", tripsCount, tripsTrendText],
    ["Overflows Prevented", overflowsCount, overflowsTrendText],
    ["Mean Time to Resolve (MTTR)", mttrText, mttrDiffText],
    ["SmartBins Fleet Health", binsHealthText, binsBreakdownText],
    ["LoRa Gateways", gatewaysText, gatewaysUptimeText],
  ];

  autoTable(doc, {
    startY: currentY,
    head: [["Metric Category", "Current Value", "Trend / Benchmark"]],
    body: kpiRows,
    theme: "striped",
    headStyles: {
      fillColor: [30, 64, 175],
      textColor: 255,
      fontSize: 9,
      fontStyle: "bold",
    },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    margin: { left: 14, right: 14 },
  });

  currentY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY + 10;

  // 2. District Analytics Table
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text("2. District Level Analytics & Deployment", 14, currentY);
  currentY += 4;

  const districtRows = (data.districts || []).map((d) => [
    d.district,
    d.totalBins.toString(),
    `${d.avgFillLevel}%`,
    d.status,
    d.topWasteType,
    (d.totalPickups ?? 0).toString(),
  ]);

  autoTable(doc, {
    startY: currentY,
    head: [
      [
        "District / Location",
        "Total Bins",
        "Avg Fill",
        "Status",
        "Top Category",
        "Pickups",
      ],
    ],
    body:
      districtRows.length > 0
        ? districtRows
        : [["No district records available", "-", "-", "-", "-", "-"]],
    theme: "grid",
    headStyles: {
      fillColor: [51, 65, 85],
      textColor: 255,
      fontSize: 8,
      fontStyle: "bold",
    },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    margin: { left: 14, right: 14 },
  });

  currentY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY + 10;

  // Check page break if needed
  if (currentY > 230) {
    doc.addPage();
    currentY = 20;
  }

  // 3. Top Owners Summary
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text("3. Top Enterprise Owner Statistics", 14, currentY);
  currentY += 4;

  const ownerRows = (data.owners?.owners || [])
    .slice(0, 8)
    .map((o) => [
      o.name,
      o.location,
      `${o.totalBins} (${o.onlineBins} online)`,
      `${o.avgFillLevelPct}%`,
      `${o.totalWasteTons} Tons`,
      o.totalPickups.toString(),
      o.isActive ? "Active" : "Inactive",
    ]);

  autoTable(doc, {
    startY: currentY,
    head: [
      [
        "Owner Name",
        "Location",
        "Bins Managed",
        "Avg Fill",
        "Waste (Tons)",
        "Pickups",
        "Status",
      ],
    ],
    body:
      ownerRows.length > 0
        ? ownerRows
        : [
            [
              "No enterprise owner records available",
              "-",
              "-",
              "-",
              "-",
              "-",
              "-",
            ],
          ],
    theme: "striped",
    headStyles: {
      fillColor: [79, 70, 229],
      textColor: 255,
      fontSize: 8,
      fontStyle: "bold",
    },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    margin: { left: 14, right: 14 },
  });

  // Footer on all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text(
      `SmartBin Platform Analytics - Confidential Report - Page ${i} of ${pageCount}`,
      14,
      290,
    );
  }

  // Save the PDF
  const filename = `smartbin-analytics-report-${data.timeRange}-${Date.now()}.pdf`;
  doc.save(filename);
}
