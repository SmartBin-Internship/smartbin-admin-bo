"use client";


import {
  Activity,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock3,
  Database,
  MapPin,
  Plus,
  Radio,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Users,
  Warehouse,
  Wifi,
  WifiOff,
  Zap,
} from "lucide-react";

import dynamic from "next/dynamic";

const SmartBinMap = dynamic(
  () => import("../../components/map/SmartBinMap"),
  {
    ssr: false,
  }
);

const kpis = [
  {
    label: "Total SmartBins",
    value: "14,512",
    description: "14,200 online · 312 offline",
    icon: Warehouse,
    trend: "+8.4%",
    trendType: "positive",
    iconClass: "text-sky-600 dark:text-sky-400",
  },
  {
    label: "Active Gateways",
    value: "542",
    description: "98.2% average signal quality",
    icon: Radio,
    trend: "+4.2%",
    trendType: "positive",
    iconClass: "text-emerald-600 dark:text-emerald-400",
  },
  {
    label: "Active Owners",
    value: "1,248",
    description: "Enterprise and municipal clients",
    icon: Users,
    trend: "+12.5%",
    trendType: "positive",
    iconClass: "text-violet-600 dark:text-violet-400",
  },
  {
    label: "System Uptime",
    value: "99.98%",
    description: "All services operating normally",
    icon: ShieldCheck,
    trend: "Excellent",
    trendType: "neutral",
    iconClass: "text-amber-600 dark:text-amber-400",
  },
];

const services = [
  {
    name: "Backend API",
    description: "v2.4.1",
    latency: "24ms",
    icon: Server,
  },
  {
    name: "PostgreSQL",
    description: "Primary database",
    latency: "12ms",
    icon: Database,
  },
  {
    name: "LoRaWAN Network",
    description: "542 gateways connected",
    latency: "98.2%",
    icon: Radio,
  },
  {
    name: "WebSocket",
    description: "Real-time connections",
    latency: "4.2k active",
    icon: Wifi,
  },
];

const quickActions = [
  {
    title: "Create Owner",
    description: "Register a new platform owner",
    icon: Users,
  },
  {
    title: "Register SmartBin",
    description: "Connect a new IoT device",
    icon: Warehouse,
  },
  {
    title: "Add Gateway",
    description: "Expand your network coverage",
    icon: Radio,
  },
];

const activities = [
  {
    title: "Gateway GW-004 connected",
    description: "Successfully connected to LoRaWAN network",
    time: "2 min ago",
    icon: Radio,
  },
  {
    title: "New owner registered",
    description: "CityOfLondon enterprise account activated",
    time: "18 min ago",
    icon: Users,
  },
  {
    title: "SmartBin capacity alert",
    description: "SB-4022 reached 92% capacity in Sector 7-C",
    time: "45 min ago",
    icon: TriangleAlert,
  },
  {
    title: "Collection route completed",
    description: "Morning fleet collection successfully completed",
    time: "1 hr ago",
    icon: CheckCircle2,
  },
];

const alerts = [
  {
    title: "North Gate SmartBin",
    description: "Capacity reached 92%",
    location: "Central Market · Sector 7-C",
    time: "5 min ago",
    type: "warning",
    icon: TriangleAlert,
  },
  {
    title: "Gateway GW-009",
    description: "No heartbeat received",
    location: "Harbor Front",
    time: "12 min ago",
    type: "critical",
    icon: WifiOff,
  },
  {
    title: "SmartBin SB-1092",
    description: "Unstable sensor readings",
    location: "Main Walk",
    time: "28 min ago",
    type: "warning",
    icon: Activity,
  },
];

const mapPins = [
  { left: "18%", top: "28%", color: "bg-emerald-500", label: "Online" },
  { left: "34%", top: "52%", color: "bg-emerald-500", label: "Online" },
  { left: "56%", top: "37%", color: "bg-amber-500", label: "Warning" },
  { left: "72%", top: "61%", color: "bg-emerald-500", label: "Online" },
  { left: "85%", top: "24%", color: "bg-rose-500", label: "Offline" },
];

const binData = [
  { id: '1', latitude: 11.5564, longitude: 104.9282, status: 'available' as const, name: 'Bin #001', fillLevel: 45 },
  { id: '2', latitude: 11.5654, longitude: 104.9412, status: 'full' as const, name: 'Bin #002', fillLevel: 92 },
  { id: '3', latitude: 11.5482, longitude: 104.9355, status: 'warning' as const, name: 'Bin #003', fillLevel: 78 },
  { id: '4', latitude: 11.5701, longitude: 104.9208, status: 'available' as const, name: 'Bin #004', fillLevel: 30 },
  { id: '5', latitude: 11.5389, longitude: 104.9456, status: 'offline' as const, name: 'Bin #005', fillLevel: 0 },
];

const alertStyles = {
  warning:
    "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300",
  critical:
    "bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300",
};

export default function DashboardPage() {
  return (
    <div className="h-screen space-y-6 bg-zinc-50 p-4 dark:bg-zinc-950 sm:p-6">
      {/* HEADER */}
      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-sky-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-sky-700 dark:bg-sky-950/30 dark:text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              IoT Operations Center
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
              SmartBin Network Overview
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              Monitor your SmartBins, gateways, owners, and platform services
              from one centralized dashboard.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />

              <input
                type="search"
                placeholder="Search SmartBins, owners..."
                className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-4 text-sm outline-none transition focus:border-sky-500 focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:bg-zinc-900 sm:w-72"
              />
            </div>

            <button className="flex h-11 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white transition hover:bg-sky-700">
              <Plus className="h-4 w-4" />
              Add Device
            </button>
          </div>
        </div>

        {/* KPI CARDS */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((item) => {
            return (
              <article
                key={item.label}
                className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 transition hover:border-sky-200 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-950"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-normal uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      {item.label}
                    </p>

                    <p className="mt-3 text-3xl font-bold text-zinc-900 dark:text-white">
                      {item.value}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {item.description}
                  </p>

                  <span
                    className={`whitespace-nowrap text-xs font-semibold ${
                      item.trendType === "positive"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-zinc-500"
                    }`}
                  >
                    {item.trend}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* MAIN CONTENT */}
      <div className="grid gap-6 xl:grid-cols-[1.5fr_0.8fr]">
        <div className="space-y-6">
          {/* SYSTEM HEALTH */}
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                  System Health
                </h2>

                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Live status of your infrastructure
                </p>
              </div>

              <span className="flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                All Systems Operational
              </span>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {services.map((service) => {
                const Icon = service.icon;

                return (
                  <div
                    key={service.name}
                    className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800"
                  >
                    <div className="flex items-center justify-between">
                      <div className="rounded-xl bg-sky-50 p-2.5 text-sky-600 dark:bg-sky-950/30 dark:text-sky-400">
                        <Icon className="h-5 w-5" />
                      </div>

                      <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Healthy
                      </span>
                    </div>

                    <p className="mt-4 text-sm font-semibold text-zinc-900 dark:text-white">
                      {service.name}
                    </p>

                    <div className="mt-1 flex items-center justify-between">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {service.description}
                      </p>

                      <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        {service.latency}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* NETWORK MAP */}
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                  Network Activity
                </h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Real-time SmartBin and gateway distribution
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  Online
                </span>

                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  Warning
                </span>

                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  Offline
                </span>
              </div>
            </div>

            <div className="relative mt-6 h-[420px] overflow-hidden rounded-2xl border border-zinc-200 bg-gradient-to-br from-sky-50 via-white to-emerald-50 dark:border-zinc-800 dark:from-zinc-950 dark:via-zinc-900 dark:to-slate-900">
              <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(to_right,#94a3b8_1px,transparent_1px),linear-gradient(to_bottom,#94a3b8_1px,transparent_1px)] [background-size:60px_60px]" />

              <div className="absolute left-[18%] top-[28%] h-40 w-40 rounded-full bg-sky-400/10 blur-3xl" />
              <div className="absolute right-[15%] top-[35%] h-48 w-48 rounded-full bg-emerald-400/10 blur-3xl" />

              <div>
                <SmartBinMap bins={binData} />
              </div>

              {mapPins.map((pin, index) => (
                <div
                  key={index}
                  className="absolute"
                  style={{
                    left: pin.left,
                    top: pin.top,
                  }}
                >
                  <div
                    className={`relative h-5 w-5 rounded-full ${pin.color} shadow-lg`}
                  >
                    <span className="absolute inset-1 rounded-full bg-white" />
                  </div>

                  <div className="absolute left-1/2 top-7 -translate-x-1/2 whitespace-nowrap rounded-lg bg-white px-2 py-1 text-[10px] font-semibold text-zinc-600 shadow-md dark:bg-zinc-950 dark:text-zinc-300">
                    Gateway {index + 1}
                  </div>
                </div>
              ))}

              <div className="absolute bottom-5 left-5 rounded-2xl border border-zinc-200 bg-white/90 p-4 shadow-lg backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Network Summary
                </p>

                <div className="mt-3 grid grid-cols-3 gap-5">
                  <div>
                    <p className="text-xl font-bold text-zinc-900 dark:text-white">
                      542
                    </p>
                    <p className="text-xs text-zinc-500">Gateways</p>
                  </div>

                  <div>
                    <p className="text-xl font-bold text-zinc-900 dark:text-white">
                      14.2k
                    </p>
                    <p className="text-xs text-zinc-500">Devices</p>
                  </div>

                  <div>
                    <p className="text-xl font-bold text-emerald-600">
                      97.8%
                    </p>
                    <p className="text-xs text-zinc-500">Online</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT SIDEBAR */}
        <div className="space-y-6">
          {/* QUICK ACTIONS */}
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                  Quick Actions
                </h2>

                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Common administration tasks
                </p>
              </div>

              <Zap className="h-5 w-5 text-amber-500" />
            </div>

            <div className="mt-5 space-y-3">
              {quickActions.map((action) => {
                const Icon = action.icon;

                return (
                  <button
                    key={action.title}
                    className="group flex w-full items-center gap-3 rounded-2xl border border-zinc-200 p-4 text-left transition hover:border-sky-300 hover:bg-sky-50 dark:border-zinc-800 dark:hover:border-sky-800 dark:hover:bg-sky-950/20"
                  >
                    <div className="rounded-xl bg-sky-50 p-3 text-sky-600 dark:bg-sky-950/30 dark:text-sky-400">
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                        {action.title}
                      </p>

                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {action.description}
                      </p>
                    </div>

                    <ArrowRight className="h-4 w-4 text-zinc-400 transition group-hover:translate-x-1 group-hover:text-sky-500" />
                  </button>
                );
              })}
            </div>
          </section>

          {/* ALERTS */}
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                  Active Alerts
                </h2>

                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Requires attention
                </p>
              </div>

              <Bell className="h-5 w-5 text-amber-500" />
            </div>

            <div className="mt-5 space-y-3">
              {alerts.map((alert) => {
                const Icon = alert.icon;

                return (
                  <div
                    key={alert.title}
                    className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800"
                  >
                    <div className="flex gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${alertStyles[alert.type as keyof typeof alertStyles]}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                            {alert.title}
                          </p>

                          <span className="whitespace-nowrap text-[10px] text-zinc-400">
                            {alert.time}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                          {alert.description}
                        </p>

                        <div className="mt-2 flex items-center gap-1 text-[11px] text-zinc-400">
                          <MapPin className="h-3 w-3" />
                          {alert.location}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ACTIVITY */}
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                  Recent Activity
                </h2>

                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Latest system events
                </p>
              </div>

              <Clock3 className="h-5 w-5 text-zinc-400" />
            </div>

            <div className="mt-5 space-y-5">
              {activities.map((activity) => {
                const Icon = activity.icon;

                return (
                  <div key={activity.title} className="flex gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-600 dark:bg-sky-950/30 dark:text-sky-400">
                      <Icon className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-zinc-900 dark:text-white">
                          {activity.title}
                        </p>

                        <span className="whitespace-nowrap text-[10px] text-zinc-400">
                          {activity.time}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {activity.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}