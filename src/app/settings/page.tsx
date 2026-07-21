'use client';

import { useState } from 'react';
import { 
  Search, 
  Bell, 
  HelpCircle, 
  Grid, 
  Sliders, 
  ShieldCheck, 
  Webhook, 
  Radio, 
  HardDrive, 
  UploadCloud, 
  Wrench, 
  Activity, 
  Database,
  // Plus
} from 'lucide-react';

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<'general' | 'security' | 'api' | 'lorawan' | 'backup'>('general');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [systemName, setSystemName] = useState('SmartBin Enterprise Network (Cambodia)');
  const [timezone, setTimezone] = useState('ICT (Indochina Time - Phnom Penh, UTC+7)');
  const [language, setLanguage] = useState('English (United States)');

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 flex flex-col">
      {/* Top Navbar */}
      <header className="h-16 bg-white dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800 px-6 flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search platform config..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <div className="flex items-center gap-3">
          <button className="p-2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-900">
            <Bell className="w-5 h-5" />
          </button>
          <button className="p-2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-900">
            <HelpCircle className="w-5 h-5" />
          </button>
          <button className="p-2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-900">
            <Grid className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 p-6 space-y-6 overflow-y-auto max-w-6xl">
        {/* Title & Description */}
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">System Settings</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Configure platform-wide parameters, security protocols, and integration endpoints for the SmartBin Enterprise network.
          </p>
        </div>

        {/* Main Settings Section */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Vertical Tabs Navigation */}
          <div className="space-y-1">
            <button
              onClick={() => setActiveTab('general')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'general'
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-900/50'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
              }`}
            >
              <span className="flex items-center gap-3">
                <Sliders className="w-4 h-4" />
                General
              </span>
              {activeTab === 'general' && <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>}
            </button>

            <button
              onClick={() => setActiveTab('security')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'security'
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-900/50'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
              }`}
            >
              <span className="flex items-center gap-3">
                <ShieldCheck className="w-4 h-4" />
                Security
              </span>
            </button>

            <button
              onClick={() => setActiveTab('api')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'api'
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-900/50'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
              }`}
            >
              <span className="flex items-center gap-3">
                <Webhook className="w-4 h-4" />
                API & WebSockets
              </span>
            </button>

            <button
              onClick={() => setActiveTab('lorawan')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'lorawan'
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-900/50'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
              }`}
            >
              <span className="flex items-center gap-3">
                <Radio className="w-4 h-4" />
                LoRaWAN Config
              </span>
            </button>

            <button
              onClick={() => setActiveTab('backup')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'backup'
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-900/50'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
              }`}
            >
              <span className="flex items-center gap-3">
                <HardDrive className="w-4 h-4" />
                Backup
              </span>
            </button>
          </div>

          {/* Configuration Form Body */}
          <div className="lg:col-span-3 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">General Configuration</h2>
              <p className="text-xs text-slate-400">Core identification and localization parameters for the instance.</p>
            </div>

            <hr className="border-slate-100 dark:border-zinc-800" />

            {/* Form Fields */}
            <div className="space-y-5">
              {/* System Name */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">System Name</label>
                <input
                  type="text"
                  value={systemName}
                  onChange={(e) => setSystemName(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 text-xs bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* Timezone */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Timezone</label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 text-xs bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option>ICT (Indochina Time - Phnom Penh, UTC+7)</option>
                  <option>EST (Eastern Standard Time - New York, UTC-5)</option>
                  <option>UTC (Coordinated Universal Time)</option>
                </select>
              </div>

              {/* Language */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Language</label>
                <div className="sm:col-span-2 flex gap-2">
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option>English (United States)</option>
                    <option>Khmer (Cambodia)</option>
                  </select>
                  <button className="px-3 py-2 text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors">
                    Add Packs
                  </button>
                </div>
              </div>

              {/* Brand Logo Upload */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-start pt-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300 block">Brand Logo</label>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Recommended: 400x100px SVG or PNG with transparency.
                  </span>
                </div>
                <div className="sm:col-span-2 border-2 border-dashed border-slate-200 dark:border-zinc-800 rounded-xl p-6 text-center cursor-pointer hover:border-blue-500 transition-colors bg-slate-50/50 dark:bg-zinc-900/50">
                  <UploadCloud className="w-6 h-6 mx-auto text-slate-400 mb-2" />
                  <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">
                    Click or drag to upload logo
                  </span>
                </div>
              </div>

              {/* Maintenance Mode Toggle */}
              <div className="p-4 bg-slate-50 dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Wrench className="w-4 h-4 text-amber-500" />
                  <div>
                    <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 block">Maintenance Mode</span>
                    <span className="text-[11px] text-slate-400">
                      Suspend all client data feeds and restrict dashboard access to super-admins.
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setMaintenanceMode(!maintenanceMode)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${
                    maintenanceMode ? 'bg-blue-600' : 'bg-slate-300 dark:bg-zinc-700'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      maintenanceMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  ></div>
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-zinc-800">
              <button className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:text-slate-900 transition-colors">
                Discard Changes
              </button>
              <button className="px-5 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-sm">
                Save Configuration
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Widgets Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {/* System Health Widget */}
          <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300">
              <Activity className="w-4 h-4 text-blue-600" />
              System Health
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Uptime</span>
                <span className="font-bold text-blue-600 font-mono">99.998%</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-blue-600 h-full w-[99.9%]"></div>
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-slate-400">API Latency</span>
                <span className="font-bold text-emerald-600 font-mono">42ms</span>
              </div>
            </div>
          </div>

          {/* Database Quota Widget */}
          <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300">
              <Database className="w-4 h-4 text-amber-500" />
              Database Quota
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Used Space</span>
                <span className="font-bold text-slate-800 dark:text-zinc-200 font-mono">2.4 TB / 10 TB</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-amber-500 h-full w-[24%]"></div>
              </div>
              <button className="w-full mt-2 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-zinc-400 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg hover:bg-slate-100 transition-colors">
                Optimize Tables
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}