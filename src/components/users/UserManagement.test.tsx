// @vitest-environment jsdom
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import UserManagement from "./UserManagement";
import * as ownerService from "../../services/owner.service";
import * as collectorService from "../../services/collector.service";
import * as userService from "../../services/user.service";
import * as authService from "../../services/auth.service";
import type { OwnerRecord } from "../../services/owner.service";
import type { CollectorRecord } from "../../services/collector.service";
import type { GenericUserRecord } from "../../services/user.service";
import type { AuthUser } from "../../services/auth.service";

vi.mock("../../services/owner.service");
vi.mock("../../services/collector.service");
vi.mock("../../services/user.service");
vi.mock("../../services/auth.service");

describe("UserManagement - Sub-Admin Data Scoping & Jurisdictional Access", () => {
  const mockFetchOwners = vi.spyOn(ownerService, "fetchOwnersApi");
  const mockFetchCollectors = vi.spyOn(collectorService, "fetchCollectorsApi");
  const mockFetchUsers = vi.spyOn(userService, "fetchUsersApi");
  const mockGetStoredUser = vi.spyOn(authService, "getStoredUser");
  const mockCanManageUsers = vi.spyOn(authService, "canManageUsers");
  const mockIsSubAdminRole = vi.spyOn(authService, "isSubAdminRole");

  beforeEach(() => {
    vi.clearAllMocks();
    mockCanManageUsers.mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();
  });

  it("sub-admin with assigned district queries scoped owners and collectors and never calls usersApi", async () => {
    const subAdminUser: AuthUser = {
      id: "sub-1",
      email: "subadmin@smartbin.io",
      role: "sub_admin",
      district: "Daun Penh",
      name: "Sub Admin DP",
    };
    mockGetStoredUser.mockReturnValue(subAdminUser);
    mockIsSubAdminRole.mockReturnValue(true);

    const ownersMock: OwnerRecord[] = [
      {
        id: "owner-dp",
        name: "Owner DP",
        email: "owner.dp@smartbin.io",
        role: "owner",
        isActive: true,
        district: "Daun Penh",
        location: "Daun Penh",
        createdAt: "2026-09-01",
      },
      {
        id: "owner-cm",
        name: "Owner CM",
        email: "owner.cm@smartbin.io",
        role: "owner",
        isActive: true,
        district: "Chamkar Mon",
        location: "Chamkar Mon",
        createdAt: "2026-09-01",
      },
    ];
    mockFetchOwners.mockResolvedValue(ownersMock);

    const collectorsMock: CollectorRecord[] = [
      {
        id: "collector-dp",
        name: "Collector DP",
        email: "collector.dp@smartbin.io",
        role: "collector",
        isActive: true,
        district: "Daun Penh",
        location: "Route 01 - Daun Penh",
        createdAt: "2026-09-01",
      },
    ];
    mockFetchCollectors.mockResolvedValue(collectorsMock);

    render(<UserManagement defaultTab="all" />);

    await waitFor(() => {
      expect(mockFetchOwners).toHaveBeenCalledWith(
        undefined,
        undefined,
        "Daun Penh",
      );
      expect(mockFetchCollectors).toHaveBeenCalledWith(
        undefined,
        undefined,
        "Daun Penh",
      );
      expect(mockFetchUsers).not.toHaveBeenCalled();
    });

    // Verify records from Daun Penh are shown and Chamkar Mon owner is filtered out
    await waitFor(() => {
      expect(screen.getByText("Owner DP")).toBeDefined();
      expect(screen.getByText("Collector DP")).toBeDefined();
      expect(screen.queryByText("Owner CM")).toBeNull();
    });
  });

  it("sub-admin with empty/null district fails closed immediately without dispatching network requests", async () => {
    const unassignedSubAdmin: AuthUser = {
      id: "sub-2",
      email: "subadmin.nodistrict@smartbin.io",
      role: "sub_admin",
      district: null,
      name: "Sub Admin Without District",
    };
    mockGetStoredUser.mockReturnValue(unassignedSubAdmin);
    mockIsSubAdminRole.mockReturnValue(true);

    render(<UserManagement defaultTab="all" />);

    await waitFor(() => {
      expect(mockFetchOwners).not.toHaveBeenCalled();
      expect(mockFetchCollectors).not.toHaveBeenCalled();
      expect(mockFetchUsers).not.toHaveBeenCalled();
    });
  });

  it("super admin fetches all collections including administrative users", async () => {
    const superAdminUser: AuthUser = {
      id: "super-1",
      email: "superadmin@smartbin.io",
      role: "super_admin",
      name: "Super Admin",
    };
    mockGetStoredUser.mockReturnValue(superAdminUser);
    mockIsSubAdminRole.mockReturnValue(false);

    mockFetchOwners.mockResolvedValue([]);
    mockFetchCollectors.mockResolvedValue([]);

    const usersMock: GenericUserRecord[] = [
      {
        id: "sub-1",
        name: "Sub Admin User",
        email: "subadmin@smartbin.io",
        role: "sub_admin",
        isActive: true,
        district: "Daun Penh",
        createdAt: "2026-09-01",
      },
    ];
    mockFetchUsers.mockResolvedValue(usersMock);

    render(<UserManagement defaultTab="all" />);

    await waitFor(() => {
      expect(mockFetchOwners).toHaveBeenCalledWith(
        undefined,
        undefined,
        undefined,
      );
      expect(mockFetchCollectors).toHaveBeenCalledWith(
        undefined,
        undefined,
        undefined,
      );
      expect(mockFetchUsers).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(screen.getByText("Sub Admin User")).toBeDefined();
    });
  });
});
