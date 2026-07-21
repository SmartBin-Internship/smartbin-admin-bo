'use client';

import { useState } from 'react';
import { 
  Search, 
  Bell, 
  HelpCircle, 
  Grid, 
  FileText, 
  Plus, 
  Globe, 
  Eye, 
  Edit3, 
  Trash2, 
  Megaphone, 
} from 'lucide-react';

interface ContentItem {
  id: string;
  title: string;
  category: 'Announcement' | 'Mobile Banner' | 'Guide / FAQ' | 'System Notice';
  targetAudience: 'Public App' | 'Driver App' | 'Admin Portal';
  updatedAt: string;
  status: 'Published' | 'Draft' | 'Archived';
  author: string;
}

const mockContent: ContentItem[] = [
  {
    id: 'CMS-01',
    title: 'Phnom Penh Clean City Community Recycling Initiative',
    category: 'Announcement',
    targetAudience: 'Public App',
    updatedAt: '2 hours ago',
    status: 'Published',
    author: 'Admin Team',
  },
  {
    id: 'CMS-02',
    title: 'New Route Optimization Guidelines for Drivers',
    category: 'Guide / FAQ',
    targetAudience: 'Driver App',
    updatedAt: 'Yesterday',
    status: 'Published',
    author: 'Operations Lead',
  },
  {
    id: 'CMS-03',
    title: 'Scheduled Gateway Maintenance in Siem Reap District',
    category: 'System Notice',
    targetAudience: 'Public App',
    updatedAt: '3 days ago',
    status: 'Draft',
    author: 'System Admin',
  },
  {
    id: 'CMS-04',
    title: 'Proper Hazardous Waste Sorting Campaign',
    category: 'Mobile Banner',
    targetAudience: 'Public App',
    updatedAt: '1 week ago',
    status: 'Published',
    author: 'Marketing Team',
  },
];

export default function CMSPage() {
  const [activeTab, setActiveTab] = useState<'all' | 'published' | 'drafts'>('all');

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 flex flex-col">
      {/* Top Navbar */}
      <header className="h-16 bg-white dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800 px-6 flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search articles, banners, announcements..."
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
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Content Management (CMS)</h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              Manage public announcements, mobile app banners, and user notifications.
            </p>
          </div>
          <button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors shadow-sm">
            <Plus className="w-4 h-4" /> Create New Content
          </button>
        </div>

        {/* Quick Category Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">PUBLIC ANNOUNCEMENTS</span>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">12 Active</div>
            </div>
            <Megaphone className="w-8 h-8 text-blue-600 opacity-80" />
          </div>

          <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">MOBILE BANNERS</span>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">4 Active Banners</div>
            </div>
            <Globe className="w-8 h-8 text-emerald-600 opacity-80" />
          </div>

          <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">DRIVER GUIDES & FAQS</span>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">8 Documents</div>
            </div>
            <FileText className="w-8 h-8 text-indigo-600 opacity-80" />
          </div>
        </div>

        {/* Table View */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
            <div className="flex gap-2">
              <button
                onClick={() => setActiveTab('all')}
                className={`text-xs px-3 py-1.5 rounded-lg font-semibold ${
                  activeTab === 'all' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                All Articles
              </button>
              <button
                onClick={() => setActiveTab('published')}
                className={`text-xs px-3 py-1.5 rounded-lg font-semibold ${
                  activeTab === 'published' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Published
              </button>
              <button
                onClick={() => setActiveTab('drafts')}
                className={`text-xs px-3 py-1.5 rounded-lg font-semibold ${
                  activeTab === 'drafts' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Drafts
              </button>
            </div>
          </div>

          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-zinc-900/50 border-b border-slate-200 dark:border-zinc-800 text-xs text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-6 font-semibold">Title</th>
                <th className="py-3.5 px-6 font-semibold">Category</th>
                <th className="py-3.5 px-6 font-semibold">Audience</th>
                <th className="py-3.5 px-6 font-semibold">Last Modified</th>
                <th className="py-3.5 px-6 font-semibold">Status</th>
                <th className="py-3.5 px-6 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
              {mockContent.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/40 transition-colors">
                  <td className="py-4 px-6 max-w-sm">
                    <div className="font-bold text-slate-900 dark:text-white line-clamp-1">{item.title}</div>
                    <div className="text-xs text-slate-400">By {item.author}</div>
                  </td>

                  <td className="py-4 px-6">
                    <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-md">
                      {item.category}
                    </span>
                  </td>

                  <td className="py-4 px-6 text-xs text-slate-600 dark:text-zinc-400">
                    {item.targetAudience}
                  </td>

                  <td className="py-4 px-6 text-xs text-slate-400">
                    {item.updatedAt}
                  </td>

                  <td className="py-4 px-6">
                    <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                      item.status === 'Published'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                        : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                    }`}>
                      {item.status}
                    </span>
                  </td>

                  <td className="py-4 px-6 text-right">
                    <div className="flex items-center justify-end gap-2 text-slate-400">
                      <button className="p-1 hover:text-slate-700 dark:hover:text-white">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button className="p-1 hover:text-blue-600">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button className="p-1 hover:text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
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