"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Trash2,
  Radio,
  AlertTriangle,
  Users,
  FileText,
  BarChart3,
  Settings,
  X,
} from "lucide-react";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const navItems = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Users Management", href: "/users", icon: Users },
  { name: "SmartBin Management", href: "/bins", icon: Trash2 },
  { name: "Gateway Management", href: "/gateways", icon: Radio },
  { name: "System Alerts", href: "/alerts", icon: AlertTriangle },
  { name: "Analytics & Reports", href: "/reports", icon: BarChart3 },
  { name: "Activity Logs", href: "/collection-history", icon: FileText },
  { name: "CMS", href: "/cms", icon: FileText },
  { name: "Settings", href: "/settings", icon: Settings },
];

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const isExpanded = isOpen;

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-zinc-950/40 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-zinc-200 bg-white transition-all duration-300 ease-in-out dark:border-zinc-800 dark:bg-zinc-950 lg:relative lg:z-30 ${
          isExpanded
            ? "w-72 translate-x-0"
            : "w-72 -translate-x-full lg:w-20 lg:translate-x-0"
        }`}
      >
        {/* Sidebar Header */}
        <div className={`flex h-16 items-center border-b border-zinc-150 dark:border-zinc-900 ${isExpanded ? "justify-between px-6" : "justify-center px-3 lg:px-4"}`}>
          <Link href="/dashboard" className="flex items-center gap-2" onClick={onClose}>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-md shadow-emerald-500/20 dark:bg-emerald-500">
              <Trash2 className="h-5 w-5" />
            </div>
            <span className={`text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 ${isExpanded ? "block" : "hidden"}`}>
              SmartBin <span className="text-emerald-600 dark:text-emerald-500">Admin</span>
            </span>
          </Link>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sidebar Navigation */}
        <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-1 scrollbar-thin">
          <div className={`pb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 ${isExpanded ? "px-2" : "hidden lg:block lg:px-2"}`}>
            Menu
          </div>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`flex items-center rounded-lg py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                    : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900/50 dark:hover:text-zinc-50"
                } ${isExpanded ? "gap-3 px-3 justify-start" : "justify-center px-2 lg:px-3"}`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    isActive ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-400 dark:text-zinc-500"
                  }`}
                />
                <span className={isExpanded ? "block" : "hidden"}>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="border-t border-zinc-150 bg-zinc-50/50 p-4 dark:border-zinc-900 dark:bg-zinc-950">
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-200 text-sm font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              AD
            </div>
            <div className={`flex-1 min-w-0 ${isExpanded ? "block" : "hidden"}`}>
              <p className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Admin User
              </p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-500">
                admin@smartbin.com
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
