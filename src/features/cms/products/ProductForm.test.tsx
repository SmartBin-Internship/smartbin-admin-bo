// @vitest-environment jsdom

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ProductForm from "./ProductForm";

const createProductApi = vi.fn();
const getProductApi = vi.fn();
const updateProductApi = vi.fn();

vi.mock("@/services/cms.service", () => ({
  createProductApi: (...args: unknown[]) => createProductApi(...args),
  getProductApi: (...args: unknown[]) => getProductApi(...args),
  updateProductApi: (...args: unknown[]) => updateProductApi(...args),
  formatCmsUpdatedAt: (value: string) => (value ? value.slice(0, 10) : ""),
}));

vi.mock("@/services/media.service", () => ({
  listMediaItemsApi: vi.fn().mockResolvedValue([]),
}));

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

afterEach(() => {
  vi.clearAllMocks();
});

/** A promise this test resolves by hand, so the POST can be held in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function fillName(name: string) {
  fireEvent.change(screen.getByLabelText("Product Name"), {
    target: { value: name },
  });
}

/**
 * Click twice inside one `act` batch.
 *
 * `fireEvent.click` twice would not reproduce the bug: RTL flushes React
 * between the two calls, so the second one lands on an already-disabled
 * button. A real double click delivers both DOM events before React re-renders
 * — dispatching them inside a single `act` is what reproduces that, and the
 * only thing that can stop the second handler reaching the API is a guard the
 * first one set synchronously.
 */
function doubleClick(element: HTMLElement) {
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

describe("ProductForm create", () => {
  it("issues one POST when Create Product is clicked twice in a row", async () => {
    const pending = deferred<unknown>();
    createProductApi.mockReturnValue(pending.promise);

    render(<ProductForm mode="create" />);
    fillName("SmartBin Pro");

    // Both clicks land before React can re-render with the button disabled —
    // exactly the window a `setIsSaving(true)`-only guard leaves open, and the
    // one that would otherwise create two products (the POST carries no
    // idempotency key for the backend to dedupe on).
    doubleClick(screen.getByRole("button", { name: "Create Product" }));

    expect(createProductApi).toHaveBeenCalledTimes(1);

    pending.resolve({});
    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/products"));
    expect(createProductApi).toHaveBeenCalledTimes(1);
  });

  it("lets the admin retry after a failed save", async () => {
    createProductApi
      .mockRejectedValueOnce(new Error("Name is already taken"))
      .mockResolvedValueOnce({});

    render(<ProductForm mode="create" />);
    fillName("SmartBin Pro");

    fireEvent.click(screen.getByRole("button", { name: "Create Product" }));
    await screen.findByText("Name is already taken");

    // The in-flight guard has to be cleared on failure, or the form would be
    // permanently stuck with no way out but a reload.
    fireEvent.click(screen.getByRole("button", { name: "Create Product" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/products"));
    expect(createProductApi).toHaveBeenCalledTimes(2);
  });
});
