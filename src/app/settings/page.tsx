"use client";

import { useState } from "react";
import {
  Sliders,
  ShieldCheck,
  Webhook,
  Radio,
  HardDrive,
  UploadCloud,
  Wrench,
  Activity,
  Database,
  CheckCircle2,
  Save,
  RotateCcw,
  Lock,
  RefreshCw,
} from "lucide-react";

type TabType = "general" | "security" | "api" | "lorawan" | "backup";

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabType>("general");
  const [showSavedToast, setShowSavedToast] = useState(false);

  // General Settings State
  const [systemName, setSystemName] = useState(
    "SmartBin Enterprise Network (Cambodia)",
  );
  const [timezone, setTimezone] = useState(
    "ICT (Indochina Time - Phnom Penh, UTC+7)",
  );
  const [language, setLanguage] = useState("English (United States)");
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  // Security Settings State
  const [jwtExpiryHours, setJwtExpiryHours] = useState("24");
  const [require2FA, setRequire2FA] = useState(true);
  const [sessionTimeoutMin, setSessionTimeoutMin] = useState("30");
  const [passwordMinLength, setPasswordMinLength] = useState("8");

  // API & WebSockets State
  const [webhookUrl, setWebhookUrl] = useState(
    "https://api.smartbin.gov.kh/v1/telemetry/uplink",
  );
  const [rateLimitReqPerMin, setRateLimitReqPerMin] = useState("120");
  const [wsHeartbeatSec, setWsHeartbeatSec] = useState("15");

  // LoRaWAN Config State
  const [networkServerHost, setNetworkServerHost] = useState(
    "lorawan.chirpstack.smartbin.kh:1883",
  );
  const [appEui, setAppEui] = useState("70B3D57ED0000001");
  const [frequencyBand, setFrequencyBand] = useState("AS923 (Asia-Pacific)");
  const [autoProvision, setAutoProvision] = useState(true);

  // Backup State
  const [backupFrequency, setBackupFrequency] = useState(
    "Daily (at 00:00 UTC)",
  );
  const [backupRetentionDays, setBackupRetentionDays] = useState("30");
  const [isBackingUp, setIsBackingUp] = useState(false);

  const handleSave = () => {
    setShowSavedToast(true);
    setTimeout(() => {
      setShowSavedToast(false);
    }, 3000);
  };

  const handleDiscard = () => {
    setSystemName("SmartBin Enterprise Network (Cambodia)");
    setTimezone("ICT (Indochina Time - Phnom Penh, UTC+7)");
    setLanguage("English (United States)");
    setMaintenanceMode(false);
    setJwtExpiryHours("24");
    setRequire2FA(true);
    setSessionTimeoutMin("30");
    setPasswordMinLength("8");
    setWebhookUrl("https://api.smartbin.gov.kh/v1/telemetry/uplink");
    setRateLimitReqPerMin("120");
    setWsHeartbeatSec("15");
    setNetworkServerHost("lorawan.chirpstack.smartbin.kh:1883");
    setAppEui("70B3D57ED0000001");
    setFrequencyBand("AS923 (Asia-Pacific)");
    setAutoProvision(true);
    setBackupFrequency("Daily (at 00:00 UTC)");
    setBackupRetentionDays("30");
  };

  const triggerBackupNow = () => {
    setIsBackingUp(true);
    setTimeout(() => {
      setIsBackingUp(false);
      setShowSavedToast(true);
      setTimeout(() => setShowSavedToast(false), 3000);
    }, 2000);
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {showSavedToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl bg-emerald-600 px-4 py-3 text-white shadow-xl shadow-emerald-600/30 transition-all duration-300 animate-in fade-in slide-in-from-bottom-4">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-white" />
          <p className="text-xs font-semibold">Settings saved successfully!</p>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            System Settings
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Configure platform-wide parameters, security protocols, and LoRaWAN
            integrations for the SmartBin network.
          </p>
        </div>
        <div className="flex items-center gap-2 pt-2 md:pt-0">
          <button
            onClick={handleDiscard}
            className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5 text-zinc-400" />
            Reset
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-600 transition-colors"
          >
            <Save className="h-3.5 w-3.5" />
            Save Changes
          </button>
        </div>
      </div>

      {/* Main Settings Navigation & Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Navigation Tabs */}
        <div className="space-y-1">
          <button
            onClick={() => setActiveTab("general")}
            className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-xs font-semibold transition-all ${
              activeTab === "general"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50 shadow-sm"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            }`}
          >
            <span className="flex items-center gap-3">
              <Sliders className="h-4 w-4" />
              General
            </span>
            {activeTab === "general" && (
              <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400"></span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("security")}
            className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-xs font-semibold transition-all ${
              activeTab === "security"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50 shadow-sm"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            }`}
          >
            <span className="flex items-center gap-3">
              <ShieldCheck className="h-4 w-4" />
              Security & Auth
            </span>
            {activeTab === "security" && (
              <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400"></span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("api")}
            className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-xs font-semibold transition-all ${
              activeTab === "api"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50 shadow-sm"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            }`}
          >
            <span className="flex items-center gap-3">
              <Webhook className="h-4 w-4" />
              API & Telemetry
            </span>
            {activeTab === "api" && (
              <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400"></span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("lorawan")}
            className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-xs font-semibold transition-all ${
              activeTab === "lorawan"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50 shadow-sm"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            }`}
          >
            <span className="flex items-center gap-3">
              <Radio className="h-4 w-4" />
              LoRaWAN Gateway
            </span>
            {activeTab === "lorawan" && (
              <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400"></span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("backup")}
            className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-xs font-semibold transition-all ${
              activeTab === "backup"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50 shadow-sm"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            }`}
          >
            <span className="flex items-center gap-3">
              <HardDrive className="h-4 w-4" />
              Backup & Retention
            </span>
            {activeTab === "backup" && (
              <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400"></span>
            )}
          </button>
        </div>

        {/* Tab Content Box */}
        <div className="lg:col-span-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 space-y-6">
          {/* Tab 1: General */}
          {activeTab === "general" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  General Configuration
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Core identification and localization parameters for the
                  instance.
                </p>
              </div>

              <hr className="border-zinc-100 dark:border-zinc-800/80" />

              <div className="space-y-5">
                {/* System Name */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    System Name
                  </label>
                  <input
                    type="text"
                    value={systemName}
                    onChange={(e) => setSystemName(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors"
                  />
                </div>

                {/* Timezone */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Timezone
                  </label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors"
                  >
                    <option>ICT (Indochina Time - Phnom Penh, UTC+7)</option>
                    <option>
                      EST (Eastern Standard Time - New York, UTC-5)
                    </option>
                    <option>UTC (Coordinated Universal Time)</option>
                  </select>
                </div>

                {/* Language */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Language
                  </label>
                  <div className="sm:col-span-2 flex gap-2">
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors"
                    >
                      <option>English (United States)</option>
                    </select>
                  </div>
                </div>

                {/* Brand Logo Upload */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-start pt-2">
                  <div>
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      Brand Logo
                    </label>
                    <span className="text-[11px] text-zinc-400 block mt-0.5">
                      Recommended: 400x100px PNG or SVG with transparent
                      background.
                    </span>
                  </div>
                  <div className="sm:col-span-2 rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50/50 p-6 text-center cursor-pointer hover:border-emerald-500 hover:bg-emerald-50/30 dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/10 transition-all">
                    <UploadCloud className="h-6 w-6 mx-auto text-zinc-400 mb-2" />
                    <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      Click or drag logo image to upload
                    </span>
                  </div>
                </div>

                {/* Maintenance Mode Toggle */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 dark:border-amber-900/40 dark:bg-amber-950/20 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Wrench className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <div>
                      <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 block">
                        System Maintenance Mode
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Restricts dashboard operations and API feeds strictly to
                        Super-Admin roles.
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setMaintenanceMode(!maintenanceMode)}
                    className={`h-6 w-11 flex items-center rounded-full p-1 transition-colors ${
                      maintenanceMode
                        ? "bg-emerald-600"
                        : "bg-zinc-300 dark:bg-zinc-700"
                    }`}
                  >
                    <div
                      className={`h-4 w-4 rounded-full bg-white shadow-md transform transition-transform ${
                        maintenanceMode ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Security */}
          {activeTab === "security" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  Security & Authentication
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Manage JWT secrets, user session timeouts, and two-factor
                  enforcement policies.
                </p>
              </div>

              <hr className="border-zinc-100 dark:border-zinc-800/80" />

              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    JWT Expiration (Hours)
                  </label>
                  <input
                    type="number"
                    value={jwtExpiryHours}
                    onChange={(e) => setJwtExpiryHours(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Session Inactivity Timeout (Min)
                  </label>
                  <input
                    type="number"
                    value={sessionTimeoutMin}
                    onChange={(e) => setSessionTimeoutMin(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Minimum Password Length
                  </label>
                  <input
                    type="number"
                    value={passwordMinLength}
                    onChange={(e) => setPasswordMinLength(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors"
                  />
                </div>

                <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-900/50 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Lock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 block">
                        Enforce 2-Factor Authentication
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Require TOTP authentication for all Super-Admin logins.
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setRequire2FA(!require2FA)}
                    className={`h-6 w-11 flex items-center rounded-full p-1 transition-colors ${
                      require2FA
                        ? "bg-emerald-600"
                        : "bg-zinc-300 dark:bg-zinc-700"
                    }`}
                  >
                    <div
                      className={`h-4 w-4 rounded-full bg-white shadow-md transform transition-transform ${
                        require2FA ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: API & Telemetry */}
          {activeTab === "api" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  API & WebSockets Telemetry
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Configure REST endpoints, real-time WebSocket heartbeats, and
                  external webhooks.
                </p>
              </div>

              <hr className="border-zinc-100 dark:border-zinc-800/80" />

              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Telemetry Uplink Webhook
                  </label>
                  <input
                    type="text"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors font-mono"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Rate Limit (Req / Min)
                  </label>
                  <input
                    type="number"
                    value={rateLimitReqPerMin}
                    onChange={(e) => setRateLimitReqPerMin(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    WebSocket Heartbeat (Sec)
                  </label>
                  <input
                    type="number"
                    value={wsHeartbeatSec}
                    onChange={(e) => setWsHeartbeatSec(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Tab 4: LoRaWAN Gateway */}
          {activeTab === "lorawan" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  LoRaWAN Gateway Integration
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Configure network server host connection and AppEUI provision
                  keys.
                </p>
              </div>

              <hr className="border-zinc-100 dark:border-zinc-800/80" />

              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Network Server Host
                  </label>
                  <input
                    type="text"
                    value={networkServerHost}
                    onChange={(e) => setNetworkServerHost(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors font-mono"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    AppEUI Key
                  </label>
                  <input
                    type="text"
                    value={appEui}
                    onChange={(e) => setAppEui(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors font-mono"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Frequency Band
                  </label>
                  <select
                    value={frequencyBand}
                    onChange={(e) => setFrequencyBand(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors"
                  >
                    <option>AS923 (Asia-Pacific)</option>
                    <option>EU868 (Europe)</option>
                    <option>US915 (North America)</option>
                  </select>
                </div>

                <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-900/50 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Radio className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 block">
                        Auto Device Provisioning
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Automatically register newly detected SmartBins via OTAA
                        join requests.
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setAutoProvision(!autoProvision)}
                    className={`h-6 w-11 flex items-center rounded-full p-1 transition-colors ${
                      autoProvision
                        ? "bg-emerald-600"
                        : "bg-zinc-300 dark:bg-zinc-700"
                    }`}
                  >
                    <div
                      className={`h-4 w-4 rounded-full bg-white shadow-md transform transition-transform ${
                        autoProvision ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tab 5: Backup */}
          {activeTab === "backup" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  Backup & Retention Settings
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Manage database automated snapshots and telemetry log
                  retention policies.
                </p>
              </div>

              <hr className="border-zinc-100 dark:border-zinc-800/80" />

              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Backup Frequency
                  </label>
                  <select
                    value={backupFrequency}
                    onChange={(e) => setBackupFrequency(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors"
                  >
                    <option>Daily (at 00:00 UTC)</option>
                    <option>Weekly (Sundays)</option>
                    <option>Monthly</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Retention Period (Days)
                  </label>
                  <input
                    type="number"
                    value={backupRetentionDays}
                    onChange={(e) => setBackupRetentionDays(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 transition-colors"
                  />
                </div>

                <div className="pt-2">
                  <button
                    onClick={triggerBackupNow}
                    disabled={isBackingUp}
                    className="flex items-center gap-2 rounded-xl border border-emerald-600/30 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400 dark:hover:bg-emerald-950/70 transition-colors"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isBackingUp ? "animate-spin" : ""}`}
                    />
                    {isBackingUp
                      ? "Generating Database Backup..."
                      : "Trigger Immediate Backup"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800/80">
            <button
              onClick={handleDiscard}
              className="px-4 py-2 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
            >
              Discard Changes
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-600 transition-colors"
            >
              <Save className="h-3.5 w-3.5" />
              Save Configuration
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Health & Storage Widgets */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {/* System Health Widget */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            System Health
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-400">Server Uptime</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                99.998%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div className="h-full w-[99.9%] bg-emerald-600 dark:bg-emerald-500"></div>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-zinc-400 font-medium">API Latency</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                42ms
              </span>
            </div>
          </div>
        </div>

        {/* Database Quota Widget */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            <Database className="h-4 w-4 text-amber-500" />
            Database Quota
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-400">Storage Used</span>
              <span className="font-bold text-zinc-800 dark:text-zinc-200 font-mono">
                2.4 TB / 10 TB
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div className="h-full w-[24%] bg-amber-500"></div>
            </div>
            <button className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors">
              Optimize Storage Tables
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
