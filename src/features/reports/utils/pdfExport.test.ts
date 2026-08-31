// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { generatePlatformAnalyticsPDF } from "./pdfExport";
import autoTable from "jspdf-autotable";

vi.mock("jspdf", () => {
  class MockDoc {
    setFillColor = vi.fn();
    rect = vi.fn();
    setTextColor = vi.fn();
    setFontSize = vi.fn();
    setFont = vi.fn();
    text = vi.fn();
    addPage = vi.fn();
    getNumberOfPages = vi.fn().mockReturnValue(1);
    setPage = vi.fn();
    save = vi.fn();
  }
  return { default: MockDoc };
});

vi.mock("jspdf-autotable", () => {
  return {
    default: vi.fn((doc: { lastAutoTable?: { finalY: number } }) => {
      doc.lastAutoTable = { finalY: 100 };
    }),
  };
});

const emptySummary = {
  totalOwners: 0,
  activeOwners: 0,
  inactiveOwners: 0,
  totalBinsManaged: 0,
  avgBinsPerOwner: 0,
  totalWasteCollectedKg: 0,
  totalWasteCollectedTons: 0,
  avgWastePerOwnerTons: 0,
};

describe("generatePlatformAnalyticsPDF empty & missing data handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not insert fabricated records for empty districts or empty owners", () => {
    generatePlatformAnalyticsPDF({
      timeRange: "30d",
      district: "all",
      kpis: null,
      platformStats: null,
      districts: [],
      owners: { summary: emptySummary, owners: [] },
      deviceUsage: null,
      performance: null,
    });

    expect(autoTable).toHaveBeenCalledTimes(3);

    // Call 1: KPI Table
    const kpiCall = vi.mocked(autoTable).mock.calls[0][1];
    expect(kpiCall?.body).toBeDefined();
    // Verify no hardcoded 18.4 or 225
    const bodyStr = JSON.stringify(kpiCall?.body);
    expect(bodyStr).not.toContain("18.4 Tons");
    expect(bodyStr).not.toContain("225 Deployed");
    expect(bodyStr).toContain("N/A");

    // Call 2: District Table
    const districtCall = vi.mocked(autoTable).mock.calls[1][1];
    expect(districtCall?.body).toEqual([
      ["No district records available", "-", "-", "-", "-", "-"],
    ]);
    expect(JSON.stringify(districtCall?.body)).not.toContain(
      "Daun Penh, Phnom Penh",
    );
    expect(JSON.stringify(districtCall?.body)).not.toContain("142");

    // Call 3: Owners Table
    const ownerCall = vi.mocked(autoTable).mock.calls[2][1];
    expect(ownerCall?.body).toEqual([
      ["No enterprise owner records available", "-", "-", "-", "-", "-", "-"],
    ]);
    expect(JSON.stringify(ownerCall?.body)).not.toContain(
      "Phnom Penh Waste Co",
    );
    expect(JSON.stringify(ownerCall?.body)).not.toContain("12.4 Tons");
  });

  it("formats valid real records accurately when available", () => {
    generatePlatformAnalyticsPDF({
      timeRange: "7d",
      district: "Chamkarmon",
      kpis: {
        wasteCollected: "8.5 Tons",
        wasteTrend: "+4%",
        collectionsDone: 40,
        collectionsTrend: "+2%",
        overflowPrevented: 6,
        overflowTrend: "+10%",
        avgPickupTime: "15 mins",
        pickupTrend: "-3 mins",
      },
      platformStats: null,
      districts: [
        {
          district: "Chamkarmon",
          totalBins: 25,
          avgFillLevel: 55,
          status: "Optimal",
          topWasteType: "Plastic",
          totalPickups: 15,
        },
      ],
      owners: {
        summary: emptySummary,
        owners: [
          {
            ownerId: "own-1",
            name: "Eco Clean Ltd",
            email: "eco@test.com",
            phone: "012345678",
            location: "Chamkarmon",
            isActive: true,
            registeredAt: "2026-01-01",
            totalBins: 25,
            onlineBins: 24,
            offlineBins: 1,
            alertingBins: 0,
            avgFillLevelPct: 55,
            totalPickups: 15,
            totalWasteKg: 8500,
            totalWasteTons: 8.5,
            activeAlertsCount: 0,
            lastCollectionAt: null,
          },
        ],
      },
      deviceUsage: null,
      performance: null,
    });

    const districtCall = vi.mocked(autoTable).mock.calls[1][1];
    expect(districtCall?.body).toEqual([
      ["Chamkarmon", "25", "55%", "Optimal", "Plastic", "15"],
    ]);

    const ownerCall = vi.mocked(autoTable).mock.calls[2][1];
    expect(ownerCall?.body).toEqual([
      [
        "Eco Clean Ltd",
        "Chamkarmon",
        "25 (24 online)",
        "55%",
        "8.5 Tons",
        "15",
        "Active",
      ],
    ]);
  });
});
