'use client';

import { useState } from 'react';
import Image from "next/image";
import { 
  Search, 
  HelpCircle, 
  Grid, 
  AlertCircle, 
  AlertTriangle, 
  Info, 
  Clock, 
  ChevronLeft, 
  ChevronRight, 
  Plus,
  // UserCheck,
  // UserX,
  // Radio,
  Bell
} from 'lucide-react';

interface AlertItem {
  id: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  source: string;
  subSource: string;
  title: string;
  description: string;
  timestamp: string;
  status: 'NEW' | 'ACK';
}

interface Technician {
  id: string;
  name: string;
  status: string;
  statusType: 'onsite' | 'available' | 'emergency';
  avatar: string;
}

const mockAlerts: AlertItem[] = [
  {
    id: '1',
    severity: 'CRITICAL',
    source: 'ChirpStack Integration',
    subSource: 'SRV-P-001.KH-PP-1',
    title: 'API Connection Timeout',
    description: 'Upstream MQTT broker unreachable. Port 1883.',
    timestamp: '2 mins ago',
    status: 'NEW',
  },
  {
    id: '2',
    severity: 'WARNING',
    source: 'Gateway #12 (Daun Penh)',
    subSource: 'GW-MAC-00:1A:4F:23',
    title: 'Packet Loss Spike',
    description: 'Downlink reliability dropped below 85% in Sector B.',
    timestamp: '14 mins ago',
    status: 'ACK',
  },
  {
    id: '3',
    severity: 'CRITICAL',
    source: 'Database Cluster',
    subSource: 'DB-MASTER-PROD',
    title: 'Write Latency Critical',
    description: 'IOPS threshold exceeded. Disk pressure detected.',
    timestamp: '28 mins ago',
    status: 'NEW',
  },
];

const mockTechnicians: Technician[] = [
  {
    id: '1',
    name: 'Marcus Chen',
    status: 'ON-SITE: GATEWAY #12',
    statusType: 'onsite',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
  },
  {
    id: '2',
    name: 'Elena Rodriguez',
    status: 'AVAILABLE',
    statusType: 'available',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
  },
  {
    id: '3',
    name: 'Sarah Jenkins',
    status: 'EMERGENCY: DB CLUSTER',
    statusType: 'emergency',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80',
  },
];

export default function SystemAlertsPage() {
  const [activeTab, setActiveTab] = useState<'all' | 'critical' | 'warning' | 'info'>('all');

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 flex flex-col">
      {/* Top Navbar */}
      <header className="h-16 bg-white dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800 px-6 flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search pages, content, or assets..."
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

      <main className="flex-1 p-6 space-y-6 overflow-y-auto">
        {/* Header & Filter Tabs */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">System Alerts</h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              Monitoring real-time infrastructure health and connectivity issues.
            </p>
          </div>
          <div className="flex items-center gap-2 bg-slate-200/60 dark:bg-zinc-800 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-4 py-2 rounded-lg transition-all ${
                activeTab === 'all'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
              }`}
            >
              All Alerts
            </button>
            <button
              onClick={() => setActiveTab('critical')}
              className={`px-4 py-2 rounded-lg transition-all ${
                activeTab === 'critical'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
              }`}
            >
              Critical
            </button>
            <button
              onClick={() => setActiveTab('warning')}
              className={`px-4 py-2 rounded-lg transition-all ${
                activeTab === 'warning'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
              }`}
            >
              Warning
            </button>
            <button
              onClick={() => setActiveTab('info')}
              className={`px-4 py-2 rounded-lg transition-all ${
                activeTab === 'info'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
              }`}
            >
              Info
            </button>
          </div>
        </div>

        {/* Metric Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl flex items-center gap-4 shadow-sm">
            <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-950/50 flex items-center justify-center text-red-600">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ACTIVE CRITICAL</span>
              <p className="text-xl font-bold text-slate-900 dark:text-white">12</p>
            </div>
          </div>

          <div className="p-4 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl flex items-center gap-4 shadow-sm">
            <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center text-amber-600">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ACTIVE WARNINGS</span>
              <p className="text-xl font-bold text-slate-900 dark:text-white">28</p>
            </div>
          </div>

          <div className="p-4 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl flex items-center gap-4 shadow-sm">
            <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-600 dark:text-zinc-300">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">INFO MESSAGES</span>
              <p className="text-xl font-bold text-slate-900 dark:text-white">156</p>
            </div>
          </div>

          <div className="p-4 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl flex items-center gap-4 shadow-sm">
            <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-950/50 flex items-center justify-center text-blue-600">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">AVG RESOLUTION</span>
              <p className="text-xl font-bold text-slate-900 dark:text-white">1.4h</p>
            </div>
          </div>
        </div>

        {/* System Alerts Table */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-zinc-900/50 border-b border-slate-200 dark:border-zinc-800 text-xs text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-6 font-semibold">Severity</th>
                <th className="py-3.5 px-6 font-semibold">Source</th>
                <th className="py-3.5 px-6 font-semibold">Issue Description</th>
                <th className="py-3.5 px-6 font-semibold">Timestamp</th>
                <th className="py-3.5 px-6 font-semibold">Status</th>
                <th className="py-3.5 px-6 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
              {mockAlerts.map((alert) => (
                <tr key={alert.id} className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/40 transition-colors">
                  {/* Severity */}
                  <td className="py-4 px-6">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                      alert.severity === 'CRITICAL' ? 'text-red-500' : 'text-amber-500'
                    }`}>
                      <span className={`w-2 h-2 rounded-full ${
                        alert.severity === 'CRITICAL' ? 'bg-red-500 animate-pulse' : 'bg-amber-500'
                      }`}></span>
                      {alert.severity}
                    </span>
                  </td>

                  {/* Source */}
                  <td className="py-4 px-6">
                    <div className="font-semibold text-slate-900 dark:text-white">{alert.source}</div>
                    <div className="text-[11px] font-mono text-slate-400">{alert.subSource}</div>
                  </td>

                  {/* Issue Description */}
                  <td className="py-4 px-6 max-w-xs">
                    <div className="font-bold text-slate-800 dark:text-zinc-200">{alert.title}</div>
                    <div className="text-xs text-slate-500 dark:text-zinc-400">{alert.description}</div>
                  </td>

                  {/* Timestamp */}
                  <td className="py-4 px-6 text-xs text-slate-500 dark:text-zinc-400">
                    {alert.timestamp}
                  </td>

                  {/* Status */}
                  <td className="py-4 px-6">
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded border uppercase tracking-wider ${
                      alert.status === 'NEW' 
                        ? 'border-red-200 text-red-500 bg-red-50/50 dark:bg-red-950/20' 
                        : 'border-amber-200 text-amber-600 bg-amber-50/50 dark:bg-amber-950/20'
                    }`}>
                      {alert.status}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="py-4 px-6 text-right">
                    <button className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 font-medium">
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Table Footer / Pagination */}
          <div className="p-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs text-slate-400">
            <span>SHOWING 1-3 OF 46 ACTIVE ALERTS</span>
            <div className="flex items-center gap-1">
              <button className="p-1 rounded border border-slate-200 dark:border-zinc-800 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-900">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button className="px-3 py-1 bg-blue-600 text-white rounded font-medium">1</button>
              <button className="px-3 py-1 border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-900 rounded">2</button>
              <button className="px-3 py-1 border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-900 rounded">3</button>
              <button className="p-1 rounded border border-slate-200 dark:border-zinc-800 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-900">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Section: Geospatial Map + Technician Status */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Geospatial Fault Density Heatmap */}
          <div className="lg:col-span-2 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-5 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                GEOSPATIAL FAULT DENSITY
              </h2>
              <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase text-red-500 tracking-wider">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
                LIVE HEATMAP
              </span>
            </div>

            {/* Simulated Live Map View */}
            <div className="relative w-full h-56 bg-slate-900 rounded-lg overflow-hidden flex items-center justify-center border border-slate-800">
              <div className="absolute inset-0 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:16px_16px] opacity-40"></div>
              
              {/* Simulated Fault Points */}
              <div className="absolute top-1/3 left-1/4 w-8 h-8 rounded-full bg-red-500/30 animate-pulse flex items-center justify-center">
                <div className="w-3 h-3 rounded-full bg-red-500"></div>
              </div>
              <div className="absolute top-1/2 left-2/3 w-10 h-10 rounded-full bg-amber-500/30 flex items-center justify-center">
                <div className="w-3 h-3 rounded-full bg-amber-500"></div>
              </div>

              {/* Map Footer Banner */}
              <div className="absolute bottom-3 left-3 bg-zinc-950/90 text-zinc-300 border border-zinc-800 text-[11px] px-3 py-1.5 rounded-lg backdrop-blur flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500"></span>
                Concentration detected in Daun Penh District
              </div>
            </div>
          </div>

          {/* Technician Status List */}
          <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-5 shadow-sm flex flex-col justify-between">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-4">
                TECHNICIAN STATUS
              </h2>

              <div className="space-y-4">
                {mockTechnicians.map((tech) => (
                  <div key={tech.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                   <img 
                    src={tech.avatar}
                    alt={tech.name}
                    width={36}
                    height={36}
                    className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-zinc-800"
                  /> 
                      <div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {tech.name}
                        </div>
                        <div className={`text-[10px] font-extrabold uppercase tracking-wider ${
                          tech.statusType === 'available' 
                            ? 'text-slate-400' 
                            : tech.statusType === 'onsite' 
                            ? 'text-amber-500' 
                            : 'text-red-500'
                        }`}>
                          {tech.status}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Assign Task Button */}
            <button className="w-full mt-6 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-bold text-xs py-3 rounded-xl uppercase tracking-wider transition-colors">
              ASSIGN NEW TASK
            </button>
          </div>
        </div>
      </main>

      {/* Floating Action Button */}
      <button className="fixed bottom-6 right-6 w-12 h-12 bg-slate-900 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-slate-800 transition-all">
        <Plus className="w-6 h-6" />
      </button>
    </div>
  );
}