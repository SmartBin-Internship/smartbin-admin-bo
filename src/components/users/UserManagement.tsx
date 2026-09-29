"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- Legacy user APIs return role-dependent payloads. */

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Crown,
  User as UserIcon,
  Mail,
  Phone,
  Plus,
  X,
  Lock,
  MapPin,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldAlert,
  Power,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  Download,
  FileText,
  ChevronDown,
  Check,
  PlusCircle,
  Hash,
  Copy,
} from "lucide-react";
import { exportToCSV, exportToPDF } from "@/utils/userExport.utils";
import {
  fetchOwnersApi,
  createOwnerApi,
  updateOwnerApi,
  toggleOwnerStatusApi,
  deleteOwnerApi,
} from "../../services/owner.service";
import {
  fetchCollectorsApi,
  createCollectorApi,
  updateCollectorApi,
  deleteCollectorApi,
} from "../../services/collector.service";
import {
  fetchUsersApi,
  createUserApi,
  updateUserApi,
  deleteUserApi,
  toggleUserStatusApi,
} from "../../services/user.service";
import {
  getStoredUser,
  canManageUsers,
  isSubAdminRole,
  getAvatarUrl,
} from "../../services/auth.service";
import {
  isMatchingDistrict,
  extractDistrictFromLocation,
} from "../../utils/district.utils";

export type UserRole = "owner" | "collector" | "sub_admin";
export type TabKey = "all" | UserRole;

export type UserRecord = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: "Active" | "Invited" | "Suspended";
  location: string;
  district?: string | null;
  avatar_url?: string | null;
  createdAt: string;
};

const ITEMS_PER_PAGE = 8;

export const OWNER_LOCATIONS = [
  "Daun Penh",
  "Chamkar Mon",
  "Toul Kork",
  "7 Makara",
  "Sen Sok",
  "Meanchey",
  "Chroy Changvar",
  "Boeung Keng Kang",
  "Por Senchey",
  "Dangkao",
  "Russey Keo",
  "Chbar Ampov",
];

export const COLLECTOR_LOCATIONS = [
  "Route 01 - Daun Penh",
  "Route 02 - Chamkar Mon",
  "Route 03 - Toul Kork",
  "Route 04 - Sen Sok",
  "Route 05 - Meanchey",
  "Route 06 - Chroy Changvar",
  "Route 07 - Boeung Keng Kang",
  "Route 08 - Por Senchey",
  "Route 09 - Russey Keo",
  "Route 10 - Chbar Ampov",
];

interface LocationSelectProps {
  value: string;
  onChange: (val: string) => void;
  role: UserRole;
  placeholder?: string;
  districtScope?: string | null;
}

function LocationSelect({
  value,
  onChange,
  role,
  placeholder = "Select Location",
  districtScope,
}: LocationSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customInput, setCustomInput] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const baseLocations =
    role === "collector" ? COLLECTOR_LOCATIONS : OWNER_LOCATIONS;

  const locations = districtScope
    ? role === "collector"
      ? (() => {
          const matched = baseLocations.filter((l) =>
            l.toLowerCase().includes(districtScope.toLowerCase()),
          );
          return matched.length > 0 ? matched : [`Route 01 - ${districtScope}`];
        })()
      : [districtScope]
    : baseLocations;

  // For owner when districtScope is provided, ensure value stays synced to districtScope
  useEffect(() => {
    if (districtScope && role === "owner" && value !== districtScope) {
      onChange(districtScope);
    }
  }, [districtScope, role, value, onChange]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectOption = (loc: string) => {
    onChange(loc);
    setIsCustomMode(false);
    setIsOpen(false);
  };

  const handleCustomSubmit = () => {
    if (customInput.trim()) {
      onChange(customInput.trim());
      setIsCustomMode(false);
      setIsOpen(false);
    }
  };

  // If sub-admin is creating/managing an Owner account, the district is strictly locked to their jurisdiction
  if (districtScope && role === "owner") {
    return (
      <div className="relative w-full">
        <div className="flex w-full items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50/80 py-2.5 px-3.5 text-left text-sm text-zinc-900 dark:border-zinc-800 dark:bg-[#1c1c1e]/60 dark:text-zinc-100 cursor-not-allowed select-none">
          <div className="flex items-center gap-2.5 truncate">
            <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {districtScope}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Lock className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
          </div>
        </div>
        <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
          Sub-admins can only provision and manage owners within their
          designated district ({districtScope}).
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full" ref={containerRef}>
      {isCustomMode ? (
        <div className="relative flex items-center gap-1.5 animate-in fade-in zoom-in-95 duration-200">
          <div className="relative flex-1">
            <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-500 animate-bounce" />
            <input
              type="text"
              autoFocus
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleCustomSubmit();
                }
              }}
              placeholder="Custom location..."
              className="w-full rounded-xl border border-blue-500 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-[#1c1c1e] dark:text-zinc-100"
            />
          </div>
          <button
            type="button"
            onClick={handleCustomSubmit}
            className="rounded-xl bg-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white transition-transform active:scale-95 hover:bg-blue-700 shrink-0"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => setIsCustomMode(false)}
            className="rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-zinc-500 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#1c1c1e] dark:text-zinc-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className={`group flex w-full items-center justify-between rounded-xl border bg-white py-2.5 px-3.5 text-left text-sm text-zinc-900 transition-all duration-200 ease-out dark:bg-[#1c1c1e] dark:text-zinc-100 ${
              isOpen
                ? "border-zinc-400 ring-4 ring-zinc-400/10 dark:border-zinc-600 dark:ring-zinc-500/10 scale-[1.005]"
                : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700"
            }`}
          >
            <div className="flex items-center gap-2.5 truncate">
              <MapPin className="h-4 w-4 text-zinc-400 dark:text-zinc-400 shrink-0 transition-transform duration-200 group-hover:scale-110" />
              <span
                className={
                  value
                    ? "text-zinc-900 dark:text-zinc-100 font-medium truncate"
                    : "text-zinc-400 truncate"
                }
              >
                {value || placeholder}
              </span>
            </div>
            <ChevronDown
              className={`h-4 w-4 text-zinc-400 dark:text-zinc-400 transition-transform duration-300 ease-in-out shrink-0 ${isOpen ? "rotate-180" : ""}`}
            />
          </button>

          {isOpen && (
            <div className="absolute left-0 top-full z-50 mt-2 w-full rounded-[20px] border border-zinc-200/90 bg-white p-2 shadow-2xl shadow-black/30 dark:border-zinc-800/90 dark:bg-[#232326] animate-in fade-in-0 slide-in-from-top-2 zoom-in-95 duration-200 ease-out origin-top">
              <div className="flex items-center justify-between px-3 py-1.5 border-b border-zinc-150 dark:border-zinc-800/80 mb-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {role === "collector"
                    ? "Collector Routes"
                    : "Owner Districts"}
                </span>
                <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-[#343437] dark:text-zinc-200">
                  {role === "collector" ? "Collector" : "Owner"}
                </span>
              </div>

              <div className="max-h-56 overflow-y-auto space-y-1 custom-scrollbar pr-1">
                {locations.map((loc) => {
                  const isSelected = value === loc;
                  return (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => handleSelectOption(loc)}
                      className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium transition-all duration-150 ease-out ${
                        isSelected
                          ? "bg-zinc-100 text-zinc-900 dark:bg-[#343437] dark:text-white font-semibold shadow-xs"
                          : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-[#2c2c2e] dark:hover:text-white"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <MapPin className="h-4 w-4 text-zinc-400 dark:text-zinc-400 shrink-0 transition-transform duration-150" />
                        <span className="truncate">{loc}</span>
                      </div>
                      {isSelected && (
                        <Check className="h-4 w-4 text-zinc-600 dark:text-zinc-300 shrink-0 animate-in zoom-in-50 duration-150" />
                      )}
                    </button>
                  );
                })}
              </div>

              {!districtScope && (
                <div className="mt-1.5 border-t border-zinc-150 pt-1.5 dark:border-zinc-800/80">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomInput(
                        value && !locations.includes(value) ? value : "",
                      );
                      setIsCustomMode(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-[#2c2c2e] dark:hover:text-white transition-colors"
                  >
                    <PlusCircle className="h-4 w-4 text-zinc-400 dark:text-zinc-400 shrink-0" />
                    <span>+ Add custom location</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
      {districtScope && role === "collector" && (
        <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
          Collector routes restricted to {districtScope} district jurisdiction.
        </p>
      )}
    </div>
  );
}

interface StatusSelectProps {
  value: UserRecord["status"];
  onChange: (val: UserRecord["status"]) => void;
}

function StatusSelect({ value, onChange }: StatusSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const options: { label: string; value: UserRecord["status"]; icon: any }[] = [
    { label: "Active", value: "Active", icon: Power },
    { label: "Invited", value: "Invited", icon: Mail },
    { label: "Suspended", value: "Suspended", icon: X },
  ];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedOption = options.find((o) => o.value === value) || options[0];
  const SelectedIcon = selectedOption.icon;

  return (
    <div className="relative w-full" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`group flex w-full items-center justify-between rounded-xl border bg-white py-2.5 px-3.5 text-left text-sm font-medium text-zinc-900 transition-all duration-200 ease-out dark:bg-[#1c1c1e] dark:text-zinc-100 ${
          isOpen
            ? "border-zinc-400 ring-4 ring-zinc-400/10 dark:border-zinc-600 dark:ring-zinc-500/10 scale-[1.005]"
            : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700"
        }`}
      >
        <div className="flex items-center gap-2.5 truncate">
          <SelectedIcon className="h-4 w-4 text-zinc-400 dark:text-zinc-400 shrink-0" />
          <span>{selectedOption.label}</span>
        </div>
        <ChevronDown
          className={`h-4 w-4 text-zinc-400 dark:text-zinc-400 transition-transform duration-300 ease-in-out shrink-0 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full z-50 mt-2 w-full rounded-[20px] border border-zinc-200/90 bg-white p-2 shadow-2xl shadow-black/30 dark:border-zinc-800/90 dark:bg-[#232326] animate-in fade-in-0 slide-in-from-top-2 zoom-in-95 duration-200 ease-out origin-top">
          <div className="space-y-1">
            {options.map((opt) => {
              const Icon = opt.icon;
              const isSelected = value === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium transition-all duration-150 ease-out ${
                    isSelected
                      ? "bg-zinc-100 text-zinc-900 dark:bg-[#343437] dark:text-white font-semibold"
                      : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-[#2c2c2e] dark:hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon className="h-4 w-4 text-zinc-400 dark:text-zinc-400 shrink-0" />
                    <span>{opt.label}</span>
                  </div>
                  {isSelected && (
                    <Check className="h-4 w-4 text-zinc-600 dark:text-zinc-300 shrink-0 animate-in zoom-in-50 duration-150" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const roleMeta: Record<
  UserRole,
  { label: string; className: string; icon: typeof UserIcon }
> = {
  sub_admin: {
    label: "Sub-Admin",
    className:
      "bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800/50",
    icon: ShieldAlert,
  },
  owner: {
    label: "Owner",
    className:
      "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50",
    icon: Crown,
  },
  collector: {
    label: "Collector",
    className:
      "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50",
    icon: UserIcon,
  },
};

const statusClassName: Record<UserRecord["status"], string> = {
  Active:
    "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800/50",
  Invited:
    "bg-zinc-100 text-zinc-700 border border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  Suspended:
    "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-800/50",
};

interface UserManagementProps {
  defaultTab?: TabKey;
}

export default function UserManagement({
  defaultTab = "all",
}: UserManagementProps) {
  const currentUser = getStoredUser();
  const canAccess = !currentUser || canManageUsers(currentUser.role);
  const isSubAdmin = isSubAdminRole(currentUser?.role);

  const [records, setRecords] = useState<UserRecord[]>([]);
  const initialTab =
    isSubAdmin && defaultTab === "sub_admin" ? "all" : defaultTab;
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Location Filter State
  const [selectedLocationFilter, setSelectedLocationFilter] =
    useState<string>("all");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        filterDropdownRef.current &&
        !filterDropdownRef.current.contains(event.target as Node)
      ) {
        setIsFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Modal States
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // Batch Selection State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  // Selected Record for Edit / View / Delete
  const [selectedRecord, setSelectedRecord] = useState<UserRecord | null>(null);

  // Create Form State
  const [createRole, setCreateRole] = useState<UserRole>("owner");
  const [createFormData, setCreateFormData] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    location: "",
  });
  const [showPassword, setShowPassword] = useState(false);

  // Edit Form State
  const [editFormData, setEditFormData] = useState({
    name: "",
    email: "",
    phone: "",
    location: "",
    status: "Active" as UserRecord["status"],
  });

  // Action Loading & Feedback State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  }, []);

  // Data Sync & Loading State
  const [loading, setLoading] = useState(true);

  // Sync data with backend API
  const loadData = useCallback(async () => {
    if (!canAccess) {
      setLoading(false);
      return;
    }

    const assignedDistrict = isSubAdmin
      ? currentUser?.district?.trim() || null
      : null;

    // 1. Enforce strict district jurisdiction prerequisite BEFORE dispatching network requests.
    // Sub-Administrators without an assigned district must fail closed immediately without fetching any data.
    if (isSubAdmin && !assignedDistrict) {
      setRecords([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      // 2. Fetch only role-appropriate collections:
      // - Sub-Admins strictly query Owner and Collector collections scoped to their designated district.
      // - Administrative users (usersApi) must NEVER be fetched by Sub-Administrators.
      const ownersPromise = fetchOwnersApi(
        undefined,
        undefined,
        isSubAdmin ? assignedDistrict || undefined : undefined,
      );
      const collectorsPromise = fetchCollectorsApi(
        undefined,
        undefined,
        isSubAdmin ? assignedDistrict || undefined : undefined,
      );
      const usersPromise = !isSubAdmin ? fetchUsersApi() : null;

      // Use Promise.allSettled to independently track success/failure
      const results = await Promise.allSettled(
        usersPromise
          ? [ownersPromise, collectorsPromise, usersPromise]
          : [ownersPromise, collectorsPromise],
      );

      const ownersResult = results[0];
      const collectorsResult = results[1];
      const usersResult = usersPromise ? results[2] : null;

      const failedRoles: string[] = [];
      let nextRecords: UserRecord[] = [];

      // 1. Handle Owners
      if (ownersResult.status === "fulfilled") {
        const ownersData = Array.isArray(ownersResult.value)
          ? ownersResult.value
          : (ownersResult.value as any)?.data || [];

        let mappedOwners: UserRecord[] = ownersData.map((o: any) => ({
          id: o.id,
          name: o.name,
          email: o.email,
          phone: o.phone || "",
          role: "owner",
          status: o.isActive ? "Active" : "Suspended",
          location: o.location || o.district || "",
          district:
            o.district || extractDistrictFromLocation(o.location) || null,
          avatar_url: o.avatar_url || null,
          createdAt: o.createdAt
            ? new Date(o.createdAt).toISOString().split("T")[0]
            : new Date().toISOString().split("T")[0],
        }));

        if (isSubAdmin && assignedDistrict) {
          mappedOwners = mappedOwners.filter((r) =>
            isMatchingDistrict(assignedDistrict, r.district),
          );
        }

        nextRecords = nextRecords.concat(mappedOwners);
      } else {
        failedRoles.push("Owners");
        setRecords((prev) => {
          let cachedOwners = prev.filter((r) => r.role === "owner");
          if (isSubAdmin && assignedDistrict) {
            cachedOwners = cachedOwners.filter((r) =>
              isMatchingDistrict(assignedDistrict, r.district),
            );
          }
          nextRecords = nextRecords.concat(cachedOwners);
          return prev;
        });
      }

      // 2. Handle Collectors
      if (collectorsResult.status === "fulfilled") {
        const collectorsData = Array.isArray(collectorsResult.value)
          ? collectorsResult.value
          : (collectorsResult.value as any)?.data || [];

        let mappedCollectors: UserRecord[] = collectorsData.map((c: any) => ({
          id: c.id,
          name: c.name,
          email: c.email,
          phone: c.phone || "",
          role: "collector",
          status: c.isActive ? "Active" : "Suspended",
          location: c.location || "",
          district:
            c.district || extractDistrictFromLocation(c.location) || null,
          avatar_url: c.avatar_url || null,
          createdAt: c.createdAt
            ? new Date(c.createdAt).toISOString().split("T")[0]
            : new Date().toISOString().split("T")[0],
        }));

        if (isSubAdmin && assignedDistrict) {
          mappedCollectors = mappedCollectors.filter((r) =>
            isMatchingDistrict(assignedDistrict, r.district),
          );
        }

        nextRecords = nextRecords.concat(mappedCollectors);
      } else {
        failedRoles.push("Collectors");
        setRecords((prev) => {
          let cachedCollectors = prev.filter((r) => r.role === "collector");
          if (isSubAdmin && assignedDistrict) {
            cachedCollectors = cachedCollectors.filter((r) =>
              isMatchingDistrict(assignedDistrict, r.district),
            );
          }
          nextRecords = nextRecords.concat(cachedCollectors);
          return prev;
        });
      }

      // 3. Handle Sub-Admins (Super Admin only)
      if (!isSubAdmin && usersResult) {
        if (usersResult.status === "fulfilled") {
          const usersData = Array.isArray(usersResult.value)
            ? usersResult.value
            : (usersResult.value as any)?.data || [];

          const subAdminsData = usersData.filter((u: any) => {
            const r = String(u.role).toLowerCase();
            return r === "sub_admin" || r === "sub-admin";
          });

          const mappedSubAdmins: UserRecord[] = subAdminsData.map((s: any) => ({
            id: s.id,
            name: s.name,
            email: s.email,
            phone: s.phone || "",
            role: "sub_admin",
            status: s.isActive ? "Active" : "Suspended",
            location: s.district || s.location || "",
            district:
              s.district || extractDistrictFromLocation(s.location) || null,
            avatar_url: s.avatar_url || null,
            createdAt: s.createdAt
              ? new Date(s.createdAt).toISOString().split("T")[0]
              : new Date().toISOString().split("T")[0],
          }));
          nextRecords = nextRecords.concat(mappedSubAdmins);
        } else {
          failedRoles.push("Sub-Admins");
          setRecords((prev) => {
            nextRecords = nextRecords.concat(
              prev.filter((r) => r.role === "sub_admin"),
            );
            return prev;
          });
        }
      }

      // 4. Guarantee strict fail-closed district jurisdiction enforcement
      if (isSubAdmin) {
        if (!assignedDistrict) {
          nextRecords = [];
        } else {
          nextRecords = nextRecords.filter((r) => {
            if (r.role === "sub_admin") return false;
            return isMatchingDistrict(assignedDistrict, r.district);
          });
        }
      }

      // 5. Commit state and notify if any API failed
      setRecords(nextRecords);

      if (failedRoles.length > 0) {
        showToast(
          `Warning: Failed to sync ${failedRoles.join(" and ")}. Displaying cached data.`,
        );
      }
    } catch (err: any) {
      console.error("Critical failure in loadData:", err);
      showToast("Critical error loading user data.");
    } finally {
      setLoading(false);
    }
  }, [showToast, canAccess, isSubAdmin, currentUser?.district]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadData();
      }
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  // Sync tab if defaultTab changes externally without effect setState
  const [prevDefaultTab, setPrevDefaultTab] = useState(defaultTab);
  if (prevDefaultTab !== defaultTab) {
    setPrevDefaultTab(defaultTab);
    setActiveTab(defaultTab);
  }

  // Reset page to 1 on tab or search change during render
  const [prevSearchTerm, setPrevSearchTerm] = useState(searchTerm);
  const [prevActiveTab, setPrevActiveTab] = useState(activeTab);
  if (prevSearchTerm !== searchTerm || prevActiveTab !== activeTab) {
    setPrevSearchTerm(searchTerm);
    setPrevActiveTab(activeTab);
    setCurrentPage(1);
  }

  // ---------------------------------------------------------------------------
  // CREATE HANDLER
  // ---------------------------------------------------------------------------
  const handleOpenCreateModal = (role?: UserRole) => {
    let selectedRole = role || (activeTab !== "all" ? activeTab : "owner");
    if (isSubAdmin && selectedRole === "sub_admin") {
      selectedRole = "owner";
    }
    const defaultLocation =
      isSubAdmin && currentUser?.district
        ? selectedRole === "collector"
          ? COLLECTOR_LOCATIONS.find((l) =>
              l.toLowerCase().includes(currentUser.district!.toLowerCase()),
            ) || `Route 01 - ${currentUser.district}`
          : currentUser.district
        : selectedRole === "collector"
          ? COLLECTOR_LOCATIONS[0]
          : OWNER_LOCATIONS[0];

    setCreateRole(selectedRole);
    setCreateFormData({
      name: "",
      email: "",
      password: "",
      phone: "",
      location: defaultLocation,
    });
    setFormError(null);
    setIsCreateModalOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!createFormData.name.trim()) {
      setFormError("Full name is required.");
      return;
    }
    if (!createFormData.email.trim()) {
      setFormError("Email address is required.");
      return;
    }
    if (!createFormData.password) {
      setFormError("Password is required.");
      return;
    }
    if (createFormData.password.length < 8) {
      setFormError("Password must be at least 8 characters long.");
      return;
    }

    setIsSubmitting(true);

    try {
      // 1. Build backward-compatible base payload
      const payload: any = {
        name: createFormData.name.trim(),
        email: createFormData.email.trim(),
        password: createFormData.password,
      };

      if (createFormData.phone.trim()) {
        payload.phone = createFormData.phone.trim();
      }

      if (createFormData.location.trim()) {
        payload.location = createFormData.location.trim();
      }

      // Enforce strict district jurisdiction for Sub-Admin
      if (isSubAdmin) {
        const subAdminDistrict = currentUser?.district?.trim();
        if (!subAdminDistrict) {
          setFormError(
            "Sub-Administrator does not have an assigned district jurisdiction.",
          );
          setIsSubmitting(false);
          return;
        }
        if (createRole === "owner") {
          payload.location = subAdminDistrict;
          payload.district = subAdminDistrict;
        } else if (createRole === "collector") {
          if (!payload.location) {
            payload.location = `Route 01 - ${subAdminDistrict}`;
          }
          payload.district = subAdminDistrict;
        }
      }

      // 2. Send request
      if (createRole === "owner") {
        await createOwnerApi(payload);
      } else if (createRole === "sub_admin") {
        await createUserApi({
          ...payload,
          role: "sub_admin" as any,
          district: payload.location,
        });
      } else {
        await createCollectorApi(payload);
      }

      showToast(
        `Successfully created ${roleMeta[createRole].label} account for ${createFormData.name}`,
      );
      setCurrentPage(1); // Show latest on Page 1

      if (activeTab !== "all" && activeTab !== createRole) {
        setActiveTab(createRole);
      }

      setIsCreateModalOpen(false);
      await loadData();
    } catch (err: any) {
      setFormError(
        err.message || "Failed to create account on backend database.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // EDIT HANDLER
  // ---------------------------------------------------------------------------
  const handleOpenEditModal = (record: UserRecord) => {
    if (isSubAdmin && record.role === "sub_admin") {
      showToast("You do not have permission to edit administrative accounts.");
      return;
    }
    if (
      isSubAdmin &&
      (!currentUser?.district?.trim() ||
        !isMatchingDistrict(currentUser.district, record.district))
    ) {
      showToast(
        "You do not have permission to edit users outside your designated district.",
      );
      return;
    }
    setSelectedRecord(record);
    setEditFormData({
      name: record.name,
      email: record.email,
      phone: record.phone,
      location: record.location,
      status: record.status,
    });
    setFormError(null);
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setFormError(null);

    if (!editFormData.name.trim()) {
      setFormError("Name is required.");
      return;
    }
    if (!editFormData.email.trim()) {
      setFormError("Email is required.");
      return;
    }

    setIsSubmitting(true);

    try {
      const isActiveBool = editFormData.status === "Active";

      // 1. Build base payload (Force null for phone to erase if empty)
      const payload: any = {
        name: editFormData.name.trim(),
        email: editFormData.email.trim(),
        phone: editFormData.phone.trim() || null,
      };

      // 2. Conditionally attach location
      if (editFormData.location.trim()) {
        payload.location = editFormData.location.trim();
      }

      // Enforce sub-admin district jurisdiction
      if (isSubAdmin) {
        if (
          !currentUser?.district?.trim() ||
          !isMatchingDistrict(currentUser.district, selectedRecord.district)
        ) {
          showToast(
            "You do not have permission to edit users outside your designated district.",
          );
          setIsSubmitting(false);
          return;
        }
        if (selectedRecord.role === "owner") {
          payload.location = currentUser.district.trim();
          payload.district = currentUser.district.trim();
        } else if (selectedRecord.role === "collector") {
          payload.district = currentUser.district.trim();
        }
      }

      // 3. Send requests based on role
      if (selectedRecord.role === "owner") {
        await updateOwnerApi(selectedRecord.id, payload);

        if (selectedRecord.status !== editFormData.status) {
          await toggleOwnerStatusApi(selectedRecord.id, isActiveBool);
        }
      } else if (selectedRecord.role === "sub_admin") {
        await updateUserApi(selectedRecord.id, {
          name: editFormData.name.trim(),
          email: editFormData.email.trim(),
          phone: editFormData.phone.trim() || null,
          location: editFormData.location.trim() || null,
          district: editFormData.location.trim() || null,
          isActive: isActiveBool,
        });
      } else {
        payload.isActive = isActiveBool;
        await updateCollectorApi(selectedRecord.id, payload);
      }

      showToast(`Updated details for ${editFormData.name}`);
      setIsEditModalOpen(false);
      setSelectedRecord(null);
      await loadData();
    } catch (err: any) {
      setFormError(
        err.message || "Failed to update record on backend database.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // QUICK TOGGLE STATUS
  // ---------------------------------------------------------------------------
  const handleQuickToggleStatus = async (record: UserRecord) => {
    if (isSubAdmin && record.role === "sub_admin") {
      showToast(
        "You do not have permission to change status of administrative accounts.",
      );
      return;
    }
    if (
      isSubAdmin &&
      (!currentUser?.district?.trim() ||
        !isMatchingDistrict(currentUser.district, record.district))
    ) {
      showToast(
        "You do not have permission to modify users outside your designated district.",
      );
      return;
    }
    const newIsActive = record.status !== "Active";
    const newStatusStr = newIsActive ? "Active" : "Suspended";
    try {
      if (record.role === "owner") {
        await toggleOwnerStatusApi(record.id, newIsActive);
      } else if (record.role === "sub_admin") {
        await toggleUserStatusApi(record.id, newIsActive);
      } else {
        await updateCollectorApi(record.id, { isActive: newIsActive });
      }
      showToast(`Account status for ${record.name} changed to ${newStatusStr}`);
      await loadData();
    } catch (err: any) {
      showToast(`Failed to update status: ${err.message}`);
    }
  };

  // ---------------------------------------------------------------------------
  // DELETE HANDLERS
  // ---------------------------------------------------------------------------
  const handleOpenDeleteModal = (record: UserRecord) => {
    if (isSubAdmin && record.role === "sub_admin") {
      showToast(
        "You do not have permission to delete administrative accounts.",
      );
      return;
    }
    if (
      isSubAdmin &&
      (!currentUser?.district?.trim() ||
        !isMatchingDistrict(currentUser.district, record.district))
    ) {
      showToast(
        "You do not have permission to delete users outside your designated district.",
      );
      return;
    }
    setSelectedRecord(record);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedRecord) return;
    if (
      isSubAdmin &&
      (!currentUser?.district?.trim() ||
        !isMatchingDistrict(currentUser.district, selectedRecord.district))
    ) {
      showToast(
        "You do not have permission to delete users outside your designated district.",
      );
      return;
    }
    setIsSubmitting(true);

    try {
      if (selectedRecord.role === "owner") {
        await deleteOwnerApi(selectedRecord.id);
      } else if (selectedRecord.role === "sub_admin") {
        await deleteUserApi(selectedRecord.id);
      } else {
        await deleteCollectorApi(selectedRecord.id);
      }

      showToast(`Deleted ${selectedRecord.name}`);
      setIsDeleteModalOpen(false);
      setSelectedRecord(null);
      await loadData();
    } catch (err: any) {
      showToast(`Failed to delete record: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // VIEW DETAILS HANDLER
  // ---------------------------------------------------------------------------
  const handleOpenViewModal = (record: UserRecord) => {
    setSelectedRecord(record);
    setIsViewModalOpen(true);
  };

  const [copiedId, setCopiedId] = useState(false);

  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(true);
    showToast("ID copied to clipboard");
    setTimeout(() => setCopiedId(false), 2000);
  };

  // ---------------------------------------------------------------------------
  // BATCH SELECTION HANDLERS
  // ---------------------------------------------------------------------------
  const handleToggleSelectAll = () => {
    if (paginatedRecords.length === 0) return;
    const currentIds = paginatedRecords.map((r) => r.id);
    const allSelected = currentIds.every((id) => selectedUserIds.includes(id));
    if (allSelected) {
      setSelectedUserIds((prev) =>
        prev.filter((id) => !currentIds.includes(id)),
      );
    } else {
      setSelectedUserIds((prev) =>
        Array.from(new Set([...prev, ...currentIds])),
      );
    }
  };

  const handleToggleSelectRow = (id: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleConfirmBatchDelete = async () => {
    if (selectedUserIds.length === 0) return;
    setIsSubmitting(true);

    try {
      const recordsToDelete = records.filter(
        (r) =>
          selectedUserIds.includes(r.id) &&
          (!isSubAdmin ||
            (r.role !== "sub_admin" &&
              Boolean(currentUser?.district?.trim()) &&
              isMatchingDistrict(currentUser?.district, r.district))),
      );

      const results = await Promise.allSettled(
        recordsToDelete.map((r) => {
          if (r.role === "owner") return deleteOwnerApi(r.id).then(() => r.id);
          if (r.role === "sub_admin")
            return deleteUserApi(r.id).then(() => r.id);
          return deleteCollectorApi(r.id).then(() => r.id);
        }),
      );

      const succeededIds: string[] = [];
      const failedIds: string[] = [];

      results.forEach((res, idx) => {
        if (res.status === "fulfilled") {
          succeededIds.push(recordsToDelete[idx].id);
        } else {
          failedIds.push(recordsToDelete[idx].id);
        }
      });

      await loadData();

      if (failedIds.length === 0) {
        showToast(`Successfully removed all ${succeededIds.length} member(s).`);
        setSelectedUserIds([]);
        setIsSelectionMode(false);
        setIsBatchDeleteModalOpen(false);
      } else if (succeededIds.length > 0) {
        showToast(
          `Removed ${succeededIds.length} member(s), but ${failedIds.length} failed to delete.`,
        );
        setSelectedUserIds(failedIds);
        setIsBatchDeleteModalOpen(false);
      } else {
        showToast(`Failed to delete selected members. Please try again.`);
      }
    } catch (err: any) {
      showToast(`Error during batch delete: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // FILTERING, SORTING (LATEST TO OLDEST) & PAGINATION (8 PER PAGE)
  // ---------------------------------------------------------------------------
  const availableLocations = Array.from(
    new Set(records.map((r) => r.location)),
  ).filter(Boolean);

  const filteredAndSortedRecords = records
    .filter((record) => {
      const matchesTab = activeTab === "all" || record.role === activeTab;
      const matchesLocation =
        selectedLocationFilter === "all" ||
        record.location === selectedLocationFilter;
      const query = searchTerm.trim().toLowerCase();
      const matchesSearch =
        query.length === 0 ||
        [record.name, record.email, record.phone, record.location, record.role]
          .join(" ")
          .toLowerCase()
          .includes(query);

      return matchesTab && matchesLocation && matchesSearch;
    })
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

  const totalRecords = filteredAndSortedRecords.length;
  const totalPages = Math.ceil(totalRecords / ITEMS_PER_PAGE) || 1;

  // Pagination bounds safety
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (validCurrentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, totalRecords);

  const paginatedRecords = filteredAndSortedRecords.slice(startIndex, endIndex);

  const isAllPaginatedSelected =
    paginatedRecords.length > 0 &&
    paginatedRecords.every((r) => selectedUserIds.includes(r.id));

  const isSomePaginatedSelected =
    paginatedRecords.some((r) => selectedUserIds.includes(r.id)) &&
    !isAllPaginatedSelected;

  // Page number buttons generator
  const getPageNumbers = (current: number, total: number) => {
    const pages: (number | string)[] = [];
    if (total <= 7) {
      for (let i = 1; i <= total; i++) pages.push(i);
    } else {
      if (current <= 4) {
        pages.push(1, 2, 3, 4, 5, "...", total);
      } else {
        pages.push(1, "...", current - 1, current, current + 1, "...", total);
      }
    }
    return pages;
  };

  const counts = {
    total: records.length,
    subAdmins: records.filter((r) => r.role === "sub_admin").length,
    owners: records.filter((r) => r.role === "owner").length,
    collectors: records.filter((r) => r.role === "collector").length,
  };

  const handleExportCSV = () => {
    exportToCSV(filteredAndSortedRecords, `users-${activeTab}`);
    showToast(`Exported ${filteredAndSortedRecords.length} records to CSV`);
  };

  const handleExportPDF = async () => {
    try {
      await exportToPDF(filteredAndSortedRecords, counts, activeTab);
      showToast(`Exported ${filteredAndSortedRecords.length} records to PDF`);
    } catch (err) {
      console.error("Failed to export PDF:", err);
      showToast("Failed to export PDF report");
    }
  };

  if (!canAccess) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
        <div className="rounded-full bg-rose-100 p-4 dark:bg-rose-950/40">
          <ShieldAlert className="h-10 w-10 text-rose-600 dark:text-rose-400" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-zinc-900 dark:text-zinc-100">
          Access Denied
        </h2>
        <p className="mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
          User Management is restricted to system administrators. Sub-Admin
          accounts do not have permission to view or manage platform users.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-3 rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white shadow-xl animate-in fade-in slide-in-from-top-4 duration-300">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="ml-2 rounded-lg p-1 hover:bg-emerald-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              Users Management
            </h1>
            {isSubAdmin && currentUser?.district && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60">
                <MapPin className="h-3.5 w-3.5" />
                {currentUser.district} District
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {isSubAdmin
              ? `Managing users under your designated ${currentUser?.district || ""} district jurisdiction.`
              : "Find all platform accounts and manage user roles here."}
          </p>
        </div>

        {/* Action Buttons: Export CSV, Export PDF, Add user */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm font-semibold text-zinc-700 shadow-2xs hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer transition-colors"
            title="Export filtered table data as CSV"
          >
            <Download className="h-4 w-4 text-zinc-500" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={handleExportPDF}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm font-semibold text-zinc-700 shadow-2xs hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer transition-colors"
            title="Export structured PDF report"
          >
            <FileText className="h-4 w-4 text-zinc-500" />
            <span>Export PDF</span>
          </button>
          <button
            onClick={() => handleOpenCreateModal()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-zinc-800 active:scale-[0.98] dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Plus className="h-4 w-4" />
            <span>Add user</span>
          </button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div
        className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
          isSubAdmin ? "lg:grid-cols-3" : "lg:grid-cols-4"
        }`}
      >
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            {isSubAdmin
              ? `District Accounts (${currentUser?.district || "Jurisdiction"})`
              : "Total Accounts"}
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold text-zinc-900 dark:text-zinc-50">
              {counts.total}
            </span>
            <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              Active
            </span>
          </div>
        </div>

        {!isSubAdmin && (
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
              Sub-Admins
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-3xl font-bold text-zinc-900 dark:text-zinc-50">
                {counts.subAdmins}
              </span>
              <span className="inline-flex items-center rounded-md bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700 dark:bg-violet-950/40 dark:text-violet-300">
                {Math.round((counts.subAdmins / (counts.total || 1)) * 100)}%
              </span>
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Owners
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold text-zinc-900 dark:text-zinc-50">
              {counts.owners}
            </span>
            <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
              {Math.round((counts.owners / (counts.total || 1)) * 100)}%
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Collectors
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold text-zinc-900 dark:text-zinc-50">
              {counts.collectors}
            </span>
            <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
              {Math.round((counts.collectors / (counts.total || 1)) * 100)}%
            </span>
          </div>
        </div>
      </div>

      <div className="border-t border-zinc-200/80 pt-6 dark:border-zinc-800/80">
        {/* Table Section Title + Filter Pills + Search & Filters */}
        <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          {/* Left: Section Title + Sub-pills Filter */}
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              All members ({totalRecords})
            </h2>
            <div className="inline-flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-900">
              <button
                onClick={() => setActiveTab("all")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "all"
                    ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                    : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/60"
                }`}
              >
                View all
              </button>
              {!isSubAdmin && (
                <button
                  onClick={() => setActiveTab("sub_admin")}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === "sub_admin"
                      ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                      : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  Sub-Admins
                </button>
              )}
              <button
                onClick={() => setActiveTab("owner")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "owner"
                    ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                    : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/60"
                }`}
              >
                Owners
              </button>
              <button
                onClick={() => setActiveTab("collector")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "collector"
                    ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                    : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/60"
                }`}
              >
                Collectors
              </button>
            </div>
          </div>

          {/* Right: Search & Filters */}
          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-60">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search users..."
                className="w-full h-9 rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
              />
            </div>

            <div className="relative" ref={filterDropdownRef}>
              <button
                type="button"
                onClick={() => setIsFilterOpen(!isFilterOpen)}
                className={`h-9 inline-flex items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-all duration-200 ease-out active:scale-95 cursor-pointer focus:outline-none ${
                  selectedLocationFilter !== "all"
                    ? "border-blue-500 bg-blue-50/80 text-blue-700 ring-2 ring-blue-500/20 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300"
                    : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                } ${
                  isFilterOpen
                    ? "border-zinc-400 shadow-xs ring-2 ring-zinc-900/5 dark:border-zinc-600 dark:ring-white/10"
                    : ""
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
                <span className="truncate max-w-[120px]">
                  {selectedLocationFilter === "all"
                    ? "All Locations"
                    : selectedLocationFilter}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                    isFilterOpen
                      ? "rotate-180 text-zinc-900 dark:text-zinc-100"
                      : ""
                  }`}
                />
              </button>

              {isFilterOpen && (
                <div className="absolute right-0 mt-2 z-30 w-64 rounded-2xl border border-zinc-200/90 bg-white/95 backdrop-blur-md p-1.5 shadow-xl shadow-black/10 dark:border-zinc-800/90 dark:bg-zinc-900/95 animate-in fade-in-0 slide-in-from-top-2 zoom-in-95 duration-200 ease-out origin-top-right">
                  <div className="px-3 py-1.5 border-b border-zinc-100 dark:border-zinc-800/80 mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 flex items-center justify-between">
                    <span>Filter by Location</span>
                    <span className="text-[10px] font-normal text-zinc-400">
                      ({availableLocations.length + 1})
                    </span>
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-0.5 custom-scrollbar pr-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLocationFilter("all");
                        setIsFilterOpen(false);
                      }}
                      className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-all duration-150 cursor-pointer ${
                        selectedLocationFilter === "all"
                          ? "bg-zinc-100 font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-white shadow-2xs"
                          : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                        <span>All Locations</span>
                      </div>
                      {selectedLocationFilter === "all" && (
                        <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                      )}
                    </button>
                    {availableLocations.map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => {
                          setSelectedLocationFilter(loc);
                          setIsFilterOpen(false);
                        }}
                        className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-all duration-150 cursor-pointer ${
                          selectedLocationFilter === loc
                            ? "bg-zinc-100 font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-white shadow-2xs"
                            : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <MapPin className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                          <span className="truncate">{loc}</span>
                        </div>
                        {selectedLocationFilter === loc && (
                          <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Showing{" "}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {totalRecords === 0 ? 0 : startIndex + 1}–{endIndex}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {totalRecords}
            </span>{" "}
            members
          </p>

          {!isSelectionMode ? (
            <button
              type="button"
              onClick={() => setIsSelectionMode(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 shadow-2xs hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-zinc-400" />
              <span>Select</span>
            </button>
          ) : (
            <div className="flex items-center gap-2.5 animate-in fade-in zoom-in-95 duration-150">
              <button
                type="button"
                onClick={() => {
                  setIsSelectionMode(false);
                  setSelectedUserIds([]);
                }}
                className="rounded-xl border border-zinc-300/80 bg-white px-4.5 py-1.5 text-xs font-semibold text-zinc-700 shadow-2xs hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setIsBatchDeleteModalOpen(true)}
                disabled={selectedUserIds.length === 0}
                className="rounded-xl bg-[#ef4444] px-4.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-red-500/20 hover:bg-red-600 disabled:opacity-40 disabled:shadow-none transition-all active:scale-95"
              >
                Remove ({selectedUserIds.length})
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full divide-y divide-zinc-200 dark:divide-zinc-800">
            <thead className="bg-zinc-50 dark:bg-zinc-900/60">
              <tr>
                {isSelectionMode && (
                  <th
                    onClick={handleToggleSelectAll}
                    className="w-12 px-4 py-3.5 text-center align-middle cursor-pointer hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80 transition-colors select-none"
                    title="Select or deselect all on this page"
                  >
                    <div className="flex items-center justify-center p-1">
                      <input
                        type="checkbox"
                        checked={isAllPaginatedSelected}
                        ref={(input) => {
                          if (input) {
                            input.indeterminate = isSomePaginatedSelected;
                          }
                        }}
                        onChange={(e) => {
                          e.stopPropagation();
                          handleToggleSelectAll();
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900 cursor-pointer accent-blue-600"
                      />
                    </div>
                  </th>
                )}
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 align-middle whitespace-nowrap">
                  Member
                </th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 align-middle whitespace-nowrap">
                  Role
                </th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 align-middle whitespace-nowrap">
                  Status
                </th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 align-middle whitespace-nowrap">
                  Phone
                </th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 align-middle whitespace-nowrap">
                  Location / Zone
                </th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 align-middle whitespace-nowrap">
                  Created Date
                </th>
                <th className="sticky right-0 z-10 bg-zinc-50 px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:bg-zinc-900/90 align-middle whitespace-nowrap shadow-[-8px_0_12px_-4px_rgba(0,0,0,0.06)] dark:shadow-[-8px_0_12px_-4px_rgba(0,0,0,0.3)]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 bg-white dark:divide-zinc-800 dark:bg-zinc-950">
              {paginatedRecords.map((record) => {
                const roleInfo = roleMeta[record.role];
                const isSelected = selectedUserIds.includes(record.id);

                return (
                  <tr
                    key={`${record.id}-${record.email}`}
                    onClick={(e) => {
                      if (isSelectionMode) {
                        const target = e.target as HTMLElement;
                        if (!target.closest("button, a, [role='button']")) {
                          handleToggleSelectRow(record.id);
                        }
                      }
                    }}
                    className={`group transition-colors ${
                      isSelectionMode ? "cursor-pointer select-none" : ""
                    } ${
                      isSelected
                        ? "bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-50/90 dark:hover:bg-blue-950/40"
                        : "hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50"
                    }`}
                  >
                    {isSelectionMode && (
                      <td
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSelectRow(record.id);
                        }}
                        className="w-12 px-4 py-3.5 text-center align-middle cursor-pointer"
                        title={isSelected ? "Deselect row" : "Select row"}
                      >
                        <div className="flex items-center justify-center p-1.5 -m-1.5 rounded-lg hover:bg-blue-100/50 dark:hover:bg-blue-900/30 transition-colors">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              e.stopPropagation();
                              handleToggleSelectRow(record.id);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900 cursor-pointer accent-blue-600"
                          />
                        </div>
                      </td>
                    )}
                    <td className="px-4 py-3.5 align-middle">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold overflow-hidden border border-zinc-200/80 dark:border-zinc-800 ${
                            record.role === "owner"
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                              : record.role === "sub_admin"
                                ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                                : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                          }`}
                        >
                          {record.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={getAvatarUrl(record.avatar_url) || ""}
                              alt={record.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            record.name
                              .split(" ")
                              .map((part) => part.charAt(0))
                              .join("")
                              .slice(0, 2)
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-xs sm:text-sm text-zinc-900 dark:text-zinc-50 truncate">
                            {record.name}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {record.email}
                          </p>
                          <p
                            className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 truncate"
                            title={`ID: ${record.id}`}
                          >
                            ID: {record.id}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${roleInfo.className}`}
                      >
                        {roleInfo.label}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                      <button
                        onClick={() => handleQuickToggleStatus(record)}
                        title="Click to toggle status"
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-opacity hover:opacity-80 ${statusClassName[record.status]}`}
                      >
                        <Power className="h-3 w-3" />
                        {record.status}
                      </button>
                    </td>
                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                        <Phone className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                        <span>{record.phone}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 align-middle max-w-[210px]">
                      <div
                        className="flex items-center gap-1.5 overflow-hidden"
                        title={record.location || "N/A"}
                      >
                        <MapPin className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-400 shrink-0" />
                        <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                          {record.location || "N/A"}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50/80 px-2.5 py-1 text-[11px] font-mono font-medium text-zinc-700 shadow-2xs dark:border-zinc-800/80 dark:bg-zinc-900/80 dark:text-zinc-300">
                        <Calendar className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                        <span>{record.createdAt}</span>
                      </div>
                    </td>

                    {/* Actions Column - Sticky Right */}
                    <td className="sticky right-0 bg-white px-4 py-3.5 text-right align-middle whitespace-nowrap group-hover:bg-zinc-50/80 dark:bg-zinc-950 dark:group-hover:bg-zinc-900/50 shadow-[-8px_0_12px_-4px_rgba(0,0,0,0.06)] dark:shadow-[-8px_0_12px_-4px_rgba(0,0,0,0.3)]">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenViewModal(record)}
                          title="View details"
                          className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100 transition-colors"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEditModal(record)}
                          title="Edit member"
                          className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/30 transition-colors"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleOpenDeleteModal(record)}
                          title="Delete account"
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-center text-sm text-zinc-500">
            <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
            <span>Loading user accounts from database...</span>
          </div>
        ) : totalRecords === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
              No accounts match this filter.
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Try a different filter option or create a new user account.
            </p>
          </div>
        ) : null}

        {/* PAGINATION FOOTER */}
        {totalRecords > 0 && (
          <div className="flex flex-col items-center justify-between gap-4 border-t border-zinc-200 px-6 py-4 sm:flex-row dark:border-zinc-800">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Showing{" "}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {startIndex + 1}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {endIndex}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {totalRecords}
              </span>{" "}
              members
            </p>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={validCurrentPage === 1}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 text-zinc-600 transition-colors hover:bg-zinc-50 disabled:opacity-30 disabled:hover:bg-transparent dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900"
                aria-label="Previous Page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-1">
                {getPageNumbers(validCurrentPage, totalPages).map((p, idx) => {
                  if (p === "...") {
                    return (
                      <span
                        key={`dots-${idx}`}
                        className="px-2 text-xs text-zinc-400"
                      >
                        ...
                      </span>
                    );
                  }
                  const pageNum = p as number;
                  const isActive = pageNum === validCurrentPage;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      className={`flex h-9 min-w-9 items-center justify-center rounded-xl px-3 text-xs transition-all ${
                        isActive
                          ? "bg-zinc-100 text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50 font-bold"
                          : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-200"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                }
                disabled={validCurrentPage === totalPages || totalPages === 0}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 text-zinc-600 transition-colors hover:bg-zinc-50 disabled:opacity-30 disabled:hover:bg-transparent dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900"
                aria-label="Next Page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------------- */}
      {/* 1. CREATE ACCOUNT MODAL */}
      {/* ------------------------------------------------------------------- */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-sm transition-opacity animate-in fade-in"
            onClick={() => setIsCreateModalOpen(false)}
          />
          <div className="relative w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-zinc-150 pb-4 dark:border-zinc-900">
              <div>
                <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  Provision New Account
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Create an account for an Owner or Collector.
                </p>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-900 dark:hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 flex items-start gap-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2">
                  Account Role
                </label>
                <div
                  className={`grid ${isSubAdmin ? "grid-cols-2" : "grid-cols-3"} gap-3`}
                >
                  {(
                    (isSubAdmin
                      ? ["owner", "collector"]
                      : ["sub_admin", "owner", "collector"]) as UserRole[]
                  ).map((r) => {
                    const isSelected = createRole === r;
                    const meta = roleMeta[r];
                    const Icon = meta.icon;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setCreateRole(r);
                          const nextLocation =
                            isSubAdmin && currentUser?.district
                              ? r === "collector"
                                ? COLLECTOR_LOCATIONS.find((l) =>
                                    l
                                      .toLowerCase()
                                      .includes(
                                        currentUser.district!.toLowerCase(),
                                      ),
                                  ) || `Route 01 - ${currentUser.district}`
                                : currentUser.district
                              : r === "collector"
                                ? COLLECTOR_LOCATIONS[0]
                                : OWNER_LOCATIONS[0];
                          setCreateFormData((prev) => ({
                            ...prev,
                            location: nextLocation,
                          }));
                        }}
                        className={`flex items-center justify-center gap-2 rounded-xl border p-3.5 text-xs font-semibold transition-all ${
                          isSelected
                            ? "border-blue-600 bg-blue-50/80 text-blue-700 shadow-sm dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300"
                            : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Full Name *
                </label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                  <input
                    type="text"
                    required
                    value={createFormData.name}
                    onChange={(e) =>
                      setCreateFormData({
                        ...createFormData,
                        name: e.target.value,
                      })
                    }
                    placeholder={
                      createRole === "collector"
                        ? "e.g. John Collector"
                        : "e.g. Amina Hassan"
                    }
                    className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                  <input
                    type="email"
                    required
                    value={createFormData.email}
                    onChange={(e) =>
                      setCreateFormData({
                        ...createFormData,
                        email: e.target.value,
                      })
                    }
                    placeholder={
                      createRole === "collector"
                        ? "collector@smartbin.com"
                        : "owner@smartbin.com"
                    }
                    className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Initial Password *
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={createFormData.password}
                    onChange={(e) =>
                      setCreateFormData({
                        ...createFormData,
                        password: e.target.value,
                      })
                    }
                    placeholder="Min 8 characters"
                    className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-10 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                    <input
                      type="text"
                      value={createFormData.phone}
                      onChange={(e) =>
                        setCreateFormData({
                          ...createFormData,
                          phone: e.target.value,
                        })
                      }
                      placeholder="+1 (555) 010-000"
                      className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Location / Zone *
                  </label>
                  <LocationSelect
                    value={createFormData.location}
                    onChange={(val) =>
                      setCreateFormData({ ...createFormData, location: val })
                    }
                    role={createRole}
                    districtScope={
                      isSubAdmin ? currentUser?.district : undefined
                    }
                    placeholder={
                      createRole === "collector"
                        ? "Select route or field zone"
                        : "Select district location"
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-zinc-150 pt-4 dark:border-zinc-900">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>Create {roleMeta[createRole].label}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------- */}
      {/* 2. EDIT ACCOUNT MODAL */}
      {/* ------------------------------------------------------------------- */}
      {isEditModalOpen && selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-sm transition-opacity animate-in fade-in"
            onClick={() => setIsEditModalOpen(false)}
          />
          <div className="relative w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-zinc-150 pb-4 dark:border-zinc-900">
              <div>
                <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  Edit {roleMeta[selectedRecord.role].label} Account
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Update member details and operational status.
                </p>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-900 dark:hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 flex items-start gap-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Full Name *
                </label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                  <input
                    type="text"
                    required
                    value={editFormData.name}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, name: e.target.value })
                    }
                    className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                  <input
                    type="email"
                    required
                    value={editFormData.email}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        email: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                    <input
                      type="text"
                      value={editFormData.phone}
                      onChange={(e) =>
                        setEditFormData({
                          ...editFormData,
                          phone: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Location / Zone *
                  </label>
                  <LocationSelect
                    value={editFormData.location}
                    onChange={(val) =>
                      setEditFormData({ ...editFormData, location: val })
                    }
                    role={selectedRecord.role}
                    districtScope={
                      isSubAdmin ? currentUser?.district : undefined
                    }
                    placeholder="Select location or zone"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Account Status
                </label>
                <StatusSelect
                  value={editFormData.status}
                  onChange={(val) =>
                    setEditFormData({ ...editFormData, status: val })
                  }
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-zinc-150 pt-4 dark:border-zinc-900">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------- */}
      {/* 3. VIEW ACCOUNT DETAILS MODAL */}
      {/* ------------------------------------------------------------------- */}
      {isViewModalOpen && selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-sm transition-opacity animate-in fade-in"
            onClick={() => setIsViewModalOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-zinc-150 pb-4 dark:border-zinc-900">
              <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                Account Overview
              </h3>
              <button
                onClick={() => setIsViewModalOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex items-center gap-4 rounded-xl bg-zinc-50 p-4 dark:bg-zinc-900/60">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-full text-base font-bold overflow-hidden border border-zinc-200/80 dark:border-zinc-800 ${
                    selectedRecord.role === "owner"
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                      : selectedRecord.role === "sub_admin"
                        ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                        : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                  }`}
                >
                  {selectedRecord.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={getAvatarUrl(selectedRecord.avatar_url) || ""}
                      alt={selectedRecord.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    selectedRecord.name
                      .split(" ")
                      .map((p) => p.charAt(0))
                      .join("")
                      .slice(0, 2)
                  )}
                </div>
                <div>
                  <h4 className="font-bold text-zinc-900 dark:text-zinc-50">
                    {selectedRecord.name}
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {selectedRecord.email}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${roleMeta[selectedRecord.role].className}`}
                    >
                      {roleMeta[selectedRecord.role].label}
                    </span>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusClassName[selectedRecord.status]}`}
                    >
                      {selectedRecord.status}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-zinc-150 p-4 dark:border-zinc-800/80 text-xs">
                <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400 gap-2">
                  <span className="flex items-center gap-2 shrink-0">
                    <Hash className="h-3.5 w-3.5 text-zinc-400" />{" "}
                    {selectedRecord.role === "owner"
                      ? "Owner ID"
                      : "Collector ID"}
                    :
                  </span>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="font-mono font-semibold text-zinc-900 dark:text-zinc-100 truncate select-all"
                      title={selectedRecord.id}
                    >
                      {selectedRecord.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyId(selectedRecord.id)}
                      title="Copy ID to clipboard"
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors shrink-0"
                    >
                      {copiedId ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                  <span className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-zinc-400" /> Phone:
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedRecord.phone || "N/A"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                  <span className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-zinc-400" /> Location:
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedRecord.location || "N/A"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                  <span className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-zinc-400" /> Date
                    Created:
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedRecord.createdAt}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsViewModalOpen(false);
                  handleOpenEditModal(selectedRecord);
                }}
                className="flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-colors"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit Account
              </button>
              <button
                type="button"
                onClick={() => setIsViewModalOpen(false)}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors shadow-sm"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------- */}
      {/* 4. DELETE CONFIRMATION MODAL */}
      {/* ------------------------------------------------------------------- */}
      {isDeleteModalOpen && selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-sm transition-opacity animate-in fade-in"
            onClick={() => setIsDeleteModalOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/50">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold">Confirm Account Deletion</h3>
            </div>

            <p className="mt-3 text-xs text-zinc-600 dark:text-zinc-400">
              Are you sure you want to permanently delete the{" "}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {roleMeta[selectedRecord.role].label}
              </span>{" "}
              account for{" "}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {selectedRecord.name}
              </span>{" "}
              ({selectedRecord.email})? This action cannot be undone.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isSubmitting}
                className="flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span>Delete Account</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------- */}
      {/* 5. BATCH DELETE CONFIRMATION MODAL */}
      {/* ------------------------------------------------------------------- */}
      {isBatchDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-sm transition-opacity animate-in fade-in"
            onClick={() => setIsBatchDeleteModalOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/50">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold">Remove Selected Accounts</h3>
            </div>

            <p className="mt-3 text-xs text-zinc-600 dark:text-zinc-400">
              Are you sure you want to permanently delete{" "}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {selectedUserIds.length} member
                {selectedUserIds.length > 1 ? "s" : ""}
              </span>
              ? This action cannot be undone.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsBatchDeleteModalOpen(false)}
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmBatchDelete}
                disabled={isSubmitting}
                className="flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span>Remove ({selectedUserIds.length})</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
