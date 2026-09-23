// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import AlertFilterBar from "./AlertFilterBar";

describe("AlertFilterBar", () => {
  const defaultProps = {
    searchTerm: "",
    onSearchChange: vi.fn(),
    severityFilter: "all" as const,
    onSeverityFilterChange: vi.fn(),
    statusFilter: "all" as const,
    onStatusFilterChange: vi.fn(),
    sourceTypeFilter: "all" as const,
    onSourceTypeFilterChange: vi.fn(),
    onRefresh: vi.fn(),
  };

  it("does not render Restore Dismissed button when dismissedCount is 0", () => {
    render(<AlertFilterBar {...defaultProps} dismissedCount={0} />);
    expect(screen.queryByText(/Restore Dismissed/i)).not.toBeInTheDocument();
  });

  it("renders Restore Dismissed button when dismissedCount > 0 and calls onRestoreDismissed", () => {
    const onRestoreDismissed = vi.fn();
    render(
      <AlertFilterBar
        {...defaultProps}
        dismissedCount={3}
        onRestoreDismissed={onRestoreDismissed}
      />,
    );

    const button = screen.getByRole("button", {
      name: /Restore Dismissed \(3\)/i,
    });
    expect(button).toBeInTheDocument();

    fireEvent.click(button);
    expect(onRestoreDismissed).toHaveBeenCalledTimes(1);
  });
});
