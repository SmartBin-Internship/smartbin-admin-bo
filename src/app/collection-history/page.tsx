'use client';

import { 
  Search, 
  Bell, 
  HelpCircle, 
  Grid, 
  MapPin, 
  Download, 
  Filter, 
  ChevronLeft, 
  ChevronRight,
  TrendingUp,
} from 'lucide-react';

interface CollectionRecord {
  id: string;
  routeId: string;
  driverName: string;
  district: string;
  binsEmptied: number;
  totalWeightKg: number;
  completedAt: string;
  duration: string;
  status: 'COMPLETED' | 'IN_PROGRESS' | 'PARTIAL';
}

const mockCollections: CollectionRecord[] = [
  {
    id: 'TRP-1092',
    routeId: 'ROUTE-PP-01',
    driverName: 'Sokha Chan',
    district: 'Daun Penh, Phnom Penh',
    binsEmptied: 18,
    totalWeightKg: 1450,
    completedAt: 'Today, 09:30 AM',
    duration: '1h 45m',
    status: 'COMPLETED',
  },
  {
    id: 'TRP-1091',
    routeId: 'ROUTE-PP-04',
    driverName: 'Vanna Meas',
    district: 'Chamkarmon (BKK1), Phnom Penh',
    binsEmptied: 24,
    totalWeightKg: 2100,
    completedAt: 'Today, 08:15 AM',
    duration: '2h 10m',
    status: 'COMPLETED',
  },
  {
    id: 'TRP-1090',
    routeId: 'ROUTE-SR-02',
    driverName: 'Khemra Heng',
    district: 'Svay Dangkum, Siem Reap',
    binsEmptied: 15,
    totalWeightKg: 980,
    completedAt: 'Yesterday, 04:45 PM',
    duration: '1h 20m',
    status: 'COMPLETED',
  },
  {
    id: 'TRP-1089',
    routeId: 'ROUTE-SHV-01',
    driverName: 'Bora Keo',
    district: 'Mittapheap, Preah Sihanouk',
    binsEmptied: 12,
    totalWeightKg: 1120,
    completedAt: 'Yesterday, 02:10 PM',
    duration: '1h 55m',
    status: 'PARTIAL',
  },
  {
    id: 'TRP-1088',
    routeId: 'ROUTE-PP-02',
    driverName: 'Sokha Chan',
    district: 'Toul Kork, Phnom Penh',
    binsEmptied: 20,
    totalWeightKg: 1850,
    completedAt: 'Yesterday, 10:00 AM',
    duration: '2h 05m',
    status: 'COMPLETED',
  },
];

export default function CollectionHistoryPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 flex flex-col">
      {/* Top Navbar */}
      <header className="h-16 bg-white dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800 px-6 flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search trips, route IDs, drivers, or districts..."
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
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Collection History</h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              Audit log of completed waste dispatch runs, collected volumes, and field activity.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button className="flex items-center gap-2 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-900 transition-colors">
              <Filter className="w-4 h-4" /> Filter Logs
            </button>
            <button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors shadow-sm">
              <Download className="w-4 h-4" /> Export Audit Log
            </button>
          </div>
        </div>

        {/* Stats Summary Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">TRIPS COMPLETED THIS MONTH</span>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">128 Runs</div>
            <p className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" /> +14 trips vs last month
            </p>
          </div>

          <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">TOTAL WEIGHT COLLECTED</span>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">7,500 Kg</div>
            <p className="text-xs text-slate-500">7.5 Metric Tons</p>
          </div>

          <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">AVG TRIP DURATION</span>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">1h 48m</div>
            <p className="text-xs text-emerald-600 font-semibold">-12 mins route optimization</p>
          </div>

          <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">SUCCESS RATE</span>
            <div className="text-2xl font-bold text-emerald-600">97.8%</div>
            <p className="text-xs text-slate-500">Target pick-ups fulfilled</p>
          </div>
        </div>

        {/* History Table */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-zinc-900/50 border-b border-slate-200 dark:border-zinc-800 text-xs text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-6 font-semibold">Trip / Route ID</th>
                <th className="py-3.5 px-6 font-semibold">Driver / Collector</th>
                <th className="py-3.5 px-6 font-semibold">District Area</th>
                <th className="py-3.5 px-6 font-semibold">Bins Serviced</th>
                <th className="py-3.5 px-6 font-semibold">Total Weight</th>
                <th className="py-3.5 px-6 font-semibold">Completed Time</th>
                <th className="py-3.5 px-6 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
              {mockCollections.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/40 transition-colors">
                  <td className="py-4 px-6">
                    <div className="font-bold text-slate-900 dark:text-white">{item.id}</div>
                    <div className="text-xs font-mono text-slate-400">{item.routeId}</div>
                  </td>

                  <td className="py-4 px-6 font-medium text-slate-800 dark:text-zinc-200">
                    {item.driverName}
                  </td>

                  <td className="py-4 px-6 text-slate-600 dark:text-zinc-400 text-xs">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {item.district}
                    </span>
                  </td>

                  <td className="py-4 px-6 font-bold text-slate-800 dark:text-zinc-200">
                    {item.binsEmptied} bins
                  </td>

                  <td className="py-4 px-6 font-mono font-semibold text-slate-900 dark:text-white">
                    {item.totalWeightKg} kg
                  </td>

                  <td className="py-4 px-6 text-xs text-slate-500">
                    <div>{item.completedAt}</div>
                    <div className="text-[10px] text-slate-400">Duration: {item.duration}</div>
                  </td>

                  <td className="py-4 px-6">
                    <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                      item.status === 'COMPLETED'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                    }`}>
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pagination */}
          <div className="p-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs text-slate-400">
            <span>SHOWING 1-5 OF 128 HISTORICAL TRIPS</span>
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
    </div>
  );
}