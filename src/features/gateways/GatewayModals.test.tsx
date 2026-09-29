// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  GatewayFormModal,
  AssignBinsModal,
  DeleteGatewayModal,
} from "./GatewayModals";
import * as authService from "@/services/auth.service";
import { SmartBinRecord } from "@/services/bin.service";
import { GatewayRecord } from "@/services/gateway.service";

// Mock LocationPickerMap
vi.mock("@/components/map/LocationPickerMap", () => ({
  __esModule: true,
  default: ({
    latitude,
    longitude,
    onChange,
    onApplyAddress,
    restrictedDistrict,
  }: {
    latitude?: number;
    longitude?: number;
    onChange?: (details: Record<string, unknown>) => void;
    onApplyAddress?: (details: Record<string, unknown>) => void;
    restrictedDistrict?: string | null;
  }) => (
    <div data-testid="mock-location-picker-map">
      <span>Lat: {latitude}</span>
      <span>Lng: {longitude}</span>
      <span data-testid="mock-restricted-district">{restrictedDistrict}</span>
      <button
        type="button"
        data-testid="mock-trigger-out-of-range-pin"
        onClick={() => {
          const details = {
            latitude: 11.5564,
            longitude: 104.9282,
            district: "Daun Penh",
            landmarkName: "Riverside Promenade",
            fullAddress: "Preah Sisowath Quay, Daun Penh, Phnom Penh",
          };
          onChange?.(details);
        }}
      >
        Mock Trigger Out Of Range Pin
      </button>
      <button
        type="button"
        data-testid="mock-trigger-in-range-pin"
        onClick={() => {
          const details = {
            latitude: 11.5768,
            longitude: 104.8966,
            district: "Toul Kork",
            landmarkName: "TK Avenue",
            fullAddress: "Street 315, Toul Kork, Phnom Penh",
          };
          onChange?.(details);
        }}
      >
        Mock Trigger In Range Pin
      </button>
      {onApplyAddress && (
        <button
          type="button"
          data-testid="mock-trigger-pin"
          onClick={() =>
            onApplyAddress({
              latitude: 11.5564,
              longitude: 104.9282,
              district: "Daun Penh",
              landmarkName: "Riverside Promenade",
              fullAddress: "Preah Sisowath Quay, Daun Penh, Phnom Penh",
            })
          }
        >
          Mock Trigger Pin
        </button>
      )}
    </div>
  ),
}));

describe("GatewayFormModal with Location Zone", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "admin-1",
      name: "Global Admin",
      email: "admin@smartbin.com",
      role: "SUPER_ADMIN",
    });
  });

  it("renders modal with hardware identity, district jurisdiction, structured zone fields, and map", async () => {
    render(
      <GatewayFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        submitting={false}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Register Gateway" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Hardware Identity")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/Central Station Hub #01/i),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/AA555A0000000001/i),
    ).toBeInTheDocument();

    // District Jurisdiction
    expect(
      screen.getByText(/Municipal District Jurisdiction/i),
    ).toBeInTheDocument();

    // Structured fields
    expect(
      screen.getByText(/Deployment Location & Zone Placement/i),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/North Campus, Sector 1/i),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/Building A, Science Wing/i),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/Rooftop, 2nd Floor/i),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/Near Rooftop Antenna Mast/i),
    ).toBeInTheDocument();

    // Preview
    expect(
      screen.getByText(/Standardized Location Preview:/i),
    ).toBeInTheDocument();

    // Map (loaded asynchronously via next/dynamic)
    expect(
      await screen.findByTestId("mock-location-picker-map"),
    ).toBeInTheDocument();
  });

  it("composes structured location string dynamically into the standardized preview and payload", async () => {
    const handleSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <GatewayFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={handleSubmit}
        submitting={false}
      />,
    );

    // Fill Hardware info
    fireEvent.change(screen.getByPlaceholderText(/Central Station Hub #01/i), {
      target: { value: "Central Hub Alpha" },
    });
    fireEvent.change(screen.getByPlaceholderText(/AA555A0000000001/i), {
      target: { value: "AABBCCDDEEFF0011" },
    });

    // Select district
    const select = screen.getByRole("combobox");
    fireEvent.change(select, { target: { value: "Daun Penh" } });

    // Fill structured location placement
    fireEvent.change(screen.getByPlaceholderText(/North Campus, Sector 1/i), {
      target: { value: "Daun Penh Riverside" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Building A, Science Wing/i), {
      target: { value: "Tower B" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Rooftop, 2nd Floor/i), {
      target: { value: "Rooftop" },
    });
    fireEvent.change(
      screen.getByPlaceholderText(/Near Rooftop Antenna Mast/i),
      {
        target: { value: "Beside Mast 2" },
      },
    );

    // Check preview
    expect(
      screen.getByText(
        "Daun Penh Riverside • Tower B - Rooftop • (Beside Mast 2)",
      ),
    ).toBeInTheDocument();

    // Submit form
    const submitBtn = screen.getByRole("button", { name: /Register Gateway/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Central Hub Alpha",
          eui: "AABBCCDDEEFF0011",
          district: "Daun Penh",
          locationName:
            "Daun Penh Riverside • Tower B - Rooftop • (Beside Mast 2)",
        }),
      );
    });
  });

  it("parses structured location string when editing an existing gateway", () => {
    const existingGateway = {
      id: "gw-123",
      name: "Gateway 01",
      eui: "0011223344556677",
      district: "Chamkar Mon",
      locationName: "BKK1 Zone • Building C - 3rd Floor • (Main Hallway)",
      latitude: 11.54,
      longitude: 104.91,
      isOnline: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    render(
      <GatewayFormModal
        isOpen={true}
        initialData={existingGateway}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        submitting={false}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Edit Gateway" }),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("Gateway 01")).toBeInTheDocument();
    expect(screen.getByDisplayValue("0011223344556677")).toBeInTheDocument();

    // Parsed components
    expect(screen.getByDisplayValue("BKK1 Zone")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Building C")).toBeInTheDocument();
    expect(screen.getByDisplayValue("3rd Floor")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Main Hallway")).toBeInTheDocument();

    expect(
      screen.getByText("BKK1 Zone • Building C - 3rd Floor • (Main Hallway)"),
    ).toBeInTheDocument();
  });

  it("locks district jurisdiction when current user is Sub-Admin", () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-1",
      name: "Toul Kork Sub Admin",
      email: "tk@smartbin.com",
      role: "SUB_ADMIN",
      district: "Toul Kork",
    });

    render(
      <GatewayFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        submitting={false}
      />,
    );

    expect(screen.getByText("Toul Kork Jurisdiction")).toBeInTheDocument();
    expect(screen.getAllByText("Toul Kork")[0]).toBeInTheDocument();
    expect(
      screen.getByText("(Sub-Admin Assigned Jurisdiction)"),
    ).toBeInTheDocument();

    // Dropdown should not be editable for Sub-Admin
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("switches to custom free-text mode and back to structured mode", () => {
    render(
      <GatewayFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        submitting={false}
      />,
    );

    const customTextBtn = screen.getByRole("button", { name: /Custom Text/i });
    fireEvent.click(customTextBtn);

    expect(
      screen.getByPlaceholderText(/Building A - 2nd Floor, Room 204/i),
    ).toBeInTheDocument();

    const switchBackBtn = screen.getByRole("button", {
      name: /Use Structured Fields/i,
    });
    fireEvent.click(switchBackBtn);

    expect(
      screen.getByPlaceholderText(/North Campus, Sector 1/i),
    ).toBeInTheDocument();
  });

  it("blocks submission and disables fill address button when Sub-Admin pins location outside assigned district", async () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-1",
      name: "Toul Kork Sub Admin",
      email: "tk@smartbin.com",
      role: "SUB_ADMIN",
      district: "Toul Kork",
    });

    const handleSubmit = vi.fn();

    render(
      <GatewayFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={handleSubmit}
        submitting={false}
      />,
    );

    // Wait for dynamic map to load
    const triggerOutBtn = await screen.findByTestId(
      "mock-trigger-out-of-range-pin",
    );

    // Verify restrictedDistrict was passed to LocationPickerMap
    expect(screen.getByTestId("mock-restricted-district").textContent).toBe(
      "Toul Kork",
    );

    // Fill required fields so submit proceeds to district validation
    fireEvent.change(screen.getByPlaceholderText(/Central Station Hub #01/i), {
      target: { value: "TK Gateway Out Of Range" },
    });
    fireEvent.change(screen.getByPlaceholderText(/AA555A0000000001/i), {
      target: { value: "AABBCCDDEEFF9999" },
    });

    // Trigger an out-of-district pin (Daun Penh)
    fireEvent.click(triggerOutBtn);

    // Verify out-of-jurisdiction banner appears
    expect(
      await screen.findByText(/Pinned Location \(Outside Toul Kork\)/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Pinned location is outside your assigned district \(Toul Kork\)\. Address cannot be filled\./i,
      ),
    ).toBeInTheDocument();

    // Verify "Can't Fill Address" button is disabled
    const cantFillBtn = screen.getByRole("button", {
      name: /Can't Fill Address/i,
    });
    expect(cantFillBtn).toBeDisabled();

    // Verify quick fill buttons are hidden
    expect(screen.queryByText(/Use: Daun Penh/i)).not.toBeInTheDocument();

    // Verify submit button shows "Out of Jurisdiction" and is disabled
    const submitBtn = screen.getByRole("button", {
      name: /Out of Jurisdiction/i,
    });
    expect(submitBtn).toBeDisabled();

    // Even if form is somehow submitted, onSubmit must NOT be called
    fireEvent.submit(submitBtn.closest("form")!);
    expect(handleSubmit).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        /Cannot register gateway: Pinned location is outside your assigned district jurisdiction \(Toul Kork\)\./i,
      ),
    ).toBeInTheDocument();
  });

  it("allows Sub-Admin to fill address and submit when location is inside assigned district", async () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-1",
      name: "Toul Kork Sub Admin",
      email: "tk@smartbin.com",
      role: "SUB_ADMIN",
      district: "Toul Kork",
    });

    const handleSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <GatewayFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={handleSubmit}
        submitting={false}
      />,
    );

    // Fill required fields
    fireEvent.change(screen.getByPlaceholderText(/Central Station Hub #01/i), {
      target: { value: "TK Gateway 1" },
    });
    fireEvent.change(screen.getByPlaceholderText(/AA555A0000000001/i), {
      target: { value: "AABBCCDDEEFF1122" },
    });

    // Wait for dynamic map to load and trigger an in-district pin (Toul Kork)
    const triggerInBtn = await screen.findByTestId("mock-trigger-in-range-pin");
    fireEvent.click(triggerInBtn);

    // Verify normal pinned banner appears
    expect(
      await screen.findByText(/Pinned Location \(Reverse-Geocoded\)/i),
    ).toBeInTheDocument();

    // "Apply to Inputs" is enabled
    const applyBtn = screen.getByRole("button", {
      name: /Apply to Inputs/i,
    });
    expect(applyBtn).not.toBeDisabled();
    fireEvent.click(applyBtn);

    // Check input was populated
    expect(screen.getByDisplayValue("Toul Kork")).toBeInTheDocument();

    // Submit button is enabled and shows "Register Gateway"
    const submitBtn = screen.getByRole("button", {
      name: /Register Gateway/i,
    });
    expect(submitBtn).not.toBeDisabled();

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "TK Gateway 1",
          eui: "AABBCCDDEEFF1122",
          district: "Toul Kork",
        }),
      );
    });
  });

  it("blocks submission and disables submit button when Sub-Admin has no district assigned", async () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-nodistrict",
      name: "No District Sub Admin",
      email: "nodistrict@smartbin.com",
      role: "SUB_ADMIN",
      district: null,
    });

    const handleSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <GatewayFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={handleSubmit}
        submitting={false}
      />,
    );

    // Fill required fields
    fireEvent.change(screen.getByPlaceholderText(/Central Station Hub #01/i), {
      target: { value: "Orphan Gateway" },
    });
    fireEvent.change(screen.getByPlaceholderText(/AA555A0000000001/i), {
      target: { value: "1122334455667788" },
    });

    // Submit button should be disabled with "No District Assigned"
    const submitBtn = screen.getByRole("button", {
      name: /No District Assigned/i,
    });
    expect(submitBtn).toBeDisabled();

    // Even if form submit event is fired, onSubmit must NOT be called
    fireEvent.submit(submitBtn.closest("form")!);
    expect(handleSubmit).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        /Sub-Administrator does not have an assigned district jurisdiction/i,
      ),
    ).toBeInTheDocument();
  });

  it("disables save in AssignBinsModal and delete in DeleteGatewayModal when Sub-Admin has no district", () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-nodistrict",
      name: "No District Sub Admin",
      email: "nodistrict@smartbin.com",
      role: "SUB_ADMIN",
      district: "",
    });

    const mockGateway = {
      id: "gw-1",
      eui: "AABBCCDDEEFF0011",
      name: "Test Gateway",
      isOnline: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      bins: [],
    };

    // 1. AssignBinsModal
    const { unmount } = render(
      <AssignBinsModal
        isOpen={true}
        gateway={mockGateway}
        allBins={[]}
        onClose={vi.fn()}
        onAssign={vi.fn()}
        submitting={false}
      />,
    );

    expect(
      screen.getByText(
        /Sub-Administrator does not have an assigned district jurisdiction\. Assigning bins is disabled\./i,
      ),
    ).toBeInTheDocument();
    const saveBinsBtn = screen.getByRole("button", {
      name: /No District Assigned/i,
    });
    expect(saveBinsBtn).toBeDisabled();

    unmount();

    // 2. DeleteGatewayModal
    render(
      <DeleteGatewayModal
        isOpen={true}
        gateway={mockGateway}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        submitting={false}
      />,
    );

    expect(
      screen.getByText(
        /Sub-Administrator does not have an assigned district jurisdiction\. Deleting gateways is disabled\./i,
      ),
    ).toBeInTheDocument();
    const deleteBtn = screen.getByRole("button", {
      name: /No District Assigned/i,
    });
    expect(deleteBtn).toBeDisabled();
  });

  it("blocks Sub-Admin from Sen Sok from registering when pinned district is Daun Penh even if address text mentions Sen Sok", async () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-sensok",
      name: "Sen Sok Sub Admin",
      email: "sensok@smartbin.com",
      role: "SUB_ADMIN",
      district: "Sen Sok",
    });

    const handleSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <GatewayFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={handleSubmit}
        submitting={false}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText(/Central Station Hub #01/i), {
      target: { value: "Tricky Gateway" },
    });
    fireEvent.change(screen.getByPlaceholderText(/AA555A0000000001/i), {
      target: { value: "3344556677889900" },
    });

    // Trigger pin in Daun Penh where address mentions Sen Sok
    const triggerPinBtn = await screen.findByTestId(
      "mock-trigger-out-of-range-pin",
    );
    fireEvent.click(triggerPinBtn);

    // Verify submit button shows "Out of Jurisdiction" and is disabled
    const submitBtn = screen.getByRole("button", {
      name: /Out of Jurisdiction/i,
    });
    expect(submitBtn).toBeDisabled();

    fireEvent.submit(submitBtn.closest("form")!);
    expect(handleSubmit).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        /Cannot register gateway: Pinned location is outside your assigned district jurisdiction \(Sen Sok\)\./i,
      ),
    ).toBeInTheDocument();
  });

  it("filters out cross-district bins in AssignBinsModal for Sub-Admin", () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-tk",
      name: "Toul Kork Sub Admin",
      email: "tk@smartbin.com",
      role: "SUB_ADMIN",
      district: "Toul Kork",
    });

    const mockGateway = {
      id: "gw-tk",
      eui: "1122334455667788",
      name: "TK Gateway",
      district: "Toul Kork",
      isOnline: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      bins: [],
    };

    const bins = [
      {
        id: "bin-tk-1",
        name: "TK Market Bin",
        deviceEui: "E001",
        district: "Toul Kork",
        ownerId: "o1",
        binDepthCm: 100,
        warningThreshold: 80,
        criticalThreshold: 90,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: "bin-dp-1",
        name: "Daun Penh River Bin",
        deviceEui: "E002",
        district: "Daun Penh",
        ownerId: "o1",
        binDepthCm: 100,
        warningThreshold: 80,
        criticalThreshold: 90,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: "bin-ss-1",
        name: "Sen Sok Mall Bin",
        deviceEui: "E003",
        district: "Sen Sok",
        ownerId: "o1",
        binDepthCm: 100,
        warningThreshold: 80,
        criticalThreshold: 90,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const handleAssign = vi.fn();

    render(
      <AssignBinsModal
        isOpen={true}
        gateway={mockGateway}
        allBins={bins as unknown as SmartBinRecord[]}
        onClose={vi.fn()}
        onAssign={handleAssign}
        submitting={false}
      />,
    );

    // Toul Kork bin should be visible in modal
    expect(screen.getByText("TK Market Bin")).toBeInTheDocument();

    // Daun Penh and Sen Sok bins must NOT be in the modal list
    expect(screen.queryByText("Daun Penh River Bin")).not.toBeInTheDocument();
    expect(screen.queryByText("Sen Sok Mall Bin")).not.toBeInTheDocument();

    // Header indicates Toul Kork Jurisdiction Only
    expect(
      screen.getByText(/\(Toul Kork Jurisdiction Only\)/i),
    ).toBeInTheDocument();
  });

  it("re-validates and blocks submission in AssignBinsModal if a cross-district bin is selected", async () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-tk",
      name: "Toul Kork Sub Admin",
      email: "tk@smartbin.com",
      role: "SUB_ADMIN",
      district: "Toul Kork",
    });

    const mockGateway = {
      id: "gw-tk",
      eui: "1122334455667788",
      name: "TK Gateway",
      district: "Toul Kork",
      isOnline: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      bins: [
        { id: "bin-dp-foreign", name: "Daun Penh Foreign Bin" },
      ] as unknown as GatewayRecord["bins"],
    };

    const bins = [
      {
        id: "bin-dp-foreign",
        name: "Daun Penh Foreign Bin",
        deviceEui: "E002",
        district: "Daun Penh",
        ownerId: "o1",
        binDepthCm: 100,
        warningThreshold: 80,
        criticalThreshold: 90,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const handleAssign = vi.fn();

    render(
      <AssignBinsModal
        isOpen={true}
        gateway={mockGateway}
        allBins={bins as unknown as SmartBinRecord[]}
        onClose={vi.fn()}
        onAssign={handleAssign}
        submitting={false}
      />,
    );

    const saveBtn = screen.getByRole("button", {
      name: /Save Bin Assignments/i,
    });
    fireEvent.click(saveBtn);

    expect(handleAssign).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        /Forbidden: Cannot assign smart bins outside your assigned district jurisdiction \(Toul Kork\)\./i,
      ),
    ).toBeInTheDocument();
  });

  it("filters out bins assigned to another gateway even if in the same district and different location", () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "admin-1",
      name: "Global Admin",
      email: "admin@smartbin.com",
      role: "SUPER_ADMIN",
    });

    const mockGateway = {
      id: "gw-dp-1",
      eui: "1122334455667788",
      name: "Daun Penh Gateway 1",
      district: "Daun Penh",
      locationName: "Riverside Walk",
      isOnline: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      bins: [
        {
          id: "bin-dp-connected",
          name: "Connected Bin",
          deviceEui: "E001",
        },
      ] as unknown as GatewayRecord["bins"],
    };

    const bins = [
      {
        id: "bin-dp-connected",
        name: "Connected Bin",
        deviceEui: "E001",
        district: "Daun Penh",
        locationName: "Riverside Walk",
        gatewayId: "gw-dp-1",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: "bin-dp-free",
        name: "Free Daun Penh Bin",
        deviceEui: "E002",
        district: "Daun Penh",
        locationName: "Central Market",
        gatewayId: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: "bin-dp-other-gw",
        name: "Already Assigned to Other Gateway",
        deviceEui: "E003",
        district: "Daun Penh",
        locationName: "Wat Phnom",
        gatewayId: "gw-dp-2", // Assigned to Gateway 2 in the same district!
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    render(
      <AssignBinsModal
        isOpen={true}
        gateway={mockGateway}
        allBins={bins as unknown as SmartBinRecord[]}
        onClose={vi.fn()}
        onAssign={vi.fn()}
        submitting={false}
      />,
    );

    // Connected bin (already on this gateway) and Free bin (no gateway) should be visible
    expect(screen.getByText("Connected Bin")).toBeInTheDocument();
    expect(screen.getByText("Connected")).toBeInTheDocument();
    expect(screen.getByText("Free Daun Penh Bin")).toBeInTheDocument();
    expect(screen.getByText("Free")).toBeInTheDocument();

    // Bin already assigned to other gateway (even in same district) MUST NOT be in the modal list
    expect(
      screen.queryByText("Already Assigned to Other Gateway"),
    ).not.toBeInTheDocument();

    // Header counter reflects only available bins
    expect(screen.getByText(/1 of 2 bins available/i)).toBeInTheDocument();
  });

  it("blocks submission if a bin assigned to another gateway is selected", async () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "admin-1",
      name: "Global Admin",
      email: "admin@smartbin.com",
      role: "SUPER_ADMIN",
    });

    const mockGateway = {
      id: "gw-dp-1",
      eui: "1122334455667788",
      name: "Daun Penh Gateway 1",
      district: "Daun Penh",
      isOnline: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      bins: [
        {
          id: "bin-dp-other",
          name: "Other Gateway Bin",
        },
      ] as unknown as GatewayRecord["bins"],
    };

    const bins = [
      {
        id: "bin-dp-other",
        name: "Other Gateway Bin",
        deviceEui: "E003",
        district: "Daun Penh",
        gatewayId: "gw-dp-2",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const handleAssign = vi.fn();

    render(
      <AssignBinsModal
        isOpen={true}
        gateway={mockGateway}
        allBins={bins as unknown as SmartBinRecord[]}
        onClose={vi.fn()}
        onAssign={handleAssign}
        submitting={false}
      />,
    );

    const saveBtn = screen.getByRole("button", {
      name: /Save Bin Assignments/i,
    });
    fireEvent.click(saveBtn);

    expect(handleAssign).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        /Cannot assign smart bins that are already assigned to another gateway/i,
      ),
    ).toBeInTheDocument();
  });
});
