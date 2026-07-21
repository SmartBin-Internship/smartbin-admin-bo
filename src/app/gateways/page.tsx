'use client';

import { useState } from 'react';
import {
  Search,
  Plus,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Power,
  X,
  Bell,
  HelpCircle,
  Grid
} from 'lucide-react';

interface Gateway {
  id: string;
  name: string;
  eui: string;
  location: string;
  connectedDevices: number;
  lastSeen: string;
  status: 'online' | 'offline';
  rssi?: string;
  snr?: string;
  ipAddress?: string;
  subnetMask?: string;
  firmware?: string;  
  uptime?: string;
}

const mockGateways: Gateway[] = [
  {
    id: '1',
    name: 'Phnom Penh Central Hub',
    eui: 'A8:40:41:1C:12:FE',
    location: 'Daun Penh, Phnom Penh, KH',
    connectedDevices: 142,
    lastSeen: '2 mins ago',
    status: 'online',
    rssi: '-104 dBm',
    snr: '8.2 dB',
    ipAddress: '192.168.1.104',
    subnetMask: '255.255.255.0',
    firmware: 'v2.4.1-stable',
    uptime: '12d 4h 22m',
  },
  {
    id: '2',
    name: 'BKK1 Riverside Station',
    eui: 'B2:3F:41:9C:33:A2',
    location: 'Chamkarmon, Phnom Penh, KH',
    connectedDevices: 89,
    lastSeen: '14 mins ago',
    status: 'online',
    rssi: '-98 dBm',
    snr: '9.5 dB',
    ipAddress: '192.168.1.105',
    subnetMask: '255.255.255.0',
    firmware: 'v2.4.1-stable',
    uptime: '4d 18h 10m',
  },
  {
    id: '3',
    name: 'Siem Reap Town Node',
    eui: 'D9:11:41:8B:22:11',
    location: 'Svay Dangkum, Siem Reap, KH',
    connectedDevices: 211,
    lastSeen: 'Just now',
    status: 'online',
    rssi: '-112 dBm',
    snr: '6.4 dB',
    ipAddress: '192.168.1.106',
    subnetMask: '255.255.255.0',
    firmware: 'v2.4.0-stable',
    uptime: '28d 12h 05m',
  },
  {
    id: '4',
    name: 'Sihanoukville Port Gateway',
    eui: 'E5:90:41:4F:77:BC',
    location: 'Mittapheap, Preah Sihanouk, KH',
    connectedDevices: 54,
    lastSeen: '1 hr ago',
    status: 'offline',
    rssi: '-118 dBm',
    snr: '4.1 dB',
    ipAddress: '192.168.1.107',
    subnetMask: '255.255.255.0',
    firmware: 'v2.3.9-stable',
    uptime: '0d 0h 00m',
  },
  {
    id: '5',
    name: 'Battambang Cultural Center',
    eui: 'F2:41:41:0C:00:1A',
    location: 'Svay Pao, Battambang, KH',
    connectedDevices: 31,
    lastSeen: '5 mins ago',
    status: 'online',
    rssi: '-92 dBm',
    snr: '11.0 dB',
    ipAddress: '192.168.1.108',
    subnetMask: '255.255.255.0',
    firmware: 'v2.4.1-stable',
    uptime: '9d 02h 45m',
  },
];

export default function GatewaysPage() {
  const [selectedGateway, setSelectedGateway] = useState<Gateway | null>(mockGateways[0]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 flex flex-col">
      {/* Top Navbar */}
      <header className="h-16 bg-white dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800 px-6 flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search gateways, IDs, or locations..."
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
          <button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm px-4 py-2 rounded-lg transition-colors ml-2">
            <Plus className="w-4 h-4" />
            Register Gateway
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Gateway List Table View */}
        <main className="flex-1 p-6 overflow-y-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Gateway Fleet</h1>
              <p className="text-sm text-slate-500 dark:text-zinc-400">
                Manage and monitor LoRaWAN infrastructure assets.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-3 py-2 text-sm text-slate-700 dark:text-zinc-300 focus:outline-none">
                <option>All Statuses</option>
                <option>Online</option>
                <option>Offline</option>
              </select>
              <button className="flex items-center gap-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-3 py-2 text-sm text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800">
                <SlidersHorizontal className="w-4 h-4" />
                More Filters
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-zinc-900/50 border-b border-slate-200 dark:border-zinc-800 text-xs text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Gateway Name</th>
                  <th className="py-3.5 px-4 font-semibold">Gateway ID</th>
                  <th className="py-3.5 px-4 font-semibold">Location</th>
                  <th className="py-3.5 px-4 font-semibold">Connected Devices</th>
                  <th className="py-3.5 px-4 font-semibold">Last Heartbeat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
                {mockGateways.map((gw) => {
                  const isSelected = selectedGateway?.id === gw.id;
                  return (
                    <tr
                      key={gw.id}
                      onClick={() => setSelectedGateway(gw)}
                      className={`cursor-pointer transition-colors ${
                        isSelected 
                          ? 'bg-blue-50/60 dark:bg-blue-950/20' 
                          : 'hover:bg-slate-50 dark:hover:bg-zinc-900/40'
                      }`}
                    >
                      <td className="py-4 px-4 font-medium text-slate-900 dark:text-white">
                        {gw.name}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs text-slate-600 dark:text-zinc-400">
                        {gw.eui}
                      </td>
                      <td className="py-4 px-4 text-slate-600 dark:text-zinc-400">
                        {gw.location}
                      </td>
                      <td className="py-4 px-4 font-bold text-slate-800 dark:text-zinc-200">
                        {gw.connectedDevices}
                      </td>
                      <td className="py-4 px-4 text-slate-500 dark:text-zinc-400">
                        {gw.lastSeen}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Pagination */}
            <div className="p-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs text-slate-500">
              <span>Showing 5 of 42 Gateways</span>
              <div className="flex items-center gap-1">
                <button className="p-1 rounded border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-900">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button className="px-3 py-1 bg-blue-600 text-white rounded font-medium">1</button>
                <button className="px-3 py-1 border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-900 rounded">2</button>
                <button className="p-1 rounded border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-900">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </main>

        {/* Gateway Details Side Drawer */}
        {selectedGateway && (
          <aside className="w-96 border-l border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Gateway Details
                </span>
                <button 
                  onClick={() => setSelectedGateway(null)}
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-900 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {selectedGateway.name}
                </h2>
              </div>

              {/* Map / Image Placeholder */}
              <div className="w-full h-36 bg-slate-200 dark:bg-zinc-800 rounded-xl relative overflow-hidden flex items-center justify-center border border-slate-300 dark:border-zinc-700">
                <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  [ Live Map View ]
                </span>
              </div>

              {/* Signal Quality Metrics */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Signal Quality Metrics
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800/80 rounded-lg">
                    <span className="text-[10px] text-slate-400 font-semibold uppercase">RSSI</span>
                    <p className="text-base font-bold text-slate-800 dark:text-white">{selectedGateway.rssi}</p>
                    <div className="w-full bg-slate-200 dark:bg-zinc-800 h-1.5 rounded-full mt-2 overflow-hidden">
                      <div className="bg-blue-600 h-full w-3/4"></div>
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800/80 rounded-lg">
                    <span className="text-[10px] text-slate-400 font-semibold uppercase">SNR</span>
                    <p className="text-base font-bold text-slate-800 dark:text-white">{selectedGateway.snr}</p>
                    <div className="w-full bg-slate-200 dark:bg-zinc-800 h-1.5 rounded-full mt-2 overflow-hidden">
                      <div className="bg-blue-600 h-full w-1/2"></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Network Info */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Network Info
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-zinc-900">
                    <span className="text-slate-500">IP Address</span>
                    <span className="font-mono text-slate-800 dark:text-zinc-200">{selectedGateway.ipAddress}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-zinc-900">
                    <span className="text-slate-500">Subnet Mask</span>
                    <span className="font-mono text-slate-800 dark:text-zinc-200">{selectedGateway.subnetMask}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-zinc-900">
                    <span className="text-slate-500">Firmware</span>
                    <span className="font-mono text-slate-800 dark:text-zinc-200">{selectedGateway.firmware}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Uptime</span>
                    <span className="text-slate-800 dark:text-zinc-200">{selectedGateway.uptime}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-6">
              <button className="w-full flex items-center justify-center gap-2 border border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-900 text-slate-800 dark:text-zinc-200 py-2.5 rounded-lg text-sm font-medium transition-colors">
                <RotateCw className="w-4 h-4" />
                Restart Gateway
              </button>
              <button className="w-full flex items-center justify-center gap-2 border border-red-200 dark:border-red-900/40 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 py-2.5 rounded-lg text-sm font-medium transition-colors">
                <Power className="w-4 h-4" />
                Decommission Unit
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}