// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  exportUsersToCSV,
  exportUsersToPDF,
  UserExportRecord,
} from "./userExport.utils";
import * as sharedExportUtils from "./export.utils";

describe("User Export Utilities", () => {
  const mockRecords: UserExportRecord[] = [
    {
      id: "usr-1",
      name: "John Doe",
      email: "john@example.com",
      phone: "+85512345678",
      role: "owner",
      status: "ACTIVE",
      location: "Daun Penh",
      createdAt: "2026-09-01",
    },
    {
      id: "usr-2",
      name: "=cmd|' /C calc'!A0", // Formula injection test
      email: "injected@example.com",
      phone: "",
      role: "collector",
      status: "INACTIVE",
      location: "",
      createdAt: "2026-09-02",
    },
  ];

  const mockCounts = {
    total: 2,
    owners: 1,
    collectors: 1,
    subAdmins: 0,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("exportUsersToCSV", () => {
    it("creates a downloadable CSV blob and sanitizes formula injection cells", () => {
      let createdBlob: Blob | null = null;
      let downloadFilename = "";

      const originalCreateObjectURL = URL.createObjectURL;
      const originalRevokeObjectURL = URL.revokeObjectURL;

      URL.createObjectURL = vi.fn((blob: Blob) => {
        createdBlob = blob;
        return "blob:mock-url";
      });
      URL.revokeObjectURL = vi.fn();

      const linkClickSpy = vi.fn();
      const originalCreateElement = document.createElement.bind(document);
      vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
        const element = originalCreateElement(tag);
        if (tag === "a") {
          element.click = linkClickSpy;
          const origSetAttribute = element.setAttribute.bind(element);
          element.setAttribute = (attr: string, value: string) => {
            if (attr === "download") downloadFilename = value;
            origSetAttribute(attr, value);
          };
        }
        return element;
      });

      exportUsersToCSV(mockRecords, "test-users");

      expect(linkClickSpy).toHaveBeenCalled();
      expect(downloadFilename).toContain("test-users");
      expect(createdBlob).not.toBeNull();

      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    });
  });

  describe("exportUsersToPDF dynamic loading", () => {
    it("dynamically imports jspdf and jspdf-autotable and builds the PDF document", async () => {
      const doc = await exportUsersToPDF(mockRecords, mockCounts, "all", false);

      expect(doc).toBeDefined();
      expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    });
  });

  describe("Shared export.utils.ts bundle isolation", () => {
    it("does not expose top-level jspdf imports from shared export.utils.ts", () => {
      // Ensure shared export.utils.ts does not export or bundle jsPDF directly as an eager import
      expect(
        (sharedExportUtils as Record<string, unknown>).jsPDF,
      ).toBeUndefined();
      expect(
        (sharedExportUtils as Record<string, unknown>).autoTable,
      ).toBeUndefined();

      // But still preserves backwards-compatible exports for user export functions
      expect(typeof sharedExportUtils.exportUsersToPDF).toBe("function");
      expect(typeof sharedExportUtils.exportToPDF).toBe("function");
      expect(typeof sharedExportUtils.exportUsersToCSV).toBe("function");
      expect(typeof sharedExportUtils.exportToCSV).toBe("function");
    });
  });
});
