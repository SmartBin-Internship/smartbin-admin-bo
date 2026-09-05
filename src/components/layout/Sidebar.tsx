"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import LogoImg from "@/assets/images/Logo.png";
import {
  logout,
  getStoredUser,
  AuthUser,
  isSubAdminRole,
} from "@/services/auth.service";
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
  User,
  KeyRound,
  Camera,
  History,
  ShieldCheck,
  LogOut,
  ChevronsUpDown,
  Package,
  CircleHelp,
  Images,
  ChevronDown,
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
  {
    name: "CMS Management",
    href: "/cms",
    icon: FileText,

    children: [
      {
        name: "Website Content",
        href: "/cms/content",
        icon: FileText,
      },
      {
        name: "Products",
        href: "/cms/products",
        icon: Package,
      },
      {
        name: "FAQ",
        href: "/cms/faqs",
        icon: CircleHelp,
      },
      {
        name: "Media",
        href: "/cms/media",
        icon: Images,
      },
    ],
  },
  { name: "Settings", href: "/settings", icon: Settings },
];

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isExpanded = isOpen;
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [isCmsOpen, setIsCmsOpen] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());

  useEffect(() => {
    const handleAuthChange = () => {
      setUser(getStoredUser());
    };
    window.addEventListener("auth-change", handleAuthChange);
    window.addEventListener("storage", handleAuthChange);
    return () => {
      window.removeEventListener("auth-change", handleAuthChange);
      window.removeEventListener("storage", handleAuthChange);
    };
  }, []);

  const isSubAdmin = isSubAdminRole(user?.role);
  const visibleNavItems = navItems.filter((item) => {
    if (item.href === "/users" && isSubAdmin) {
      return false;
    }
    return true;
  });

  const roleLabel = isSubAdmin
    ? `Sub-Admin · ${user?.district || "Jurisdiction"}`
    : "Super Admin";

  const handleMobileNavClick = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      onClose();
    }
  };

  const handleNavigate = (tab: string) => {
    setShowProfileMenu(false);
    handleMobileNavClick();
    router.push(`/profile?tab=${tab}`);
  };

  const handleSignOut = () => {
    setShowProfileMenu(false);
    logout();
    window.location.href = "/login";
  };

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
        <div
          className={`flex h-16 items-center border-b border-zinc-150 dark:border-zinc-900 ${isExpanded ? "justify-between px-6" : "justify-center px-3 lg:px-4"}`}
        >
          <Link
            href="/dashboard"
            className="flex items-center gap-2"
            onClick={handleMobileNavClick}
          >
            <div className="flex h-9 w-9 items-center justify-center">
              <Image
                src={LogoImg}
                alt="logo"
                width={100}
                height={100}
                className="w-full h-full object-contain"
                priority={true}
              />
            </div>
            <span
              className={`text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 ${isExpanded ? "block" : "hidden"}`}
            >
              SmartBin{" "}
              <span className="text-blue-600 dark:text-blue-500">Admin</span>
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
          <div
            className={`pb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 ${isExpanded ? "px-2" : "hidden lg:block lg:px-2"}`}
          >
            Menu
          </div>
          {visibleNavItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href === "/users" &&
                (pathname === "/owners" || pathname === "/collectors"));
            const Icon = item.icon;

            // CMS Management Dropdown
            if (item.name === "CMS Management" && item.children) {
              const isCmsActive =
                pathname === "/cms" || pathname.startsWith("/cms/");
              const handleCmsClick = () => {
                if (isExpanded) {
                  setIsCmsOpen((prev) => !prev);
                  return;
                }

                handleMobileNavClick();
                router.push("/cms");
              };

              return (
                <div key={item.href} className="space-y-1">
                  {/* CMS Parent */}
                  <button
                    type="button"
                    onClick={handleCmsClick}
                    aria-label={
                      isExpanded ? "Toggle CMS menu" : "Go to CMS management"
                    }
                    className={`group relative flex w-full items-center rounded-xl py-2.5 text-sm font-medium transition-all duration-200 ease-out active:scale-[0.98] ${
                      isCmsActive
                        ? "bg-blue-50/90 text-blue-600 font-semibold dark:bg-blue-950/40 dark:text-blue-400"
                        : "text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900/60 dark:hover:text-zinc-100"
                    } ${
                      isExpanded
                        ? "gap-3 px-3.5 justify-start"
                        : "justify-center px-2 lg:px-3"
                    }`}
                  >
                    {/* Active Left Indicator */}
                    <span
                      className={`absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-blue-600 dark:bg-blue-400 transition-all duration-300 ${
                        isCmsActive
                          ? "opacity-100 scale-y-100"
                          : "opacity-0 scale-y-50"
                      }`}
                    />

                    <Icon
                      className={`h-5 w-5 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                        isCmsActive
                          ? "text-blue-600 dark:text-blue-400"
                          : "text-zinc-400 group-hover:text-zinc-700 dark:text-zinc-500 dark:group-hover:text-zinc-200"
                      }`}
                    />

                    {isExpanded && (
                      <>
                        <span className="flex-1 text-left">{item.name}</span>

                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-200 ${
                            isCmsOpen ? "rotate-180" : ""
                          }`}
                        />
                      </>
                    )}
                  </button>

                  {/* CMS Sub Menu */}
                  {isExpanded && isCmsOpen && (
                    <div className="ml-4 pl-3 border-l border-zinc-200 dark:border-zinc-800 space-y-1 mt-1 animate-in fade-in slide-in-from-top-1 duration-200">
                      {item.children.map((subItem) => {
                        const isSubActive = pathname === subItem.href;
                        const SubIcon = subItem.icon;

                        return (
                          <Link
                            key={subItem.href}
                            href={subItem.href}
                            onClick={handleMobileNavClick}
                            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-200 ${
                              isSubActive
                                ? "bg-blue-50 text-blue-600 font-semibold dark:bg-blue-950/40 dark:text-blue-400"
                                : "text-zinc-500 hover:bg-zinc-100/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900/50 dark:hover:text-zinc-200"
                            }`}
                          >
                            <SubIcon className="h-4 w-4 shrink-0" />
                            <span>{subItem.name}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={handleMobileNavClick}
                className={`group relative flex items-center rounded-xl py-2.5 text-sm font-medium transition-all duration-200 ease-out active:scale-[0.98] ${
                  isActive
                    ? "bg-blue-50/90 text-blue-600 font-semibold dark:bg-blue-950/40 dark:text-blue-400 shadow-xs"
                    : "text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900/60 dark:hover:text-zinc-100"
                } ${
                  isExpanded
                    ? "gap-3 px-3.5 justify-start"
                    : "justify-center px-2 lg:px-3"
                }`}
              >
                {/* Active Left Pill Indicator */}
                <span
                  className={`absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-blue-600 dark:bg-blue-400 transition-all duration-300 ease-out ${
                    isActive
                      ? "opacity-100 scale-y-100"
                      : "opacity-0 scale-y-50"
                  }`}
                />
                <Icon
                  className={`h-5 w-5 shrink-0 transition-transform duration-200 ease-out group-hover:scale-110 ${
                    isActive
                      ? "text-blue-600 dark:text-blue-400"
                      : "text-zinc-400 group-hover:text-zinc-700 dark:text-zinc-500 dark:group-hover:text-zinc-200"
                  }`}
                />
                <span
                  className={`transition-transform duration-200 ease-out ${
                    isExpanded ? "block group-hover:translate-x-0.5" : "hidden"
                  }`}
                >
                  {item.name}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer with AI-Style Profile Popover Menu */}
        <div className="relative border-t border-zinc-150 bg-zinc-50/50 p-3 dark:border-zinc-900 dark:bg-zinc-950">
          {/* Profile Menu Popover Overlay */}
          {showProfileMenu && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowProfileMenu(false)}
              />
              <div
                className={`absolute z-50 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 transition-all duration-150 animate-in fade-in slide-in-from-bottom-2 ${
                  isExpanded
                    ? "bottom-full left-3 right-3 mb-2 w-auto"
                    : "bottom-full left-full ml-2 mb-2 w-64"
                }`}
              >
                {/* Header User Email Info */}
                <div className="border-b border-zinc-100 px-3 py-2 dark:border-zinc-900">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                    {user?.name || "Admin User"}
                  </p>
                  <p className="text-[11px] text-zinc-500 truncate">
                    {user?.email || "admin@smartbin.com"}
                  </p>
                  <span className="inline-block mt-1 rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                    {roleLabel}
                  </span>
                </div>

                <div className="py-1 space-y-0.5">
                  <button
                    onClick={() => handleNavigate("info")}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900 transition-colors"
                  >
                    <User className="h-4 w-4 text-zinc-500" />
                    View / Update Profile
                  </button>

                  <button
                    onClick={() => handleNavigate("picture")}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900 transition-colors"
                  >
                    <Camera className="h-4 w-4 text-zinc-500" />
                    Update Profile Picture
                  </button>

                  <button
                    onClick={() => handleNavigate("password")}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900 transition-colors"
                  >
                    <KeyRound className="h-4 w-4 text-zinc-500" />
                    Change Password
                  </button>

                  <button
                    onClick={() => handleNavigate("history")}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900 transition-colors"
                  >
                    <History className="h-4 w-4 text-zinc-500" />
                    View Login History
                  </button>

                  <button
                    onClick={() => handleNavigate("security")}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900 transition-colors"
                  >
                    <ShieldCheck className="h-4 w-4 text-zinc-500" />
                    Manage Account Security
                  </button>
                </div>

                <div className="border-t border-zinc-100 pt-1 dark:border-zinc-900">
                  <button
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 transition-colors"
                  >
                    <LogOut className="h-4 w-4 text-rose-500" />
                    Log Out
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Profile Clickable Button */}
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex w-full items-center justify-between gap-3 rounded-xl p-2 text-left transition-colors hover:bg-zinc-200/60 dark:hover:bg-zinc-900"
            aria-label="Admin Profile Menu"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-900">
                {user?.name ? user.name.charAt(0).toUpperCase() : "A"}
              </div>
              <div
                className={`flex-1 min-w-0 ${isExpanded ? "block" : "hidden"}`}
              >
                <p className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  {user?.name || "Admin User"}
                </p>
                <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                  {roleLabel}
                </p>
              </div>
            </div>
            {isExpanded && (
              <ChevronsUpDown className="h-4 w-4 text-zinc-400 shrink-0" />
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
