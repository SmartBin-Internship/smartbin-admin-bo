"use client";

import { useState } from "react";
import { Search, Users, Crown, BadgeCheck, Mail, Phone } from "lucide-react";

type UserRole = "user" | "owner";
type TabKey = "all" | UserRole;

type UserRecord = {
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: "Active" | "Invited" | "Suspended";
  location: string;
};

const userRecords: UserRecord[] = [
  {
    name: "Amina Hassan",
    email: "amina.hassan@smartbin.com",
    phone: "+1 (555) 010-201",
    role: "owner",
    status: "Active",
    location: "Central District",
  },
  {
    name: "David Kim",
    email: "david.kim@smartbin.com",
    phone: "+855 70217056",
    role: "user",
    status: "Active",
    location: "North Sector",
  },
  {
    name: "Maria Santos",
    email: "maria.santos@smartbin.com",
    phone: "+1 (555) 010-225",
    role: "owner",
    status: "Invited",
    location: "South District",
  },
  {
    name: "John Carter",
    email: "john.carter@smartbin.com",
    phone: "+1 (555) 010-238",
    role: "user",
    status: "Suspended",
    location: "West Sector",
  },
  {
    name: "Fatima Noor",
    email: "fatima.noor@smartbin.com",
    phone: "+1 (555) 010-244",
    role: "owner",
    status: "Active",
    location: "Harbor Zone",
  },
];

const tabs: Array<{ key: TabKey; label: string; description: string; icon: typeof Users }> = [
  { key: "all", label: "All Members", description: "Combined list", icon: Users },
  { key: "user", label: "Users", description: "Operational accounts", icon: Users },
  { key: "owner", label: "Owners", description: "Portfolio owners", icon: Crown },
];

const roleMeta: Record<UserRole, { label: string; className: string; icon: typeof BadgeCheck }> = {
  user: {
    label: "User",
    className: "bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-300",
    icon: BadgeCheck,
  },
  owner: {
    label: "Owner",
    className: "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300",
    icon: Crown,
  },
};

const statusClassName: Record<UserRecord["status"], string> = {
  Active: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300",
  Invited: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  Suspended: "bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-300",
};

interface UserManagementProps {
  defaultTab?: TabKey;
}

export default function UserManagement({ defaultTab = "all" }: UserManagementProps) {
  const [activeTab, setActiveTab] = useState<TabKey>(defaultTab);
  const [searchTerm, setSearchTerm] = useState("");

  const visibleRecords = userRecords.filter((record) => {
    const matchesTab = activeTab === "all" || record.role === activeTab;
    const query = searchTerm.trim().toLowerCase();
    const matchesSearch =
      query.length === 0 ||
      [record.name, record.email, record.phone, record.location, record.role]
        .join(" ")
        .toLowerCase()
        .includes(query);

    return matchesTab && matchesSearch;
  });

  return (
    <div className="space-y-6 p-6">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider  dark:bg-emerald-950/30 dark:text-emerald-300">
              <Users className="h-3.5 w-3.5" />
              User Management
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Owners and users in one place
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
                Switch between all members, users, and owners without leaving the page.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:min-w-[24rem]">
            <div className="rounded-xl bg-zinc-50 px-4 py-3 dark:bg-zinc-900/60">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Total</p>
              <p className="mt-1 text-2xl font-bold text-zinc-900 dark:text-zinc-50">{userRecords.length}</p>
            </div>
            <div className="rounded-xl bg-zinc-50 px-4 py-3 dark:bg-zinc-900/60">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Users</p>
              <p className="mt-1 text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                {userRecords.filter((record) => record.role === "user").length}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-50 px-4 py-3 dark:bg-zinc-900/60">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Owners</p>
              <p className="mt-1 text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                {userRecords.filter((record) => record.role === "owner").length}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-900">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              const Icon = tab.icon;

              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-50"
                      : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <label className="relative w-full max-w-md">
            <span className="sr-only">Search members</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search by name, email, location, or phone"
              className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-4 text-sm text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-950"
            />
          </label>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <div className="border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Showing {visibleRecords.length} result{visibleRecords.length === 1 ? "" : "s"}
            {activeTab === "all" ? " across all roles" : ` for ${activeTab}s`}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
            <thead className="bg-zinc-50 dark:bg-zinc-900/60">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Member
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Role
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Contact
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Location
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 bg-white dark:divide-zinc-800 dark:bg-zinc-950">
              {visibleRecords.map((record) => {
                const roleInfo = roleMeta[record.role];
                const RoleIcon = roleInfo.icon;

                return (
                  <tr key={`${record.email}-${record.role}`} className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-sm font-semibold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
                          {record.name
                            .split(" ")
                            .map((part) => part.charAt(0))
                            .join("")
                            .slice(0, 2)}
                        </div>
                        <div>
                          <p className="font-medium text-zinc-900 dark:text-zinc-50">{record.name}</p>
                          <p className="text-sm text-zinc-500 dark:text-zinc-400">{record.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${roleInfo.className}`}>
                        <RoleIcon className="h-3.5 w-3.5" />
                        {roleInfo.label}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusClassName[record.status]}`}>
                        {record.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1 text-sm text-zinc-600 dark:text-zinc-400">
                        <div className="flex items-center gap-2">
                          <Mail className="h-3.5 w-3.5" />
                          <span>{record.email}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Phone className="h-3.5 w-3.5" />
                          <span>{record.phone}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-zinc-600 dark:text-zinc-400">
                      {record.location}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {visibleRecords.length === 0 && (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">No members match this filter.</p>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Try a different tab or clear the search query.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}