// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import IncidentStatusSummaryCard from "./IncidentStatusSummaryCard";
import { AlertItem } from "@/services/alert.service";

describe("IncidentStatusSummaryCard", () => {
  const createMockAlert = (overrides?: Partial<AlertItem>): AlertItem => ({
    id: "alert-1",
    severity: "CRITICAL",
    sourceType: "GATEWAY",
    source: "GW-KHM-001",
    subSource: "gateway_down",
    title: "Gateway Down (Inactive)",
    description: "LoRaWAN Gateway GW-KHM-001 has been inactive for > 15m",
    timestamp: "Just now",
    createdAt: new Date().toISOString(),
    status: "NEW",
    ...overrides,
  });

  it("displays GATEWAY alert counts in Equipment & Service Distribution during gateway-only outage", () => {
    const gatewayAlert = createMockAlert({
      sourceType: "GATEWAY",
      status: "NEW",
    });

    render(<IncidentStatusSummaryCard alerts={[gatewayAlert]} />);

    // Total Action Required is 1
    const actionRequiredLabel = screen.getByText("Action Required");
    expect(actionRequiredLabel).toBeInTheDocument();
    expect(actionRequiredLabel.closest("div")).toHaveTextContent("1");

    // Equipment & Service Distribution section
    expect(
      screen.getByText("Equipment & Service Distribution"),
    ).toBeInTheDocument();

    // Gateways distribution card exists and displays count 1
    const gatewaysLabel = screen.getByText("Gateways");
    expect(gatewaysLabel).toBeInTheDocument();
    const gatewaysCard = gatewaysLabel.closest("div")?.parentElement;
    expect(gatewaysCard).not.toBeNull();
    expect(gatewaysCard).toHaveTextContent("1");

    // Other categories show 0
    const binsLabel = screen.getByText("Bins");
    const binsCard = binsLabel.closest("div")?.parentElement;
    expect(binsCard).toHaveTextContent("0");

    const dbApisLabel = screen.getByText("DB & APIs");
    const dbApisCard = dbApisLabel.closest("div")?.parentElement;
    expect(dbApisCard).toHaveTextContent("0");

    const serversLabel = screen.getByText("Servers");
    const serversCard = serversLabel.closest("div")?.parentElement;
    expect(serversCard).toHaveTextContent("0");
  });

  it("correctly calculates and distributes counts across all categories including GATEWAY", () => {
    const alerts: AlertItem[] = [
      createMockAlert({ id: "1", sourceType: "SMARTBIN", status: "NEW" }),
      createMockAlert({ id: "2", sourceType: "GATEWAY", status: "ACK" }),
      createMockAlert({ id: "3", sourceType: "DATABASE", status: "NEW" }),
      createMockAlert({
        id: "4",
        sourceType: "INTEGRATION",
        status: "RESOLVED",
      }),
      createMockAlert({ id: "5", sourceType: "SERVER", status: "NEW" }),
      createMockAlert({ id: "6", sourceType: "NETWORK", status: "NEW" }),
    ];

    render(<IncidentStatusSummaryCard alerts={alerts} />);

    // Bins: 1
    const binsCard = screen.getByText("Bins").closest("div")?.parentElement;
    expect(binsCard).toHaveTextContent("1");

    // Gateways: 1
    const gatewaysCard = screen
      .getByText("Gateways")
      .closest("div")?.parentElement;
    expect(gatewaysCard).toHaveTextContent("1");

    // DB & APIs: 2 (DATABASE + INTEGRATION)
    const dbApisCard = screen
      .getByText("DB & APIs")
      .closest("div")?.parentElement;
    expect(dbApisCard).toHaveTextContent("2");

    // Servers: 2 (SERVER + NETWORK)
    const serversCard = screen
      .getByText("Servers")
      .closest("div")?.parentElement;
    expect(serversCard).toHaveTextContent("2");
  });

  it("allows toggling status filters", () => {
    const onSelectStatusFilter = vi.fn();
    const alerts: AlertItem[] = [
      createMockAlert({ id: "1", status: "NEW" }),
      createMockAlert({ id: "2", status: "ACK" }),
      createMockAlert({ id: "3", status: "RESOLVED" }),
    ];

    const { rerender } = render(
      <IncidentStatusSummaryCard
        alerts={alerts}
        selectedStatusFilter="all"
        onSelectStatusFilter={onSelectStatusFilter}
      />,
    );

    // Click Action Required (NEW)
    const actionRequiredCard = screen
      .getByText("Action Required")
      .closest("div")?.parentElement;
    expect(actionRequiredCard).not.toBeNull();
    fireEvent.click(actionRequiredCard!);
    expect(onSelectStatusFilter).toHaveBeenCalledWith("NEW");

    // When already selected, clicking it again toggles back to 'all'
    rerender(
      <IncidentStatusSummaryCard
        alerts={alerts}
        selectedStatusFilter="NEW"
        onSelectStatusFilter={onSelectStatusFilter}
      />,
    );
    fireEvent.click(actionRequiredCard!);
    expect(onSelectStatusFilter).toHaveBeenCalledWith("all");
  });

  it("handles empty alerts safely without errors", () => {
    render(<IncidentStatusSummaryCard alerts={[]} />);

    expect(screen.getByText("Gateways")).toBeInTheDocument();
    const gatewaysCard = screen
      .getByText("Gateways")
      .closest("div")?.parentElement;
    expect(gatewaysCard).toHaveTextContent("0");
  });
});
