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

import type { MediaItem } from "@/features/cms/media/types/media.types";
import type { CmsProduct } from "@/features/cms/products/types/product.types";
import MediaPage from "./page";

const listMediaItemsApi = vi.fn();
const deleteMediaApi = vi.fn();
const checkMediaPresence = vi.fn();
const uploadMediaApi = vi.fn();
const uploadMediaFromUrlApi = vi.fn();

vi.mock("@/services/media.service", () => ({
  listMediaItemsApi: (...args: unknown[]) => listMediaItemsApi(...args),
  deleteMediaApi: (...args: unknown[]) => deleteMediaApi(...args),
  checkMediaPresence: (...args: unknown[]) => checkMediaPresence(...args),
  uploadMediaApi: (...args: unknown[]) => uploadMediaApi(...args),
  uploadMediaFromUrlApi: (...args: unknown[]) => uploadMediaFromUrlApi(...args),
}));

const listProductsApi = vi.fn();
const getProductApi = vi.fn();
const patchProductImagesApi = vi.fn();

vi.mock("@/services/cms.service", () => ({
  listProductsApi: (...args: unknown[]) => listProductsApi(...args),
  getProductApi: (...args: unknown[]) => getProductApi(...args),
  patchProductImagesApi: (...args: unknown[]) => patchProductImagesApi(...args),
}));

const getContentMediaUsage = vi.fn();
const updateContentMediaReferences = vi.fn();
const restoreContentSnapshots = vi.fn();

vi.mock("@/features/cms/content/data/contentStore", () => ({
  getContentMediaUsage: (...args: unknown[]) => getContentMediaUsage(...args),
  updateContentMediaReferences: (...args: unknown[]) =>
    updateContentMediaReferences(...args),
  restoreContentSnapshots: (...args: unknown[]) =>
    restoreContentSnapshots(...args),
}));

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: (props: Record<string, unknown>) => <img alt="" {...props} />,
}));

const mediaItem: MediaItem = {
  id: "MEDIA-1",
  name: "hero.png",
  url: "https://cdn.example.com/hero.png",
  mimeType: "image/png",
  size: 1024,
  uploadedAt: "2026-01-01",
  usedBy: [],
  storageKey: "MEDIA-1",
};

const product: CmsProduct = {
  id: "PRODUCT-1",
  name: "SmartBin 20L",
  capacity: "20L",
  tagline: "",
  description: "",
  price: "",
  badge: "",
  releaseDate: "",
  images: [
    "https://cdn.example.com/hero.png",
    "https://cdn.example.com/other.png",
  ],
  features: [],
  benefits: [],
  specifications: [],
  applications: [],
  status: "published",
  updatedAt: "2026-01-01",
  version: 1,
};

/**
 * `applyProductImageUpdate`/`revertProductImageUpdate` re-read each product
 * live (via getProductApi) immediately before deciding what to patch, so the
 * mocks need read-your-writes semantics to exercise that logic meaningfully:
 * getProductApi returns whatever the last patchProductImagesApi call wrote.
 */
function mockStatefulProduct(initial: CmsProduct) {
  let current: CmsProduct = { ...initial, images: [...initial.images] };
  getProductApi.mockImplementation(async () => current);
  patchProductImagesApi.mockImplementation(
    async (_id: string, images: string[]) => {
      current = { ...current, images };
      return current;
    },
  );
}

async function openDeleteDialog() {
  await screen.findByText("hero.png");
  fireEvent.click(screen.getByRole("button", { name: /delete/i }));
  return screen.findByRole("dialog");
}

/** The hidden single-file input `handleReplace` listens on (the other file
 * input, used for multi-upload, carries a `multiple` attribute). */
function getReplaceFileInput(container: HTMLElement) {
  const input = Array.from(
    container.querySelectorAll<HTMLInputElement>('input[type="file"]'),
  ).find((el) => !el.multiple);
  if (!input) throw new Error("Replace file input not found");
  return input;
}

async function selectReplacementFile(container: HTMLElement) {
  await screen.findByText("hero.png");
  fireEvent.click(screen.getByRole("button", { name: /replace/i }));
  const input = getReplaceFileInput(container);
  const file = new File(["replacement"], "hero-2.png", {
    type: "image/png",
  });
  fireEvent.change(input, { target: { files: [file] } });
}

describe("Media Library delete — partial-failure compensation", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("restores every product's images if the content-reference update fails after products were already patched", async () => {
    listMediaItemsApi.mockResolvedValue([mediaItem]);
    listProductsApi.mockResolvedValue([product]);
    getContentMediaUsage.mockResolvedValue(new Map());
    mockStatefulProduct(product);
    updateContentMediaReferences.mockResolvedValue({ ok: false, stripped: [] });
    restoreContentSnapshots.mockResolvedValue(undefined);
    deleteMediaApi.mockResolvedValue(undefined);

    render(<MediaPage />);

    const dialog = await openDeleteDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(patchProductImagesApi).toHaveBeenCalledTimes(2);
    });

    // First call strips the deleted image from the product...
    expect(patchProductImagesApi).toHaveBeenNthCalledWith(
      1,
      "PRODUCT-1",
      ["https://cdn.example.com/other.png"],
      expect.any(Number),
    );
    // ...the second call is the compensating revert back to the original
    // images, since the content-reference update failed afterwards.
    expect(patchProductImagesApi).toHaveBeenNthCalledWith(
      2,
      "PRODUCT-1",
      product.images,
      expect.any(Number),
    );

    // The media object itself must never be deleted once a downstream step
    // failed, or the (now-restored) product would point at nothing.
    expect(deleteMediaApi).not.toHaveBeenCalled();

    await screen.findByText(/affected products were restored/i);
  });

  it("rolls back a product patch that already succeeded when another product's patch fails, instead of leaving it untracked", async () => {
    const productA: CmsProduct = {
      ...product,
      id: "PRODUCT-1",
      images: [
        "https://cdn.example.com/hero.png",
        "https://cdn.example.com/a.png",
      ],
    };
    const productB: CmsProduct = {
      ...product,
      id: "PRODUCT-2",
      images: [
        "https://cdn.example.com/hero.png",
        "https://cdn.example.com/b.png",
      ],
    };

    listMediaItemsApi.mockResolvedValue([mediaItem]);
    listProductsApi.mockResolvedValue([productA, productB]);
    getContentMediaUsage.mockResolvedValue(new Map());
    restoreContentSnapshots.mockResolvedValue(undefined);
    deleteMediaApi.mockResolvedValue(undefined);

    // Both products reference the deleted image. PRODUCT-1's patch succeeds;
    // PRODUCT-2's rejects — exercising the partial-failure path where
    // applyProductImageUpdate throws after already patching PRODUCT-1.
    const state = new Map<string, CmsProduct>([
      [productA.id, { ...productA, images: [...productA.images] }],
      [productB.id, { ...productB, images: [...productB.images] }],
    ]);
    getProductApi.mockImplementation(async (id: string) => state.get(id));
    patchProductImagesApi.mockImplementation(
      async (id: string, images: string[]) => {
        if (id === productB.id) {
          throw new Error("Server error");
        }
        const next = { ...state.get(id)!, images };
        state.set(id, next);
        return next;
      },
    );

    render(<MediaPage />);

    const dialog = await openDeleteDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    // PRODUCT-1 is patched to drop the deleted image...
    await waitFor(() => {
      expect(patchProductImagesApi).toHaveBeenCalledWith(
        productA.id,
        ["https://cdn.example.com/a.png"],
        expect.any(Number),
      );
    });

    // ...then, once PRODUCT-2's patch fails, PRODUCT-1's already-successful
    // change must be rolled back rather than left in place untracked.
    await waitFor(() => {
      expect(patchProductImagesApi).toHaveBeenCalledWith(
        productA.id,
        productA.images,
        expect.any(Number),
      );
    });

    // The underlying media object must never be deleted once a product patch
    // failed, or PRODUCT-2 (never actually updated) would point at nothing.
    expect(deleteMediaApi).not.toHaveBeenCalled();

    await screen.findByText(/could not update every product/i);
  });

  it("deletes the media object once every product and content patch succeeds", async () => {
    listMediaItemsApi.mockResolvedValue([mediaItem]);
    listProductsApi.mockResolvedValue([product]);
    getContentMediaUsage.mockResolvedValue(new Map());
    mockStatefulProduct(product);
    updateContentMediaReferences.mockResolvedValue({ ok: true, stripped: [] });
    restoreContentSnapshots.mockResolvedValue(undefined);
    deleteMediaApi.mockResolvedValue(undefined);

    render(<MediaPage />);

    const dialog = await openDeleteDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(deleteMediaApi).toHaveBeenCalledWith("MEDIA-1");
    });

    expect(patchProductImagesApi).toHaveBeenCalledTimes(1);
  });

  it("does not restore product/content references when the media object was deleted but the post-delete refresh fails", async () => {
    listMediaItemsApi
      .mockResolvedValueOnce([mediaItem])
      .mockRejectedValueOnce(new Error("network down"));
    listProductsApi.mockResolvedValue([product]);
    getContentMediaUsage.mockResolvedValue(new Map());
    mockStatefulProduct(product);
    updateContentMediaReferences.mockResolvedValue({ ok: true, stripped: [] });
    restoreContentSnapshots.mockResolvedValue(undefined);
    deleteMediaApi.mockResolvedValue(undefined);

    render(<MediaPage />);

    const dialog = await openDeleteDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(deleteMediaApi).toHaveBeenCalledWith("MEDIA-1");
    });

    await screen.findByText(/could not be refreshed/i);

    // Deletion already committed — restoring the snapshot would point the
    // product back at a URL that no longer exists.
    expect(patchProductImagesApi).toHaveBeenCalledTimes(1);
    expect(restoreContentSnapshots).not.toHaveBeenCalled();
    // Known committed from this side, so no read is needed to establish it.
    expect(checkMediaPresence).not.toHaveBeenCalled();
  });

  /**
   * The ambiguous case the compensation used to get wrong: MinIO removed the
   * object and the response never made it back. That rejects exactly like a
   * refused delete, so rolling back on it would re-point products and content
   * at a URL that now 404s — the dangling reference this flow exists to avoid.
   */
  it("does not restore product/content references when the delete landed but its response was lost", async () => {
    listMediaItemsApi.mockResolvedValue([mediaItem]);
    listProductsApi.mockResolvedValue([product]);
    getContentMediaUsage.mockResolvedValue(new Map());
    mockStatefulProduct(product);
    updateContentMediaReferences.mockResolvedValue({ ok: true, stripped: [] });
    restoreContentSnapshots.mockResolvedValue(undefined);
    deleteMediaApi.mockRejectedValue(new TypeError("Failed to fetch"));
    // The read that settles it: the key is gone, so the delete landed.
    checkMediaPresence.mockResolvedValue("deleted");

    render(<MediaPage />);

    const dialog = await openDeleteDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(checkMediaPresence).toHaveBeenCalledWith("MEDIA-1");
    });

    await screen.findByText(/never confirmed it/i);

    // Only the forward strip — no compensating patch back to the dead URL.
    expect(patchProductImagesApi).toHaveBeenCalledTimes(1);
    expect(patchProductImagesApi).toHaveBeenCalledWith(
      "PRODUCT-1",
      ["https://cdn.example.com/other.png"],
      expect.any(Number),
    );
    expect(restoreContentSnapshots).not.toHaveBeenCalled();
  });

  // Neither the delete nor the check got an answer. It takes the recoverable
  // half of the choice: an admin can re-attach an image, but cannot un-break
  // one pointing at an object MinIO may have already dropped.
  it("leaves references stripped when it cannot confirm whether the delete landed", async () => {
    listMediaItemsApi.mockResolvedValue([mediaItem]);
    listProductsApi.mockResolvedValue([product]);
    getContentMediaUsage.mockResolvedValue(new Map());
    mockStatefulProduct(product);
    updateContentMediaReferences.mockResolvedValue({ ok: true, stripped: [] });
    restoreContentSnapshots.mockResolvedValue(undefined);
    deleteMediaApi.mockRejectedValue(new TypeError("Failed to fetch"));
    checkMediaPresence.mockResolvedValue("unknown");

    render(<MediaPage />);

    const dialog = await openDeleteDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await screen.findByText(
      /could not confirm whether that image was deleted/i,
    );

    expect(patchProductImagesApi).toHaveBeenCalledTimes(1);
    expect(restoreContentSnapshots).not.toHaveBeenCalled();
  });

  // The other side of the same guard: an object still in the bucket means the
  // delete really did fail, and the references have to go back.
  it("restores product/content references when the object is confirmed still there", async () => {
    listMediaItemsApi.mockResolvedValue([mediaItem]);
    listProductsApi.mockResolvedValue([product]);
    getContentMediaUsage.mockResolvedValue(new Map());
    mockStatefulProduct(product);
    updateContentMediaReferences.mockResolvedValue({ ok: true, stripped: [] });
    restoreContentSnapshots.mockResolvedValue(undefined);
    deleteMediaApi.mockRejectedValue(new Error("MinIO unavailable"));
    checkMediaPresence.mockResolvedValue("present");

    render(<MediaPage />);

    const dialog = await openDeleteDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(patchProductImagesApi).toHaveBeenNthCalledWith(
        2,
        "PRODUCT-1",
        product.images,
        expect.any(Number),
      );
    });

    expect(restoreContentSnapshots).toHaveBeenCalled();
    await screen.findByText("MinIO unavailable");
  });
});

describe("Media Library delete — double-click guard", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  /**
   * The finding this covers: `isDeleting` is React state, so two confirm
   * clicks delivered before the re-render both got past the guard and ran the
   * whole delete flow. Each one strips the content references; one can then
   * fail its versioned content patch and restore its snapshot — putting the
   * references back — while the other deletes the MinIO object, leaving
   * content pointing at an image that is gone.
   *
   * Two `fireEvent.click` calls would not reproduce it: RTL flushes React
   * between them, so the second lands after the guard's state has already
   * re-rendered the dialog. A real double click delivers both DOM events
   * first, and only a flag written synchronously by the first handler stops
   * the second.
   */
  it("runs the delete flow once when the confirm is double-clicked", async () => {
    listMediaItemsApi.mockResolvedValue([mediaItem]);
    listProductsApi.mockResolvedValue([product]);
    getContentMediaUsage.mockResolvedValue(new Map());
    mockStatefulProduct(product);
    updateContentMediaReferences.mockResolvedValue({ ok: true, stripped: [] });
    restoreContentSnapshots.mockResolvedValue(undefined);
    deleteMediaApi.mockResolvedValue(undefined);

    render(<MediaPage />);

    const dialog = await openDeleteDialog();
    const confirm = within(dialog).getByRole("button", { name: "Delete" });
    act(() => {
      confirm.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      confirm.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    await waitFor(() => {
      expect(deleteMediaApi).toHaveBeenCalledWith("MEDIA-1");
    });

    expect(deleteMediaApi).toHaveBeenCalledTimes(1);
    expect(updateContentMediaReferences).toHaveBeenCalledTimes(1);
    expect(patchProductImagesApi).toHaveBeenCalledTimes(1);
  });
});

describe("Media Library replace", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("surfaces it, rather than silently orphaning the file, when the old object can't be deleted after the swap is committed", async () => {
    listMediaItemsApi.mockResolvedValue([mediaItem]);
    listProductsApi.mockResolvedValue([product]);
    getContentMediaUsage.mockResolvedValue(new Map());
    mockStatefulProduct(product);
    updateContentMediaReferences.mockResolvedValue({ ok: true, stripped: [] });
    uploadMediaApi.mockResolvedValue({
      key: "MEDIA-2",
      url: "https://cdn.example.com/hero-2.png",
      name: "hero-2.png",
      mimeType: "image/png",
      size: 2048,
    });
    // The old object's own deletion — the step this finding is about —
    // rejects even though everything before it (upload, product/content
    // reference updates) already succeeded.
    deleteMediaApi.mockRejectedValue(new Error("MinIO unavailable"));

    const { container } = render(<MediaPage />);
    await selectReplacementFile(container);

    await waitFor(() => {
      expect(deleteMediaApi).toHaveBeenCalledWith("MEDIA-1");
    });

    // References were already switched to the replacement, so the failed
    // delete must not roll product references back to the old URL.
    expect(patchProductImagesApi).toHaveBeenCalledWith(
      "PRODUCT-1",
      expect.arrayContaining(["https://cdn.example.com/hero-2.png"]),
      expect.any(Number),
    );
    expect(patchProductImagesApi).toHaveBeenCalledTimes(1);

    // The failure must be surfaced, not swallowed.
    await screen.findByText(/old file could not be removed from storage/i);
  });

  it("reports success with no error once the old object is deleted after a successful swap", async () => {
    listMediaItemsApi.mockResolvedValue([mediaItem]);
    listProductsApi.mockResolvedValue([product]);
    getContentMediaUsage.mockResolvedValue(new Map());
    mockStatefulProduct(product);
    updateContentMediaReferences.mockResolvedValue({ ok: true, stripped: [] });
    uploadMediaApi.mockResolvedValue({
      key: "MEDIA-2",
      url: "https://cdn.example.com/hero-2.png",
      name: "hero-2.png",
      mimeType: "image/png",
      size: 2048,
    });
    deleteMediaApi.mockResolvedValue(undefined);

    const { container } = render(<MediaPage />);
    await selectReplacementFile(container);

    await waitFor(() => {
      expect(deleteMediaApi).toHaveBeenCalledWith("MEDIA-1");
    });

    expect(
      screen.queryByText(/old file could not be removed/i),
    ).not.toBeInTheDocument();
  });
});
