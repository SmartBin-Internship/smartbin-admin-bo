// @vitest-environment jsdom

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ProductForm from "./ProductForm";
import type { CmsProduct } from "./types/product.types";

const createProductApi = vi.fn();
const getProductApi = vi.fn();
const updateProductApi = vi.fn();

const { CmsConflictError } = vi.hoisted(() => ({
  CmsConflictError: class CmsConflictError extends Error {},
}));

vi.mock("@/services/cms.service", () => ({
  CmsConflictError,
  createProductApi: (...args: unknown[]) => createProductApi(...args),
  getProductApi: (...args: unknown[]) => getProductApi(...args),
  updateProductApi: (...args: unknown[]) => updateProductApi(...args),
  formatCmsUpdatedAt: (value: string) => (value ? value.slice(0, 10) : ""),
}));

const uploadMediaApi = vi.fn();
const uploadMediaFromUrlApi = vi.fn();

vi.mock("@/services/media.service", () => ({
  listMediaItemsApi: vi.fn().mockResolvedValue([]),
  uploadMediaApi: (...args: unknown[]) => uploadMediaApi(...args),
  uploadMediaFromUrlApi: (...args: unknown[]) => uploadMediaFromUrlApi(...args),
  toMediaItem: (stored: { key: string; url: string; name: string }) => ({
    id: stored.key,
    name: stored.name,
    url: stored.url,
    mimeType: "image/png",
    size: 1,
    uploadedAt: "",
    usedBy: [],
    storageKey: stored.key,
  }),
}));

vi.mock("../media/data/mediaStore", () => ({
  updateMediaItems: vi.fn().mockResolvedValue(true),
  resolveMediaReference: () => null,
  hydrateMediaCache: vi.fn().mockResolvedValue([]),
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
  fireEvent.change(screen.getByLabelText(/Product Name/), {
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

const publishedProduct: CmsProduct = {
  id: "p1",
  name: "SmartBin Pro",
  capacity: "50L",
  tagline: "Smart waste",
  description: "A bin",
  price: "$100",
  badge: "",
  releaseDate: "",
  images: ["http://minio/bucket/a.png"],
  features: ["Solar"],
  benefits: [],
  specifications: [],
  applications: [],
  status: "published",
  updatedAt: "",
  version: 3,
};

describe("ProductForm create", () => {
  it("issues one POST when Save draft is clicked twice in a row", async () => {
    const pending = deferred<unknown>();
    createProductApi.mockReturnValue(pending.promise);

    render(<ProductForm mode="create" />);
    fillName("SmartBin Pro");

    // Both clicks land before React can re-render with the button disabled —
    // exactly the window a `setIsSaving(true)`-only guard leaves open, and the
    // one that would otherwise create two products (the POST carries no
    // idempotency key for the backend to dedupe on).
    doubleClick(screen.getByRole("button", { name: "Save draft" }));

    expect(createProductApi).toHaveBeenCalledTimes(1);
    expect(createProductApi.mock.calls[0][0]).toMatchObject({
      status: "draft",
    });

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

    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await screen.findByText("Name is already taken");

    // The in-flight guard has to be cleared on failure, or the form would be
    // permanently stuck with no way out but a reload.
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/products"));
    expect(createProductApi).toHaveBeenCalledTimes(2);
  });

  it("refuses to publish an incomplete product", () => {
    render(<ProductForm mode="create" />);
    fillName("SmartBin Pro");

    fireEvent.click(screen.getByRole("button", { name: "Save and publish" }));

    expect(screen.getByRole("alert")).toHaveTextContent(/before publishing/);
    expect(createProductApi).not.toHaveBeenCalled();
  });

  it("uploads a device image to MinIO and attaches its URL", async () => {
    uploadMediaApi.mockResolvedValue({
      key: "k1",
      url: "http://minio/bucket/k1.png",
      name: "k1.png",
      mimeType: "image/png",
      size: 1,
    });
    createProductApi.mockResolvedValue({});

    render(<ProductForm mode="create" />);
    fillName("SmartBin Pro");

    const file = new File(["x"], "bin.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Upload product images"), {
      target: { files: [file] },
    });

    await screen.findByAltText("Product image 1");
    expect(uploadMediaApi).toHaveBeenCalledWith(file);

    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(createProductApi).toHaveBeenCalled());
    expect(createProductApi.mock.calls[0][0].images).toEqual([
      "http://minio/bucket/k1.png",
    ]);
  });

  it("imports an image URL through the backend so it is stored in MinIO", async () => {
    uploadMediaFromUrlApi.mockResolvedValue({
      key: "k2",
      url: "http://minio/bucket/k2.png",
      name: "k2.png",
      mimeType: "image/png",
      size: 1,
    });

    render(<ProductForm mode="create" />);

    fireEvent.change(screen.getByLabelText("Image URL"), {
      target: { value: "https://example.com/bin.png" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add from URL" }));

    await screen.findByAltText("Product image 1");
    expect(uploadMediaFromUrlApi).toHaveBeenCalledWith(
      "https://example.com/bin.png",
    );
    expect(screen.getByAltText("Product image 1")).toHaveAttribute(
      "src",
      "http://minio/bucket/k2.png",
    );
  });

  it("sends one from-url request when the URL form is submitted twice before a render", async () => {
    const pending = deferred<unknown>();
    uploadMediaFromUrlApi.mockReturnValue(pending.promise);

    render(<ProductForm mode="create" />);

    const input = screen.getByLabelText("Image URL");
    fireEvent.change(input, {
      target: { value: "https://example.com/bin.png" },
    });

    // Submit the form directly (not the button) twice in one batch: the button
    // would be disabled after the first re-render, so this is the case only the
    // synchronous in-flight guard can stop.
    const form = input.closest("form") as HTMLFormElement;
    act(() => {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });

    expect(uploadMediaFromUrlApi).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Adding…" })).toBeDisabled();

    pending.resolve({
      key: "k3",
      url: "http://minio/bucket/k3.png",
      name: "k3.png",
      mimeType: "image/png",
      size: 1,
    });

    await screen.findByAltText("Product image 1");
    expect(screen.queryByAltText("Product image 2")).not.toBeInTheDocument();
    expect(uploadMediaFromUrlApi).toHaveBeenCalledTimes(1);
  });

  it("does not upload past the image limit when two drops land before a render", async () => {
    const pendings: ReturnType<typeof deferred<unknown>>[] = [];
    uploadMediaApi.mockImplementation(() => {
      const next = deferred<unknown>();
      pendings.push(next);
      return next.promise;
    });

    render(<ProductForm mode="create" />);

    const dropZone = screen
      .getByText("Drag images here, or")
      .closest(".border-dashed") as HTMLElement;
    const files = (prefix: string) =>
      Array.from(
        { length: 3 },
        (_, index) =>
          new File(["x"], `${prefix}${index}.png`, { type: "image/png" }),
      );

    // Two drops of three, before React can re-render: only five slots exist.
    act(() => {
      fireEvent.drop(dropZone, { dataTransfer: { files: files("a") } });
      fireEvent.drop(dropZone, { dataTransfer: { files: files("b") } });
    });

    // Drain the sequential upload loops, resolving each request as it starts.
    let resolved = 0;
    await waitFor(async () => {
      while (resolved < pendings.length) {
        const index = resolved++;
        pendings[index].resolve({
          key: `k${index}`,
          url: `http://minio/bucket/k${index}.png`,
          name: `k${index}.png`,
          mimeType: "image/png",
          size: 1,
        });
      }
      await Promise.resolve();
      expect(screen.getAllByAltText(/Product image \d/)).toHaveLength(5);
    });

    expect(uploadMediaApi).toHaveBeenCalledTimes(5);
  });

  it("rejects a non-http image address without calling the backend", () => {
    render(<ProductForm mode="create" />);

    fireEvent.change(screen.getByLabelText("Image URL"), {
      target: { value: "ftp://example.com/bin.png" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add from URL" }));

    expect(uploadMediaFromUrlApi).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/http/);
  });
});

describe("ProductForm edit", () => {
  it("saves edits to a published product and keeps it published", async () => {
    getProductApi.mockResolvedValue(publishedProduct);
    updateProductApi.mockResolvedValue({});

    render(<ProductForm mode="edit" productId="p1" />);

    const tagline = await screen.findByLabelText(/Tagline/);
    fireEvent.change(tagline, { target: { value: "Even smarter" } });
    expect(
      screen.getByText(/save and publish to update the live site/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save and publish" }));

    await waitFor(() => expect(updateProductApi).toHaveBeenCalledTimes(1));
    expect(updateProductApi.mock.calls[0][0]).toBe("p1");
    expect(updateProductApi.mock.calls[0][1]).toMatchObject({
      tagline: "Even smarter",
      status: "published",
      version: 3,
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/products"));
  });

  it("asks before saving a published product as a draft", async () => {
    getProductApi.mockResolvedValue(publishedProduct);
    updateProductApi.mockResolvedValue({});

    render(<ProductForm mode="edit" productId="p1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Save draft" }));

    expect(updateProductApi).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save as draft" }));

    await waitFor(() => expect(updateProductApi).toHaveBeenCalledTimes(1));
    expect(updateProductApi.mock.calls[0][1]).toMatchObject({
      status: "draft",
    });
  });

  it("asks before unpublishing a live product", async () => {
    getProductApi.mockResolvedValue(publishedProduct);
    updateProductApi.mockResolvedValue({});

    render(<ProductForm mode="edit" productId="p1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Unpublish" }));

    // An accidental click must not take the product off the public site.
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Unpublish this product?");
    expect(updateProductApi).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(updateProductApi).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Unpublish" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Unpublish",
      }),
    );

    await waitFor(() => expect(updateProductApi).toHaveBeenCalledTimes(1));
    expect(updateProductApi.mock.calls[0][1]).toMatchObject({
      status: "unpublished",
    });
  });

  it("blocks further saves after a version conflict", async () => {
    getProductApi.mockResolvedValue(publishedProduct);
    updateProductApi.mockRejectedValue(new CmsConflictError("stale"));

    render(<ProductForm mode="edit" productId="p1" />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Save and publish" }),
    );

    await screen.findByText(/changed by someone else/);
    expect(
      screen.getByRole("button", { name: "Save and publish" }),
    ).toBeDisabled();
    expect(push).not.toHaveBeenCalled();
  });
});
