// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import DismissedAlertsModal, {
  DismissedItemEntry,
} from "./DismissedAlertsModal";

describe("DismissedAlertsModal", () => {
  const mockAlerts: DismissedItemEntry[] = [
    {
      id: "alt-1",
      title: "Ultrasonic sensor fault",
      severity: "CRITICAL",
      source: "Bin - #01",
      locationName: "Khan Toul Kork",
      dismissedAt: Date.now() - 3600 * 1000,
    },
    {
      id: "alt-2",
      title: "Battery level warning",
      severity: "WARNING",
      source: "Bin - #02",
      district: "Khan Chamkarmon",
      dismissedAt: Date.now() - 7200 * 1000,
    },
  ];

  it("does not render when isOpen is false", () => {
    const { container } = render(
      <DismissedAlertsModal
        isOpen={false}
        onClose={vi.fn()}
        dismissedAlerts={mockAlerts}
        onRestoreOne={vi.fn()}
        onRestoreAll={vi.fn()}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders dismissed alerts and handles individual restoration", () => {
    const onRestoreOne = vi.fn();
    render(
      <DismissedAlertsModal
        isOpen={true}
        onClose={vi.fn()}
        dismissedAlerts={mockAlerts}
        onRestoreOne={onRestoreOne}
        onRestoreAll={vi.fn()}
      />,
    );

    expect(screen.getByText("Dismissed Alerts")).toBeInTheDocument();
    expect(screen.getByText("Ultrasonic sensor fault")).toBeInTheDocument();
    expect(screen.getByText("Battery level warning")).toBeInTheDocument();

    const restoreButtons = screen.getAllByRole("button", { name: /Restore/i });
    // First button is individual restore for alt-1
    fireEvent.click(restoreButtons[0]);
    expect(onRestoreOne).toHaveBeenCalledWith(
      "alt-1",
      "Ultrasonic sensor fault",
    );
  });

  it("handles Restore All button click", () => {
    const onRestoreAll = vi.fn();
    render(
      <DismissedAlertsModal
        isOpen={true}
        onClose={vi.fn()}
        dismissedAlerts={mockAlerts}
        onRestoreOne={vi.fn()}
        onRestoreAll={onRestoreAll}
      />,
    );

    const restoreAllButton = screen.getByRole("button", {
      name: /Restore All \(2\)/i,
    });
    fireEvent.click(restoreAllButton);
    expect(onRestoreAll).toHaveBeenCalledTimes(1);
  });

  it("renders empty state when list is empty", () => {
    render(
      <DismissedAlertsModal
        isOpen={true}
        onClose={vi.fn()}
        dismissedAlerts={[]}
        onRestoreOne={vi.fn()}
        onRestoreAll={vi.fn()}
      />,
    );

    expect(
      screen.getByText(/No alerts are currently dismissed/i),
    ).toBeInTheDocument();
  });
});
