// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import RegisterBinModal from "./RegisterBinModal";
import EditBinModal from "./EditBinModal";
import * as authService from "@/services/auth.service";
import {
  CreateBinPayload,
  UpdateBinPayload,
  SmartBinRecord,
} from "@/services/bin.service";

// Mock LocationPickerMap
vi.mock("@/components/map/LocationPickerMap", () => ({
  __esModule: true,
  default: ({
    latitude,
    longitude,
    onChange,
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
    </div>
  ),
}));

describe("Sub-Admin District Jurisdiction Enforcement in Bin Modals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-1",
      name: "Toul Kork Sub Admin",
      email: "tk@smartbin.com",
      role: "SUB_ADMIN",
      district: "Toul Kork",
    });
  });

  it("RegisterBinModal: disables address fill and blocks submission when pin is outside district", async () => {
    let formData: CreateBinPayload = {
      name: "Bin TK-01",
      deviceEui: "1122334455667788",
      ownerId: "owner-123",
      warningThreshold: 80,
      criticalThreshold: 90,
      binDepthCm: 120,
      district: "Toul Kork",
      locationName: "TK Market",
    };
    const setFormData = vi.fn((updater) => {
      if (typeof updater === "function") {
        formData = updater(formData);
      } else {
        formData = updater;
      }
    });
    const handleSubmitSingle = vi.fn();

    render(
      <RegisterBinModal
        isOpen={true}
        onClose={vi.fn()}
        createFormData={formData}
        setCreateFormData={setFormData}
        onSubmitSingle={handleSubmitSingle}
        owners={[]}
        submitting={false}
        formError={null}
      />,
    );

    // Dynamic map loads
    const outOfRangeTrigger = await screen.findByTestId(
      "mock-trigger-out-of-range-pin",
    );
    expect(screen.getByTestId("mock-restricted-district").textContent).toBe(
      "Toul Kork",
    );

    // Trigger out-of-district pin
    fireEvent.click(outOfRangeTrigger);

    // Banner turns red with warning
    expect(
      await screen.findByText(/Address from Map Pin \(Outside Toul Kork\):/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Pinned location is outside your assigned district \(Toul Kork\)\. Address cannot be filled\./i,
      ),
    ).toBeInTheDocument();

    // Button shows Can't Fill Address and is disabled
    const cantFillBtn = screen.getByRole("button", {
      name: /Can't Fill Address/i,
    });
    expect(cantFillBtn).toBeDisabled();

    // Submit button shows Out of Jurisdiction and is disabled
    const submitBtn = screen.getByRole("button", {
      name: /Out of Jurisdiction/i,
    });
    expect(submitBtn).toBeDisabled();

    // Attempting submit blocks execution
    fireEvent.submit(submitBtn.closest("form")!);
    expect(handleSubmitSingle).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        /Cannot register smart bin: Pinned location is outside your assigned district jurisdiction \(Toul Kork\)\./i,
      ),
    ).toBeInTheDocument();
  });

  it("EditBinModal: disables address fill and blocks save when pin is outside district", async () => {
    const mockBin: SmartBinRecord = {
      id: "bin-1",
      ownerId: "owner-123",
      name: "Bin TK-01",
      deviceEui: "1122334455667788",
      binDepthCm: 120,
      warningThreshold: 80,
      criticalThreshold: 90,
      district: "Toul Kork",
      locationName: "TK Market",
      latitude: 11.5768,
      longitude: 104.8966,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const formData: UpdateBinPayload = {
      name: "Bin TK-01",
      district: "Toul Kork",
      locationName: "TK Market",
      latitude: 11.5768,
      longitude: 104.8966,
    };
    const setFormData = vi.fn();
    const handleSubmit = vi.fn();

    render(
      <EditBinModal
        isOpen={true}
        onClose={vi.fn()}
        selectedBin={mockBin}
        editFormData={formData}
        setEditFormData={setFormData}
        onSubmit={handleSubmit}
        submitting={false}
        formError={null}
      />,
    );

    const outOfRangeTrigger = await screen.findByTestId(
      "mock-trigger-out-of-range-pin",
    );
    expect(screen.getByTestId("mock-restricted-district").textContent).toBe(
      "Toul Kork",
    );

    // Trigger pin outside assigned district
    fireEvent.click(outOfRangeTrigger);

    // Banner turns red with warning
    expect(
      await screen.findByText(/Address from Map Pin \(Outside Toul Kork\):/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Pinned location is outside your assigned district \(Toul Kork\)\. Address cannot be filled\./i,
      ),
    ).toBeInTheDocument();

    // Button shows Can't Fill Address and is disabled
    const cantFillBtn = screen.getByRole("button", {
      name: /Can't Fill Address/i,
    });
    expect(cantFillBtn).toBeDisabled();

    // Submit button shows Out of Jurisdiction and is disabled
    const submitBtn = screen.getByRole("button", {
      name: /Out of Jurisdiction/i,
    });
    expect(submitBtn).toBeDisabled();

    // Form submit is blocked
    fireEvent.submit(submitBtn.closest("form")!);
    expect(handleSubmit).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        /Cannot update smart bin: Pinned location is outside your assigned district jurisdiction \(Toul Kork\)\./i,
      ),
    ).toBeInTheDocument();
  });
});
