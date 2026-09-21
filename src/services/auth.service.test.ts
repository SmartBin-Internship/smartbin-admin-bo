// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  AUTH_TOKEN_STORAGE_KEY,
  AUTH_USER_STORAGE_KEY,
  AUTH_PROFILE_VERSION_STORAGE_KEY,
  getStoredToken,
  getStoredUser,
  setAuthTokens,
  logout,
  updateStoredUser,
  getProfileMutationVersion,
  fetchProfileService,
  type AuthUser,
} from "./auth.service";
import * as apiModule from "./api";

vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal<typeof apiModule>();
  return {
    ...actual,
    authenticatedFetch: vi.fn(),
  };
});

describe("auth.service - Session Integrity & Profile Hydration Protection", () => {
  const mockUserA: AuthUser = {
    id: "user-1",
    name: "Initial Name",
    email: "user1@smartbin.io",
    role: "ADMIN",
    phone: "0123456789",
    avatar_url: "https://example.com/avatar1.png",
  };

  const mockUserB: AuthUser = {
    id: "user-2",
    name: "User Two",
    email: "user2@smartbin.io",
    role: "SUPER_ADMIN",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  describe("updateStoredUser & Storage Guard", () => {
    it("does not persist or resurrect user data if user is logged out (no auth token)", () => {
      // Ensure no token in storage
      expect(getStoredToken()).toBeNull();

      const result = updateStoredUser({ name: "Ghost Update" });

      expect(result).toBeNull();
      expect(window.localStorage.getItem(AUTH_USER_STORAGE_KEY)).toBeNull();
      expect(window.sessionStorage.getItem(AUTH_USER_STORAGE_KEY)).toBeNull();
    });

    it("updates user data and bumps mutation version when user is authenticated", () => {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, "token-user-1");
      window.localStorage.setItem(
        AUTH_USER_STORAGE_KEY,
        JSON.stringify(mockUserA),
      );

      const vBefore = getProfileMutationVersion();
      const updated = updateStoredUser({
        name: "New Name",
        phone: "9876543210",
      });

      expect(updated).not.toBeNull();
      expect(updated?.name).toBe("New Name");
      expect(updated?.phone).toBe("9876543210");
      expect(getProfileMutationVersion()).toBeGreaterThan(vBefore);

      const stored = getStoredUser();
      expect(stored?.name).toBe("New Name");
    });
  });

  describe("logout", () => {
    it("clears auth tokens, auth user, and bumps mutation version", () => {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, "token-1");
      window.localStorage.setItem(
        AUTH_USER_STORAGE_KEY,
        JSON.stringify(mockUserA),
      );
      window.localStorage.setItem(AUTH_PROFILE_VERSION_STORAGE_KEY, "5");

      const vBefore = getProfileMutationVersion();
      logout();

      expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
      expect(window.localStorage.getItem(AUTH_USER_STORAGE_KEY)).toBeNull();
      expect(
        window.localStorage.getItem(AUTH_PROFILE_VERSION_STORAGE_KEY),
      ).toBeNull();
      expect(getProfileMutationVersion()).toBeGreaterThan(vBefore);
    });
  });

  describe("fetchProfileService", () => {
    it("passes AbortSignal to authenticatedFetch", async () => {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, "token-1");
      window.localStorage.setItem(
        AUTH_USER_STORAGE_KEY,
        JSON.stringify(mockUserA),
      );

      const controller = new AbortController();
      vi.mocked(apiModule.authenticatedFetch).mockResolvedValue(
        new Response(JSON.stringify({ data: mockUserA }), { status: 200 }),
      );

      await fetchProfileService({ signal: controller.signal });

      expect(apiModule.authenticatedFetch).toHaveBeenCalledWith(
        "/users/profile",
        {
          signal: controller.signal,
        },
      );
    });

    it("does not persist to auth storage when persist: false is passed", async () => {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, "token-1");
      window.localStorage.setItem(
        AUTH_USER_STORAGE_KEY,
        JSON.stringify(mockUserA),
      );

      const freshProfile: AuthUser = {
        ...mockUserA,
        name: "Remote Updated Name",
      };

      vi.mocked(apiModule.authenticatedFetch).mockResolvedValue(
        new Response(JSON.stringify({ data: freshProfile }), { status: 200 }),
      );

      const result = await fetchProfileService({ persist: false });

      expect(result?.name).toBe("Remote Updated Name");
      // Stored user should remain unmutated because persist: false was specified
      expect(getStoredUser()?.name).toBe("Initial Name");
    });

    it("persists to storage when persist is true (or default) and identity matches", async () => {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, "token-1");
      window.localStorage.setItem(
        AUTH_USER_STORAGE_KEY,
        JSON.stringify(mockUserA),
      );

      const freshProfile: AuthUser = {
        ...mockUserA,
        name: "Remote Updated Name",
      };

      vi.mocked(apiModule.authenticatedFetch).mockResolvedValue(
        new Response(JSON.stringify({ data: freshProfile }), { status: 200 }),
      );

      const result = await fetchProfileService();

      expect(result?.name).toBe("Remote Updated Name");
      expect(getStoredUser()?.name).toBe("Remote Updated Name");
    });

    it("does NOT persist if the user logged out while request was in-flight", async () => {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, "token-1");
      window.localStorage.setItem(
        AUTH_USER_STORAGE_KEY,
        JSON.stringify(mockUserA),
      );

      let resolveFetch!: (res: Response) => void;
      const delayedPromise = new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      });
      vi.mocked(apiModule.authenticatedFetch).mockReturnValue(delayedPromise);

      const fetchPromise = fetchProfileService();

      // User logs out before response arrives
      logout();
      expect(getStoredToken()).toBeNull();

      // Delayed response resolves with old user's profile
      resolveFetch(
        new Response(JSON.stringify({ data: mockUserA }), { status: 200 }),
      );
      await fetchPromise;

      // Ensure storage was not contaminated with logged-out user data
      expect(getStoredToken()).toBeNull();
      expect(getStoredUser()).toBeNull();
    });

    it("does NOT persist if session token or user changed to another user before resolving", async () => {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, "token-user-1");
      window.localStorage.setItem(
        AUTH_USER_STORAGE_KEY,
        JSON.stringify(mockUserA),
      );

      let resolveFetch!: (res: Response) => void;
      const delayedPromise = new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      });
      vi.mocked(apiModule.authenticatedFetch).mockReturnValue(delayedPromise);

      const fetchPromise = fetchProfileService();

      // User switches / logs in as User B
      setAuthTokens("token-user-2");
      window.localStorage.setItem(
        AUTH_USER_STORAGE_KEY,
        JSON.stringify(mockUserB),
      );

      // Delayed response arrives for User A
      resolveFetch(
        new Response(
          JSON.stringify({
            data: { ...mockUserA, name: "User A Late Arrival" },
          }),
          { status: 200 },
        ),
      );
      await fetchPromise;

      // Stored user must STILL be User B, not overwritten by late User A response
      const stored = getStoredUser();
      expect(stored?.id).toBe(mockUserB.id);
      expect(stored?.name).toBe(mockUserB.name);
    });

    it("does NOT persist if profile was mutated (e.g. PATCH) while hydration GET was in flight", async () => {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, "token-user-1");
      window.localStorage.setItem(
        AUTH_USER_STORAGE_KEY,
        JSON.stringify(mockUserA),
      );

      let resolveFetch!: (res: Response) => void;
      const delayedPromise = new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      });
      vi.mocked(apiModule.authenticatedFetch).mockReturnValue(delayedPromise);

      const fetchPromise = fetchProfileService();

      // While GET is in-flight, user updates their name/phone
      updateStoredUser({ name: "Brand New Saved Name", phone: "0999999999" });
      expect(getStoredUser()?.name).toBe("Brand New Saved Name");

      // Delayed GET response arrives containing OLD name
      resolveFetch(
        new Response(
          JSON.stringify({
            data: { ...mockUserA, name: "Stale Initial Name" },
          }),
          { status: 200 },
        ),
      );
      await fetchPromise;

      // The new profile update must NOT have been overwritten by the stale GET
      expect(getStoredUser()?.name).toBe("Brand New Saved Name");
      expect(getStoredUser()?.phone).toBe("0999999999");
    });

    it("handles AbortError cleanly and returns null", async () => {
      const abortError = new DOMException(
        "The user aborted a request.",
        "AbortError",
      );
      vi.mocked(apiModule.authenticatedFetch).mockRejectedValue(abortError);

      const result = await fetchProfileService();
      expect(result).toBeNull();
    });
  });
});
