'use client';

import { useState } from 'react';
import { 
  Search, 
  Bell, 
  HelpCircle, 
  Grid, 
  Download, 
  TrendingUp, 
  Trash2, 
  Truck, 
  BarChart2,
  PieChart,
  Clock,
  Filter
} from 'lucide-react';

interface ReportSummary {
  wasteCollected: string;
  wasteTrend: string;
  collectionsDone: number;
  collectionsTrend: string;
  overflowPrevented: number;
  overflowTrend: string;
  avgPickupTime: string;
  pickupTrend: string;
}

interface DistrictStat {
  district: string;
  totalBins: number;
  avgFillLevel: number;
  status: 'Critical' | 'Optimal' | 'Warning';
  topWasteType: string;
}

const summaryMetrics: ReportSummary = {
  wasteCollected: '18.4 Tons',
  wasteTrend: '+12.5% vs last month',
  collectionsDone: 342,
  collectionsTrend: '+8% vs last month',
  overflowPrevented: 94,
  overflowTrend: '+15% efficiency',
  avgPickupTime: '24 mins',
  pickupTrend: '-6 mins faster',
};

const districtData: DistrictStat[] = [
  { district: 'Daun Penh, Phnom Penh', totalBins: 45, avgFillLevel: 78, status: 'Critical', topWasteType: 'Plastic / Organic' },
  { district: 'Chamkarmon (BKK1), Phnom Penh', totalBins: 62, avgFillLevel: 54, status: 'Optimal', topWasteType: 'Recyclables' },
  { district: 'Toul Kork, Phnom Penh', totalBins: 38, avgFillLevel: 68, status: 'Warning', topWasteType: 'General Waste' },
  { district: 'Svay Dangkum, Siem Reap', totalBins: 50, avgFillLevel: 42, status: 'Optimal', topWasteType: 'Organic / Packaging' },
  { district: 'Mittapheap, Preah Sihanouk', totalBins: 30, avgFillLevel: 82, status: 'Critical', topWasteType: 'Commercial / Packaging' },
];

export default function AnalyticsReportsPage() {
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d');
  const [reportType, setReportType] = useState<'fill-rate' | 'collection' | 'efficiency'>('fill-rate');

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 flex flex-col">
      {/* Top Navbar */}
      <header className="h-16 bg-white dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800 px-6 flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search reports, metrics, or districts..."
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
        {/* Title Header & Time Period Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Analytics & Reports</h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              Insights into waste collection performance, bin telemetry, and collection efficiency.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center bg-slate-200/70 dark:bg-zinc-800 p-1 rounded-xl text-xs font-semibold">
              {(['7d', '30d', '90d', '1y'] as const).map((range) => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    timeRange === range
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
                  }`}
                >
                  {range.toUpperCase()}
                </button>
              ))}
            </div>

            <button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors shadow-sm">
              <Download className="w-4 h-4" />
              Export CSV/PDF
            </button>
          </div>
        </div>

        {/* Top Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[10px] font-bold uppercase tracking-wider">Total Waste Collected</span>
              <Trash2 className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {summaryMetrics.wasteCollected}
            </div>
            <p className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              {summaryMetrics.wasteTrend}
            </p>
          </div>

          <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[10px] font-bold uppercase tracking-wider">Collection Trips</span>
              <Truck className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {summaryMetrics.collectionsDone}
            </div>
            <p className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              {summaryMetrics.collectionsTrend}
            </p>
          </div>

          <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[10px] font-bold uppercase tracking-wider">Overflows Prevented</span>
              <BarChart2 className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {summaryMetrics.overflowPrevented}
            </div>
            <p className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              {summaryMetrics.overflowTrend}
            </p>
          </div>

          <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[10px] font-bold uppercase tracking-wider">Avg Response Time</span>
              <Clock className="w-4 h-4 text-indigo-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {summaryMetrics.avgPickupTime}
            </div>
            <p className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              {summaryMetrics.pickupTrend}
            </p>
          </div>
        </div>

        {/* Visual Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Visual Bar Chart */}
          <div className="lg:col-span-2 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm space-y-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                  Weekly Fill Rate & Pickup Trends
                </h2>
                <p className="text-xs text-slate-400">Average volume capacity reached before dispatch</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setReportType('fill-rate')}
                  className={`text-xs px-3 py-1.5 rounded-lg font-medium ${
                    reportType === 'fill-rate' ? 'bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-white' : 'text-slate-400'
                  }`}
                >
                  Fill Level
                </button>
                <button
                  onClick={() => setReportType('collection')}
                  className={`text-xs px-3 py-1.5 rounded-lg font-medium ${
                    reportType === 'collection' ? 'bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-white' : 'text-slate-400'
                  }`}
                >
                  Pickups
                </button>
              </div>
            </div>

            {/* Custom SVG Bar Chart Visual */}
            <div className="h-64 w-full flex items-end justify-between gap-3 pt-6 px-2 border-b border-slate-100 dark:border-zinc-800">
              {[
                { day: 'Mon', val: 65 },
                { day: 'Tue', val: 80 },
                { day: 'Wed', val: 45 },
                { day: 'Thu', val: 90 },
                { day: 'Fri', val: 75 },
                { day: 'Sat', val: 95 },
                { day: 'Sun', val: 60 },
              ].map((item, idx) => (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <div className="text-[10px] font-bold text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                    {item.val}%
                  </div>
                  <div
                    style={{ height: `${item.val}%` }}
                    className="w-full bg-blue-600 dark:bg-blue-500 rounded-t-md hover:bg-blue-700 transition-all"
                  ></div>
                  <span className="text-xs font-semibold text-slate-400 mt-2">{item.day}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-2">
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span> Peak fill threshold set at 80% capacity
              </span>
              <span>Updated 10 mins ago</span>
            </div>
          </div>

          {/* Waste Composition Pie Breakdown */}
          <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm flex flex-col justify-between space-y-4">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Waste Composition
              </h2>
              <p className="text-xs text-slate-400 mb-6">Categorized bin telemetry breakdown</p>

              <div className="space-y-4">
                {[
                  { type: 'Organic Waste', percentage: '42%', color: 'bg-emerald-500' },
                  { type: 'Plastics & Bottles', percentage: '28%', color: 'bg-blue-500' },
                  { type: 'Paper & Cardboard', percentage: '18%', color: 'bg-amber-500' },
                  { type: 'Hazardous / Other', percentage: '12%', color: 'bg-red-500' },
                ].map((item, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-zinc-300">
                      <span className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${item.color}`}></span>
                        {item.type}
                      </span>
                      <span>{item.percentage}</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-zinc-900 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${item.color}`}
                        style={{ width: item.percentage }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-xl text-xs text-slate-500 flex items-center gap-2">
              <PieChart className="w-4 h-4 text-blue-600 flex-shrink-0" />
              <span>Organic waste spikes on weekends in commercial sectors.</span>
            </div>
          </div>
        </div>

        {/* District Breakdown Table */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm">
          <div className="p-5 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                District Level Analytics
              </h2>
              <p className="text-xs text-slate-400">Monitoring regional bin deployment efficiency</p>
            </div>
            <button className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800 px-3 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-900">
              <Filter className="w-3.5 h-3.5" /> Filter Districts
            </button>
          </div>

          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-zinc-900/50 border-b border-slate-200 dark:border-zinc-800 text-xs text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-6 font-semibold">Location / District</th>
                <th className="py-3.5 px-6 font-semibold">Total Smartbins</th>
                <th className="py-3.5 px-6 font-semibold">Avg Fill Level</th>
                <th className="py-3.5 px-6 font-semibold">Status</th>
                <th className="py-3.5 px-6 font-semibold">Dominant Category</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
              {districtData.map((row, i) => (
                <tr key={i} className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/40 transition-colors">
                  <td className="py-4 px-6 font-semibold text-slate-900 dark:text-white">
                    {row.district}
                  </td>
                  <td className="py-4 px-6 font-bold text-slate-700 dark:text-zinc-300">
                    {row.totalBins}
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-slate-800 dark:text-zinc-200 w-8">{row.avgFillLevel}%</span>
                      <div className="w-24 bg-slate-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${
                            row.avgFillLevel > 75 ? 'bg-red-500' : row.avgFillLevel > 60 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${row.avgFillLevel}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                      row.status === 'Critical'
                        ? 'bg-red-100 text-red-600 dark:bg-red-950/40'
                        : row.status === 'Warning'
                        ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/40'
                        : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40'
                    }`}>
                      {row.status}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-xs text-slate-500 dark:text-zinc-400">
                    {row.topWasteType}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}