/**
 * User Accounts Export Utilities (CSV & On-Demand Dynamic PDF)
 *
 * NOTE: PDF generation libraries (`jspdf` and `jspdf-autotable`) are loaded
 * dynamically inside `exportUsersToPDF` to prevent adding large PDF libraries
 * to the initial bundle or shared utility dependency graphs.
 */

export interface UserExportRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  status: string;
  location?: string;
  createdAt: string;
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
 * Utility function to convert user records array to CSV and trigger browser download.
 */
export function exportUsersToCSV(
  records: UserExportRecord[],
  filenamePrefix: string = "user-management",
) {
  const headers = [
    "ID",
    "First Name",
    "Last Name",
    "Email",
    "Phone",
    "Role",
    "Status",
    "Location / Zone",
    "Created Date",
  ];

  const rows = records.map((record) => {
    const nameParts = record.name.trim().split(/\s+/);
    const firstName = nameParts[0] || "";
    const lastName = nameParts.slice(1).join(" ") || "";

    return [
      record.id,
      firstName,
      lastName,
      record.email,
      record.phone || "",
      record.role.toUpperCase(),
      record.status,
      record.location || "",
      record.createdAt,
    ];
  });

  const csvContent = [
    headers.map(sanitizeCsvCell).join(","),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(",")),
  ].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const timestamp = new Date().toISOString().slice(0, 10);
  link.setAttribute("href", url);
  link.setAttribute("download", `${filenamePrefix}-${timestamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Utility function to generate structured PDF report using dynamically imported jsPDF & autoTable.
 */
export async function exportUsersToPDF(
  records: UserExportRecord[],
  counts: {
    total: number;
    owners: number;
    collectors: number;
    subAdmins?: number;
  },
  activeFilter: string = "all",
  autoSave: boolean = true,
) {
  const [jsPDFModule, autoTableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const jsPDF =
    (jsPDFModule as unknown as { jsPDF?: typeof jsPDFModule.default }).jsPDF ||
    jsPDFModule.default;
  const autoTable =
    autoTableModule.default ||
    (
      autoTableModule as unknown as {
        autoTable?: typeof autoTableModule.default;
      }
    ).autoTable;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  // 1. Header Banner
  doc.setFillColor(24, 24, 27); // Dark zinc background (#18181b)
  doc.rect(0, 0, 210, 32, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("User Accounts Management Report", 14, 14);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(200, 200, 200);
  const nowStr = new Date().toLocaleString();
  doc.text(
    `Generated: ${nowStr}  |  Filter: ${activeFilter.toUpperCase()} (${records.length} records)`,
    14,
    22,
  );

  // 2. KPI Summary Section
  doc.setFillColor(245, 245, 245);
  doc.rect(14, 38, 182, 16, "F");

  doc.setTextColor(50, 50, 50);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(`Total: ${counts.total}`, 18, 48);
  doc.setTextColor(109, 40, 217); // Violet for Sub-Admins
  doc.text(`Sub-Admins: ${counts.subAdmins ?? 0}`, 58, 48);
  doc.setTextColor(180, 100, 0); // Amber for Owners
  doc.text(`Owners: ${counts.owners}`, 110, 48);
  doc.setTextColor(16, 120, 80); // Emerald for Collectors
  doc.text(`Collectors: ${counts.collectors}`, 155, 48);

  // 3. Format Table Columns & Rows
  const tableHeaders = [
    [
      "Member Name",
      "Role",
      "Status",
      "Contact Details",
      "Zone / Location",
      "Created Date",
    ],
  ];

  const tableData = records.map((record) => [
    record.name,
    record.role.toUpperCase(),
    record.status,
    `${record.email}\n${record.phone || "N/A"}`,
    record.location || "N/A",
    record.createdAt,
  ]);

  // 4. Render Table with autoTable
  autoTable(doc, {
    startY: 60,
    margin: { left: 14, right: 14 },
    head: tableHeaders,
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: [39, 39, 42], // Zinc-800
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 9,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [30, 30, 30],
      cellPadding: 3,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 35, fontStyle: "bold" },
      1: { cellWidth: 22 },
      2: { cellWidth: 22 },
      3: { cellWidth: 50 },
      4: { cellWidth: 30 },
      5: { cellWidth: 23 },
    },
    didDrawPage: (data: { pageNumber: number }) => {
      // Footer page numbering
      const totalPages = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text(`Page ${data.pageNumber} of ${totalPages}`, 200 - 15, 287, {
        align: "right",
      });
    },
  });

  const timestamp = new Date().toISOString().slice(0, 10);
  if (autoSave) {
    doc.save(`user-management-report-${timestamp}.pdf`);
  }
  return doc;
}

// Backwards-compatible aliases
export { exportUsersToCSV as exportToCSV, exportUsersToPDF as exportToPDF };
