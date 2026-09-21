"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  getStoredUser,
  fetchProfileService,
  updateProfileService,
  uploadAvatarService,
  getAvatarUrl,
  changePasswordService,
  AuthUser,
} from "@/services/auth.service";
import {
  User,
  Mail,
  Phone,
  Shield,
  ShieldCheck,
  KeyRound,
  Lock,
  Camera,
  Upload,
  X,
  Check,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  RotateCcw,
  Save,
  MapPin,
  Calendar,
  Clock,
  Sparkles,
  Pencil,
} from "lucide-react";

function formatAccountDate(dateStr?: string | null): string {
  if (!dateStr) return "N/A";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function formatRoleLabel(role?: string | null): string {
  if (!role) return "Administrator";
  const r = role.toUpperCase();
  if (r === "SUPER_ADMIN") return "Super Administrator";
  if (r === "SUB_ADMIN") return "Sub-Administrator";
  if (r === "ADMIN") return "Administrator";
  if (r === "OWNER") return "Bin Owner";
  if (r === "COLLECTOR") return "Waste Collector";
  if (r === "TECHNICIAN") return "Field Technician";
  return role;
}

function ProfileContent() {
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // User Profile Data
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());

  // Editable Personal Information
  const [savedName, setSavedName] = useState(() => getStoredUser()?.name || "");
  const [savedPhone, setSavedPhone] = useState(
    () => getStoredUser()?.phone || "",
  );
  const [name, setName] = useState(savedName);
  const [phone, setPhone] = useState(savedPhone);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileError, setProfileError] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  // Avatar Management
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    () => getStoredUser()?.avatar_url || null,
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarSuccess, setAvatarSuccess] = useState("");
  const [avatarError, setAvatarError] = useState("");

  // Password & Credentials
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // Fetch real profile from backend on mount
  useEffect(() => {
    let isMounted = true;

    fetchProfileService()
      .then((profile) => {
        if (!isMounted) return;
        if (profile) {
          setUser(profile);
          const currentName = profile.name || "";
          const currentPhone = profile.phone || "";
          setSavedName(currentName);
          setSavedPhone(currentPhone);
          setName(currentName);
          setPhone(currentPhone);
          if (profile.avatar_url) {
            setAvatarUrl(profile.avatar_url);
          }
        }
      })
      .catch(() => {
        // Fallback to stored user in localStorage
        const stored = getStoredUser();
        if (stored && isMounted) {
          setUser(stored);
          const n = stored.name || "";
          const p = stored.phone || "";
          setSavedName(n);
          setSavedPhone(p);
          setName(n);
          setPhone(p);
          if (stored.avatar_url) {
            setAvatarUrl(stored.avatar_url);
          }
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Listen for hash navigation (e.g. #security)
  useEffect(() => {
    const handleScrollToHash = () => {
      if (typeof window !== "undefined") {
        if (
          window.location.hash === "#security" ||
          searchParams.get("tab") === "security" ||
          searchParams.get("section") === "security"
        ) {
          const el = document.getElementById("security");
          if (el) {
            el.scrollIntoView({ behavior: "smooth" });
          }
        }
      }
    };

    handleScrollToHash();
  }, [searchParams]);

  // Clean up object preview URL
  useEffect(() => {
    return () => {
      if (filePreviewUrl) {
        URL.revokeObjectURL(filePreviewUrl);
      }
    };
  }, [filePreviewUrl]);

  // Dirty state calculation
  const isDirty =
    name.trim() !== savedName.trim() || phone.trim() !== savedPhone.trim();

  // Handle Discard Changes / Cancel Edit
  const handleDiscardChanges = () => {
    setName(savedName);
    setPhone(savedPhone);
    setProfileError("");
    setProfileSuccess("");
    setIsEditing(false);
  };

  // Handle Save Personal Info
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDirty) return;

    setProfileError("");
    setProfileSuccess("");
    setProfileLoading(true);

    try {
      const updated = await updateProfileService({
        name: name.trim(),
        phone: phone.trim(),
      });

      setSavedName(name.trim());
      setSavedPhone(phone.trim());
      setUser(updated);
      setIsEditing(false);
      setProfileSuccess("Profile information updated successfully.");
      setTimeout(() => setProfileSuccess(""), 4000);
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error
          ? err.message
          : "Failed to update profile information. Please try again.";
      setProfileError(errorMsg);
    } finally {
      setProfileLoading(false);
    }
  };

  // Handle Photo Selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarError("");
    setAvatarSuccess("");

    // Validate size (max 2MB to match backend Multer limit)
    const MAX_SIZE = 2 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setAvatarError("Avatar image must be 2MB or smaller.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Validate mime type
    const validMimes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!validMimes.includes(file.type)) {
      setAvatarError("Only JPG, PNG, WebP, or GIF image formats are allowed.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
    }

    const preview = URL.createObjectURL(file);
    setSelectedFile(file);
    setFilePreviewUrl(preview);
  };

  // Cancel Photo Selection
  const handleCancelPhotoSelection = () => {
    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
    }
    setSelectedFile(null);
    setFilePreviewUrl(null);
    setAvatarError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Confirm & Upload Avatar via POST /users/profile/avatar
  const handleConfirmAvatarUpload = async () => {
    if (!selectedFile) return;

    setAvatarError("");
    setAvatarSuccess("");
    setAvatarUploading(true);

    try {
      const updatedUser = await uploadAvatarService(selectedFile);
      setAvatarUrl(updatedUser.avatar_url || null);
      setUser(updatedUser);
      setSelectedFile(null);
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setAvatarSuccess("Profile photo updated successfully!");
      setTimeout(() => setAvatarSuccess(""), 4000);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to upload avatar. Please try again.";
      setAvatarError(msg);
    } finally {
      setAvatarUploading(false);
    }
  };

  // Password Requirements Validation
  const hasMinLength = newPassword.length >= 6;
  const passwordsMatch =
    newPassword.length > 0 && newPassword === confirmPassword;
  const canSubmitPassword =
    currentPassword.length > 0 &&
    hasMinLength &&
    passwordsMatch &&
    !passwordLoading;

  // Handle Change Password via PATCH /users/change-password
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitPassword) return;

    setPasswordError("");
    setPasswordSuccess("");
    setPasswordLoading(true);

    try {
      await changePasswordService({
        currentPassword,
        newPassword,
      });

      setPasswordSuccess("Password changed successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPasswordSuccess(""), 4000);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to change password. Please verify your current password.";
      setPasswordError(msg);
    } finally {
      setPasswordLoading(false);
    }
  };

  const activeAvatarSrc = filePreviewUrl || getAvatarUrl(avatarUrl);
  const districtLabel =
    user?.district || user?.location || "Central Operations (All Districts)";

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1">
            <Shield className="h-3.5 w-3.5" />
            <span>Admin Account Center</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Profile Settings
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Manage your administrator credentials, municipal jurisdiction, and
            security preferences.
          </p>
        </div>

        {user && (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Active Administrator
            </span>
          </div>
        )}
      </div>

      {/* TWO COLUMN RESPONSIVE WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: IDENTITY & AVATAR (4 cols on lg) */}
        <div className="lg:col-span-4 space-y-6">
          {/* PROFILE SUMMARY CARD */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-col items-center text-center">
              {/* AVATAR WITH PHOTO UPLOAD TRIGGER */}
              <div className="relative group mb-4">
                <div className="h-24 w-24 rounded-full overflow-hidden bg-zinc-100 dark:bg-zinc-800 border-4 border-white dark:border-zinc-900 shadow-md flex items-center justify-center text-zinc-900 dark:text-white text-3xl font-bold">
                  {activeAvatarSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeAvatarSrc}
                      alt={user?.name || "Avatar"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>
                      {user?.name ? user.name.charAt(0).toUpperCase() : "A"}
                    </span>
                  )}
                </div>

                {!selectedFile && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={avatarUploading}
                    className="absolute bottom-0 right-0 p-2 rounded-full bg-blue-600 text-white hover:bg-blue-700 shadow-md transition hover:scale-105 active:scale-95 disabled:opacity-50"
                    title="Change profile photo"
                    aria-label="Change profile photo"
                  >
                    <Camera className="h-4 w-4" />
                  </button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {/* PENDING AVATAR CONFIRMATION DIALOG */}
              {selectedFile && (
                <div className="w-full mb-4 p-3 rounded-xl border border-blue-200 bg-blue-50/70 dark:border-blue-900/60 dark:bg-blue-950/30 text-left space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-blue-900 dark:text-blue-200 truncate max-w-[180px]">
                      {selectedFile.name}
                    </span>
                    <span className="text-[10px] text-blue-700 dark:text-blue-300 font-mono">
                      {(selectedFile.size / 1024).toFixed(0)} KB
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleConfirmAvatarUpload}
                      disabled={avatarUploading}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition disabled:opacity-50"
                    >
                      {avatarUploading ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Uploading...</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Save Photo</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleCancelPhotoSelection}
                      disabled={avatarUploading}
                      className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-zinc-700 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 transition"
                      title="Cancel photo change"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* AVATAR STATUS FEEDBACK */}
              {avatarSuccess && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mb-3 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {avatarSuccess}
                </p>
              )}
              {avatarError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 font-medium mb-3 flex items-center gap-1 text-left">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {avatarError}
                </p>
              )}

              {!selectedFile && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 mb-3"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload new photo</span>
                </button>
              )}

              <p className="text-[11px] text-zinc-400 mb-4">
                Supported formats: JPG, PNG, WebP (Max 2MB)
              </p>

              {/* NAME & ROLE BADGE */}
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {user?.name || "Admin User"}
              </h2>
              <div className="mt-1.5 mb-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{formatRoleLabel(user?.role)}</span>
              </div>

              {/* KEY ACCOUNT FACTS */}
              <div className="w-full border-t border-zinc-150 dark:border-zinc-800 pt-4 space-y-3 text-left">
                <div className="flex items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                  <Mail className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] text-zinc-400 font-medium">
                      Email Address
                    </p>
                    <p className="font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                      {user?.email || "—"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                  <MapPin className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] text-zinc-400 font-medium">
                      Jurisdiction District
                    </p>
                    <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                      {districtLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                  <Calendar className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] text-zinc-400 font-medium">
                      Member Since
                    </p>
                    <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                      {formatAccountDate(user?.createdAt)}
                    </p>
                  </div>
                </div>

                {!isEditing ? (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditing(true);
                        setProfileError("");
                        setProfileSuccess("");
                        const el = document.getElementById("personal-info");
                        if (el) el.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/60 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Edit Profile Details</span>
                    </button>
                  </div>
                ) : (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleDiscardChanges}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/60 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Cancel Editing</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SYSTEM ACCESS OVERVIEW CARD */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Access Scope & Permissions
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Your administrator profile is authorized for managing SmartBin
              municipal fleets, sensory telemetry, and system operations within
              your assigned jurisdiction.
            </p>
            <div className="pt-2 border-t border-zinc-150 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500">
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-zinc-400" />
                <span>Last session refresh</span>
              </span>
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Just now
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: WORKSPACES (8 cols on lg) */}
        <div className="lg:col-span-8 space-y-6">
          {/* WORKSPACE 1: PERSONAL INFORMATION */}
          <div
            id="personal-info"
            className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 scroll-mt-20"
          >
            <div className="flex items-center justify-between border-b border-zinc-150 pb-4 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                  <User className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  Personal Information
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {isEditing
                    ? "Modify your personal name and contact details below."
                    : "View your personal account details and public contact information."}
                </p>
              </div>

              {!isEditing ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(true);
                    setProfileError("");
                    setProfileSuccess("");
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-750 shadow-xs transition hover:border-zinc-300 dark:hover:border-zinc-600 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Edit Profile</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  {isDirty && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900">
                      <Sparkles className="h-3 w-3" />
                      Unsaved
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleDiscardChanges}
                    disabled={profileLoading}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-750 transition cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {/* FORM FEEDBACK ALERTS */}
            {profileSuccess && (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{profileSuccess}</span>
              </div>
            )}

            {profileError && (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{profileError}</span>
              </div>
            )}

            {!isEditing ? (
              /* VIEW MODE: CLEAN NON-EDITABLE DISPLAY */
              <div className="mt-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                      Full Name
                    </p>
                    <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800/80">
                      <User className="h-4 w-4 text-zinc-400 shrink-0" />
                      <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                        {savedName || "—"}
                      </span>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                      Contact Phone Number
                    </p>
                    <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800/80">
                      <Phone className="h-4 w-4 text-zinc-400 shrink-0" />
                      <span
                        className={`text-sm font-semibold ${
                          savedPhone
                            ? "text-zinc-900 dark:text-white"
                            : "text-zinc-400 italic font-normal"
                        }`}
                      >
                        {savedPhone || "No phone number added"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* READ-ONLY ATTRIBUTES */}
                <div className="pt-3 border-t border-zinc-150 dark:border-zinc-800/80">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">
                    System Assigned Information
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                          Email Address
                        </label>
                        <span className="flex items-center gap-1 text-[11px] text-zinc-400">
                          <Lock className="h-3 w-3" /> Login Credential
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800">
                        <Mail className="h-4 w-4 text-zinc-400 shrink-0" />
                        <span className="text-sm text-zinc-700 dark:text-zinc-300 font-medium truncate">
                          {user?.email || "—"}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        Primary sign-in identifier.
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                          Municipal Jurisdiction
                        </label>
                        <span className="flex items-center gap-1 text-[11px] text-zinc-400">
                          <Lock className="h-3 w-3" /> Territorial Scope
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800">
                        <MapPin className="h-4 w-4 text-zinc-400 shrink-0" />
                        <span className="text-sm text-zinc-700 dark:text-zinc-300 font-medium">
                          {districtLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        Territorial coverage for smart bins and telemetry.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* EDIT MODE: ACTIVE INTERACTIVE FORM */
              <form onSubmit={handleSaveProfile} className="mt-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Sokha Chan"
                        autoFocus
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-blue-300 dark:border-blue-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition shadow-xs"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Contact Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => {
                          const val = e.target.value.replace(
                            /[^0-9+\s\-]/g,
                            "",
                          );
                          if (val.length <= 20) {
                            setPhone(val);
                          }
                        }}
                        placeholder="e.g. 012 345 678"
                        maxLength={20}
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-blue-300 dark:border-blue-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition shadow-xs"
                      />
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1">
                      Local Cambodian number (e.g. 012 345 678 or 098 765 432).
                    </p>
                  </div>
                </div>

                {/* READ-ONLY ACCOUNT FIELDS IN EDIT MODE */}
                <div className="pt-2 border-t border-zinc-150 dark:border-zinc-800/80">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">
                    Read-Only System Attributes
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                          Email Address
                        </label>
                        <span className="flex items-center gap-1 text-[11px] text-zinc-400">
                          <Lock className="h-3 w-3" /> Login Credential
                        </span>
                      </div>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                        <input
                          type="email"
                          value={user?.email || ""}
                          readOnly
                          disabled
                          className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-400 cursor-not-allowed select-all"
                        />
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        Primary sign-in identifier. Contact root administration
                        to change your email.
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                          Municipal Jurisdiction
                        </label>
                        <span className="flex items-center gap-1 text-[11px] text-zinc-400">
                          <Lock className="h-3 w-3" /> System Assigned
                        </span>
                      </div>
                      <div className="relative">
                        <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                        <input
                          type="text"
                          value={districtLabel}
                          readOnly
                          disabled
                          className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-400 cursor-not-allowed"
                        />
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        Defines territorial access boundaries for telemetry and
                        alerts.
                      </p>
                    </div>
                  </div>
                </div>

                {/* SAVE / CANCEL ACTION BAR */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-150 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={handleDiscardChanges}
                    disabled={profileLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition disabled:opacity-50 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={!isDirty || profileLoading}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-blue-600 cursor-pointer"
                  >
                    {profileLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Saving Changes...</span>
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        <span>Save Changes</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* WORKSPACE 2: PASSWORD & CREDENTIALS */}
          <div
            id="security"
            className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 scroll-mt-20"
          >
            <div className="border-b border-zinc-150 pb-4 dark:border-zinc-800">
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Password & Security Credentials
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Update your account password to ensure administrative access
                stays secure.
              </p>
            </div>

            {/* PASSWORD FEEDBACK ALERTS */}
            {passwordSuccess && (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{passwordSuccess}</span>
              </div>
            )}

            {passwordError && (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{passwordError}</span>
              </div>
            )}

            <form
              onSubmit={handleChangePassword}
              className="mt-5 space-y-4 max-w-xl"
            >
              {/* CURRENT PASSWORD */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Current Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                  <input
                    type={showCurrentPassword ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1"
                    title={
                      showCurrentPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showCurrentPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* NEW PASSWORD & CONFIRMATION */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    New Password <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                    <input
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1"
                      title={
                        showNewPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Confirm New Password{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition"
                      required
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1"
                      title={
                        showConfirmPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* REAL-TIME REQUIREMENTS CHECKER */}
              <div className="p-3 rounded-xl border border-zinc-150 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/60 space-y-1.5">
                <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  Password security criteria:
                </p>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-4 w-4 rounded-full flex items-center justify-center text-[10px] ${
                        hasMinLength
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400"
                          : "bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                      }`}
                    >
                      {hasMinLength ? <Check className="h-2.5 w-2.5" /> : "•"}
                    </span>
                    <span
                      className={
                        hasMinLength
                          ? "text-zinc-800 dark:text-zinc-200 font-medium"
                          : "text-zinc-500 dark:text-zinc-400"
                      }
                    >
                      Minimum 6 characters
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-4 w-4 rounded-full flex items-center justify-center text-[10px] ${
                        passwordsMatch
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400"
                          : "bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                      }`}
                    >
                      {passwordsMatch ? <Check className="h-2.5 w-2.5" /> : "•"}
                    </span>
                    <span
                      className={
                        passwordsMatch
                          ? "text-zinc-800 dark:text-zinc-200 font-medium"
                          : "text-zinc-500 dark:text-zinc-400"
                      }
                    >
                      New passwords match
                    </span>
                  </div>
                </div>
              </div>

              {/* UPDATE PASSWORD ACTION */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={!canSubmitPassword}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-900 shadow-xs hover:bg-zinc-800 dark:hover:bg-white transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {passwordLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Updating Credentials...</span>
                    </>
                  ) : (
                    <span>Update Password</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto p-12 text-center text-xs text-zinc-400 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading admin account center...</span>
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
