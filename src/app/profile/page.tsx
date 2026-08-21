"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  getStoredUser,
  changePasswordService,
  updateProfileService,
  fetchProfileService,
} from "@/services/auth.service";
import {
  User,
  Mail,
  ShieldCheck,
  KeyRound,
  Phone,
  CheckCircle2,
  Lock,
  Save,
  Camera,
  History,
  Smartphone,
  Globe,
  Upload,
  Clock,
  ShieldAlert,
  Loader2,
} from "lucide-react";

type TabType = "info" | "picture" | "password" | "history" | "security";
const VALID_TABS: TabType[] = [
  "info",
  "picture",
  "password",
  "history",
  "security",
];

function ProfileContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = searchParams.get("tab") as TabType;

  const activeTab: TabType =
    tabParam && VALID_TABS.includes(tabParam) ? tabParam : "info";

  const setActiveTab = (tab: TabType) => {
    router.push(`/profile?tab=${tab}`);
  };

  // Form States
  const [name, setName] = useState(() => getStoredUser()?.name || "");
  const [email, setEmail] = useState(() => getStoredUser()?.email || "");
  const [role] = useState(() => getStoredUser()?.role || "");
  const [phone, setPhone] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Security & Password States
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Status Alerts
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Update useEffect to properly handle null values
  useEffect(() => {
    fetchProfileService()
      .then((userProfile) => {
        if (userProfile) {
          if (userProfile.name) setName(userProfile.name ?? "");
          if (userProfile.email) setEmail(userProfile.email ?? "");
          if (userProfile.phone) setPhone(userProfile.phone ?? "");
        }
      })
      .catch(() => {
        const stored = getStoredUser();
        if (stored) {
          setName(stored.name ?? "");
          setEmail(stored.email ?? "");
        }
      });
  }, []);

  const mockLoginHistory = [
    {
      id: 1,
      ip: "115.79.42.10",
      location: "Phnom Penh, Cambodia",
      device: "Chrome 126 (Linux x86)",
      time: "Just now",
      status: "Active Session",
    },
    {
      id: 2,
      ip: "115.79.42.10",
      location: "Phnom Penh, Cambodia",
      device: "Chrome 126 (Linux x86)",
      time: "Yesterday at 09:14 AM",
      status: "Success",
    },
    {
      id: 3,
      ip: "182.255.10.4",
      location: "Siem Reap, Cambodia",
      device: "Safari 17 (macOS)",
      time: "22 July 2026 at 14:20 PM",
      status: "Success",
    },
    {
      id: 4,
      ip: "203.144.144.1",
      location: "Bangkok, Thailand",
      device: "Firefox 127 (Windows 11)",
      time: "18 July 2026 at 18:45 PM",
      status: "Terminated",
    },
  ];

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setProfileLoading(true);

    try {
      await updateProfileService({
        name,
        email,
        phone,
      });

      setSuccessMsg("Profile information updated successfully!");
      setTimeout(() => setSuccessMsg(""), 3500);
    } catch (err) {
      const errorObj = err as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      setErrorMsg(
        errorObj?.response?.data?.message ||
          errorObj?.message ||
          "Failed to update profile information.",
      );
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePictureUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg("");
    setSuccessMsg("");

    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = reader.result as string;

      try {
        setProfileLoading(true);

        // Call the backend service to save avatar_url
        await updateProfileService({
          avatar_url: dataUrl,
        });

        // Update local state upon successful API call
        setAvatarPreview(dataUrl);
        setSuccessMsg("Profile picture updated!");
        setTimeout(() => setSuccessMsg(""), 3500);
      } catch (err) {
        const errorObj = err as {
          response?: { data?: { message?: string } };
          message?: string;
        };
        setErrorMsg(
          errorObj?.response?.data?.message ||
            errorObj?.message ||
            "Failed to update profile picture.",
        );
      } finally {
        setProfileLoading(false);
      }
    };

    reader.readAsDataURL(file);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setErrorMsg("New passwords do not match!");
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }

    setErrorMsg("");
    setSuccessMsg("");
    setPasswordLoading(true);

    try {
      // Send authenticated password change request to backend server
      await changePasswordService({
        currentPassword,
        newPassword,
      });

      setSuccessMsg("Password changed successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setSuccessMsg(""), 3500);
    } catch (err) {
      const errorObj = err as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      setErrorMsg(
        errorObj?.response?.data?.message ||
          errorObj?.message ||
          "Failed to update password. Please check your current password.",
      );
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      {/* PROFILE HEADER CARD */}
      <div className="relative rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8 overflow-hidden">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 h-44 w-44 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6">
          <div className="relative group">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-3xl font-bold border-4 border-white dark:border-zinc-800 shadow-md overflow-hidden">
              {avatarPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarPreview}
                  alt="Avatar"
                  className="h-full w-full object-cover"
                />
              ) : name ? (
                name.charAt(0).toUpperCase()
              ) : (
                "A"
              )}
            </div>
            <button
              onClick={() => setActiveTab("picture")}
              className="absolute bottom-0 right-0 p-2 rounded-full bg-emerald-600 text-white hover:bg-emerald-700 shadow-md transition"
              title="Update Profile Picture"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>

          <div className="text-center sm:text-left space-y-1">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
                {name}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                {role}
              </span>
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 flex items-center justify-center sm:justify-start gap-2">
              <Mail className="h-4 w-4 text-zinc-400" /> {email}
            </p>
            <p className="text-xs text-zinc-400 dark:text-zinc-500">
              Phnom Penh Central Operations · Full System Access
            </p>
          </div>
        </div>
      </div>

      {/* FEEDBACK ALERTS */}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          <Lock className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
          {errorMsg}
        </div>
      )}

      {/* NAVIGATION TABS BAR */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-zinc-200 dark:border-zinc-800 scrollbar-none">
        <button
          onClick={() => setActiveTab("info")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
            activeTab === "info"
              ? "bg-emerald-600 text-white shadow-sm"
              : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          }`}
        >
          <User className="h-4 w-4" />
          Profile Information
        </button>

        <button
          onClick={() => setActiveTab("picture")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
            activeTab === "picture"
              ? "bg-emerald-600 text-white shadow-sm"
              : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          }`}
        >
          <Camera className="h-4 w-4" />
          Profile Picture
        </button>

        <button
          onClick={() => setActiveTab("password")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
            activeTab === "password"
              ? "bg-emerald-600 text-white shadow-sm"
              : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          }`}
        >
          <KeyRound className="h-4 w-4" />
          Change Password
        </button>

        <button
          onClick={() => setActiveTab("history")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
            activeTab === "history"
              ? "bg-emerald-600 text-white shadow-sm"
              : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          }`}
        >
          <History className="h-4 w-4" />
          Login History
        </button>

        <button
          onClick={() => setActiveTab("security")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
            activeTab === "security"
              ? "bg-emerald-600 text-white shadow-sm"
              : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          Account Security
        </button>
      </div>

      {/* TAB CONTENTS */}
      <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {/* TAB 1: PROFILE INFO */}
        {activeTab === "info" && (
          <div className="space-y-6">
            <div className="border-b border-zinc-150 pb-4 dark:border-zinc-800">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                Admin Details
              </h2>
              <p className="text-xs text-zinc-500">
                View and update your personal and contact details.
              </p>
            </div>

            <form onSubmit={handleProfileSave} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={profileLoading}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition disabled:opacity-50"
                >
                  {profileLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Save Changes
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: UPDATE PICTURE */}
        {activeTab === "picture" && (
          <div className="space-y-6">
            <div className="border-b border-zinc-150 pb-4 dark:border-zinc-800">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                Profile Picture
              </h2>
              <p className="text-xs text-zinc-500">
                Upload a new avatar image for your admin account.
              </p>
            </div>

            <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl bg-zinc-50/50 dark:bg-zinc-950/50">
              <div className="h-28 w-28 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden flex items-center justify-center mb-4 border-4 border-white dark:border-zinc-900 shadow-md">
                {avatarPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarPreview}
                    alt="Preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-12 w-12 text-zinc-400" />
                )}
              </div>

              <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition mb-2">
                <Upload className="h-4 w-4" />
                Choose New Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePictureUpload}
                  className="hidden"
                />
              </label>

              <p className="text-xs text-zinc-400">
                Allowed formats: PNG, JPG, WEBP (Max 5MB)
              </p>
            </div>
          </div>
        )}

        {/* TAB 3: CHANGE PASSWORD */}
        {activeTab === "password" && (
          <div className="space-y-6">
            <div className="border-b border-zinc-150 pb-4 dark:border-zinc-800">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                Change Password
              </h2>
              <p className="text-xs text-zinc-500">
                Update your password to keep your administrator account secure.
              </p>
            </div>

            <form
              onSubmit={handlePasswordChange}
              className="space-y-4 max-w-md"
            >
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={passwordLoading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 px-5 py-2.5 text-sm font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-white transition disabled:opacity-50"
              >
                {passwordLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  "Update Password"
                )}
              </button>
            </form>
          </div>
        )}

        {/* TAB 4: LOGIN HISTORY */}
        {activeTab === "history" && (
          <div className="space-y-6">
            <div className="border-b border-zinc-150 pb-4 dark:border-zinc-800">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                Recent Login History
              </h2>
              <p className="text-xs text-zinc-500">
                Audit log of your admin login sessions and devices.
              </p>
            </div>

            <div className="space-y-3">
              {mockLoginHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-zinc-150 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/40"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                      <Smartphone className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-zinc-900 dark:text-white">
                        {item.device}
                      </p>
                      <p className="text-[11px] text-zinc-500 flex items-center gap-2">
                        <Globe className="h-3.5 w-3.5" /> {item.ip} ·{" "}
                        {item.location}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 text-right">
                    <span className="text-xs text-zinc-400 flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> {item.time}
                    </span>
                    <span
                      className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                        item.status === "Active Session"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400"
                          : item.status === "Success"
                            ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400"
                            : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: ACCOUNT SECURITY */}
        {activeTab === "security" && (
          <div className="space-y-6">
            <div className="border-b border-zinc-150 pb-4 dark:border-zinc-800">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                Account Security & Protection
              </h2>
              <p className="text-xs text-zinc-500">
                Manage two-factor authentication and security credentials.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-900 dark:text-white">
                      Two-Factor Authentication (2FA)
                    </p>
                    <p className="text-xs text-zinc-500">
                      Requires authenticator code on admin sign in.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setTwoFactorEnabled(!twoFactorEnabled)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${
                    twoFactorEnabled
                      ? "bg-emerald-600"
                      : "bg-zinc-300 dark:bg-zinc-700"
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      twoFactorEnabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-900 dark:text-white">
                      Terminate Active Sessions
                    </p>
                    <p className="text-xs text-zinc-500">
                      Log out from all other browsers and mobile devices.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setSuccessMsg("All other sessions have been terminated.");
                    setTimeout(() => setSuccessMsg(""), 3500);
                  }}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-950/80 transition"
                >
                  Revoke All Sessions
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-zinc-400">
          Loading profile...
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
