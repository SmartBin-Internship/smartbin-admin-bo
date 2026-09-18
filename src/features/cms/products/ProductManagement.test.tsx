// @vitest-environment jsdom

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ProductManagement from "./ProductManagement";
import type { CmsProduct } from "./types/product.types";
import type { CmsContent } from "../content/types/content.type";

const listProductsApi = vi.fn();
const deleteProductApi = vi.fn();
const setProductStatusApi = vi.fn();
const checkProductPresence = vi.fn();
const listContentApi = vi.fn();
const getContentApi = vi.fn();
const patchContentImageApi = vi.fn();

const { CmsConflictError } = vi.hoisted(() => ({
  CmsConflictError: class CmsConflictError extends Error {},
}));

vi.mock("@/services/cms.service", () => ({
  CmsConflictError,
  listProductsApi: (...args: unknown[]) => listProductsApi(...args),
  deleteProductApi: (...args: unknown[]) => deleteProductApi(...args),
  checkProductPresence: (...args: unknown[]) => checkProductPresence(...args),
  setProductStatusApi: (...args: unknown[]) => setProductStatusApi(...args),
  listContentApi: (...args: unknown[]) => listContentApi(...args),
  getContentApi: (...args: unknown[]) => getContentApi(...args),
  patchContentImageApi: (...args: unknown[]) => patchContentImageApi(...args),
  formatCmsUpdatedAt: (value: string) => (value ? value.slice(0, 10) : ""),
}));

vi.mock("@/services/media.service", () => ({
  listMediaItemsApi: vi.fn().mockResolvedValue([]),
}));

afterEach(() => {
  vi.clearAllMocks();
});

const PRODUCT_ID = "44444444-4444-4444-4444-444444444444";
const CONTENT_ID = "55555555-5555-5555-5555-555555555555";

const product: CmsProduct = {
  id: PRODUCT_ID,
  name: "SmartBin Pro",
  capacity: "20L",
  tagline: "Our flagship bin",
  description: "",
  price: "199",
  badge: "",
  releaseDate: "2026-01-01",
  images: [],
  features: [],
  benefits: [],
  specifications: [],
  applications: [],
  status: "published",
  updatedAt: "2026-01-01",
  version: 1,
};

const newArrivalContent: CmsContent = {
  id: CONTENT_ID,
  type: "page",
  title: "Home — New Arrival",
  page: "home",
  section: "New Arrival",
  sectionKey: "newArrival",
  fields: { title: "Fresh off the line", products: PRODUCT_ID },
  heading: "Fresh off the line",
  body: "",
  status: "published",
  updatedAt: "2026-01-01",
  version: 1,
  image: "",
  imageUrl: "",
};

/** `newArrivalContent` as it reads back once the product strip has landed. */
const strippedContent: CmsContent = {
  ...newArrivalContent,
  fields: { title: "Fresh off the line", products: "" },
  version: newArrivalContent.version + 1,
};

async function confirmProductDelete() {
  await screen.findAllByText("SmartBin Pro");
  const [deleteButton] = screen.getAllByLabelText(
    "Delete product: SmartBin Pro",
  );
  fireEvent.click(deleteButton);
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(
    Array.from(dialog.querySelectorAll("button")).find(
      (button) => button.textContent === "Delete",
    )!,
  );
}

describe("ProductManagement delete", () => {
  it("strips a deleted product from Home New Arrival's featured selection before deleting it", async () => {
    listProductsApi.mockResolvedValue([product]);
    listContentApi.mockResolvedValue([newArrivalContent]);
    patchContentImageApi.mockResolvedValue(newArrivalContent);
    deleteProductApi.mockResolvedValue(undefined);

    render(<ProductManagement />);

    await confirmProductDelete();

    // The version the list was loaded at travels with the DELETE, so the
    // backend can refuse it if another admin saved the product since.
    await waitFor(() =>
      expect(deleteProductApi).toHaveBeenCalledWith(
        PRODUCT_ID,
        product.version,
      ),
    );

    // The content patch (strip) must land before the product delete call.
    expect(patchContentImageApi).toHaveBeenCalledWith(
      CONTENT_ID,
      "",
      { title: "Fresh off the line", products: "" },
      newArrivalContent.version,
    );
    expect(patchContentImageApi.mock.invocationCallOrder[0]).toBeLessThan(
      deleteProductApi.mock.invocationCallOrder[0],
    );

    await waitFor(() => expect(listProductsApi).toHaveBeenCalledTimes(2));
  });

  it("blocks the product delete when the featured-content selection can't be updated", async () => {
    listProductsApi.mockResolvedValue([product]);
    listContentApi.mockResolvedValue([newArrivalContent]);
    patchContentImageApi.mockRejectedValue(new Error("network error"));

    render(<ProductManagement />);

    await confirmProductDelete();

    await waitFor(() =>
      expect(
        screen.getByText(
          "We could not update the content featuring this product. Please try again.",
        ),
      ).toBeTruthy(),
    );

    expect(deleteProductApi).not.toHaveBeenCalled();
    // A failure before the DELETE goes out proves nothing was deleted, so the
    // rollback needs no read to know it is safe to restore.
    expect(checkProductPresence).not.toHaveBeenCalled();
  });

  // The finding this covers: the DELETE used to carry no version, so an admin
  // confirming from a list loaded before someone else's save destroyed that
  // newer record. The backend now rejects it, and the screen has to recover
  // rather than leave a dialog whose retry can only fail the same way.
  it("surfaces a stale delete as a conflict and resyncs the list", async () => {
    const newer = { ...product, name: "SmartBin Pro X", version: 2 };
    listProductsApi.mockResolvedValueOnce([product]).mockResolvedValue([newer]);
    listContentApi.mockResolvedValue([newArrivalContent]);
    patchContentImageApi.mockResolvedValue(newArrivalContent);
    getContentApi.mockResolvedValue(newArrivalContent);
    deleteProductApi.mockRejectedValue(
      new CmsConflictError("Refresh before deleting it."),
    );

    render(<ProductManagement />);

    await confirmProductDelete();

    await waitFor(() =>
      expect(screen.getByText("Refresh before deleting it.")).toBeTruthy(),
    );
    // Resynced, so the admin is looking at the edit that outranked the delete.
    await waitFor(() =>
      expect(screen.getAllByText("SmartBin Pro X").length).toBeGreaterThan(0),
    );

    // A 409 is an answer: the row is provably still there, so the rollback
    // needs no extra read to decide.
    expect(checkProductPresence).not.toHaveBeenCalled();
  });

  /**
   * The rollback's dangerous case: the backend committed the DELETE and the
   * response never came back. That fails identically to a refused DELETE, but
   * restoring the snapshot would re-add a deleted product's id to Home's
   * featured selection — a live reference to nothing, which is exactly what
   * stripping it beforehand exists to prevent.
   */
  it("does not restore the featured selection when the delete landed but its response was lost", async () => {
    listProductsApi.mockResolvedValueOnce([product]).mockResolvedValue([]);
    listContentApi.mockResolvedValue([newArrivalContent]);
    patchContentImageApi.mockResolvedValue(newArrivalContent);
    // What the record holds now that the strip landed — i.e. exactly the
    // state a restore would overwrite if one were (wrongly) attempted.
    getContentApi.mockResolvedValue(strippedContent);
    deleteProductApi.mockRejectedValue(new TypeError("Failed to fetch"));
    // The read that settles it: the product is gone, so the delete landed.
    checkProductPresence.mockResolvedValue("deleted");

    render(<ProductManagement />);

    await confirmProductDelete();

    await waitFor(() =>
      expect(checkProductPresence).toHaveBeenCalledWith(PRODUCT_ID),
    );

    await screen.findByText(
      "The product was deleted, but the server never confirmed it. The list has been refreshed.",
    );

    // Only the forward strip — no compensating patch putting the dead id back.
    expect(patchContentImageApi).toHaveBeenCalledTimes(1);
    expect(getContentApi).not.toHaveBeenCalled();
    // The row is gone from the resynced list rather than left on screen.
    await waitFor(() => expect(screen.queryByText("SmartBin Pro")).toBeNull());
  });

  /**
   * The finding this covers: the flow used to take its own snapshot of the
   * content featuring this product, then let `updateContentProductReferences`
   * re-read the list and strip a possibly larger set. A reference another
   * admin added between those two reads was stripped but missing from the
   * snapshot, so a failed delete left it stripped for good — with the product
   * still there. The rollback set now comes back from the strip itself, off a
   * single read.
   */
  it("rolls back exactly what the strip touched, off one read of the content list", async () => {
    listProductsApi.mockResolvedValue([product]);
    listContentApi.mockResolvedValue([newArrivalContent]);
    patchContentImageApi.mockResolvedValue(newArrivalContent);
    // The record as the strip left it, so the rollback's "still stripped?"
    // check passes and the restore goes ahead.
    getContentApi.mockResolvedValue(strippedContent);
    deleteProductApi.mockRejectedValue(
      new CmsConflictError("Refresh before deleting it."),
    );

    render(<ProductManagement />);

    await confirmProductDelete();

    await waitFor(() => expect(patchContentImageApi).toHaveBeenCalledTimes(2));

    // One read, so there is no window between "what to roll back" and "what
    // was stripped" for a concurrent reference to fall into.
    expect(listContentApi).toHaveBeenCalledTimes(1);
    // The strip, then the restore back to the original featured selection.
    expect(patchContentImageApi).toHaveBeenNthCalledWith(
      2,
      CONTENT_ID,
      "",
      newArrivalContent.fields,
      strippedContent.version,
    );
  });

  // Can't confirm either way, so it takes the recoverable half of the choice:
  // an admin can re-pick a featured product, but cannot un-break a selection
  // pointing at an id the backend may have already dropped.
  it("leaves the featured selection stripped when it cannot confirm whether the delete landed", async () => {
    listProductsApi.mockResolvedValue([product]);
    listContentApi.mockResolvedValue([newArrivalContent]);
    patchContentImageApi.mockResolvedValue(newArrivalContent);
    getContentApi.mockResolvedValue(strippedContent);
    deleteProductApi.mockRejectedValue(new TypeError("Failed to fetch"));
    checkProductPresence.mockResolvedValue("unknown");

    render(<ProductManagement />);

    await confirmProductDelete();

    await screen.findByText(/could not reach the server to check/i);

    expect(patchContentImageApi).toHaveBeenCalledTimes(1);
    expect(getContentApi).not.toHaveBeenCalled();
  });
});

/**
 * Click twice inside one `act` batch.
 *
 * Two `fireEvent.click` calls would not reproduce a double click: RTL flushes
 * React between them, so the second lands after the guard's state has already
 * re-rendered the dialog. A real double click delivers both DOM events first —
 * only a flag written synchronously by the first handler can stop the second.
 */
function doubleClick(element: HTMLElement) {
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

/** Open a dialog from `trigger`, then double-click its `label` button. */
async function doubleConfirm(trigger: HTMLElement, label: string) {
  fireEvent.click(trigger);
  const dialog = await screen.findByRole("dialog");
  doubleClick(
    Array.from(dialog.querySelectorAll("button")).find(
      (button) => button.textContent === label,
    )!,
  );
}

describe("ProductManagement double-click guards", () => {
  it("issues one DELETE when the confirm is double-clicked", async () => {
    listProductsApi.mockResolvedValue([product]);
    listContentApi.mockResolvedValue([]);
    deleteProductApi.mockResolvedValue(undefined);

    render(<ProductManagement />);
    await screen.findAllByText("SmartBin Pro");

    await doubleConfirm(
      screen.getAllByLabelText("Delete product: SmartBin Pro")[0],
      "Delete",
    );

    // The second confirm must not start its own strip-then-delete pass: its
    // DELETE would land on a row the first already removed.
    await waitFor(() => expect(listProductsApi).toHaveBeenCalledTimes(2));
    expect(deleteProductApi).toHaveBeenCalledTimes(1);
  });

  it("issues one status PATCH when the confirm is double-clicked", async () => {
    listProductsApi.mockResolvedValue([product]);
    listContentApi.mockResolvedValue([]);
    setProductStatusApi.mockResolvedValue({
      ...product,
      status: "unpublished",
    });

    render(<ProductManagement />);
    await screen.findAllByText("SmartBin Pro");

    await doubleConfirm(
      screen.getAllByLabelText("Unpublish product: SmartBin Pro")[0],
      "Unpublish",
    );

    // A second PATCH would carry the same now-stale version and come back 409,
    // telling the admin their own click conflicted with someone else's edit.
    await waitFor(() => expect(setProductStatusApi).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/changed by someone else/i)).toBeNull();
  });
});
