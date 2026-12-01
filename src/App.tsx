import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarDays,
  Cloud,
  CloudOff,
  Database,
  FileSpreadsheet,
  Layers,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { DailyAnalytics } from './components/DailyAnalytics';
import { DataManager } from './components/DataManager';
import { MonthlyAnalytics } from './components/MonthlyAnalytics';
import { OverviewDashboard } from './components/OverviewDashboard';
import { WhatIfSimulator } from './components/WhatIfSimulator';
import { ZaloReportPanel } from './components/ZaloReportPanel';
import { createNextMonthFromPrevious, getInitialDatasets } from './data/seedData';
import { ensureCurrentMonthDataset } from './engine/backstageSync';
import { exportMonthToExcel } from './engine/importExport';
import { buildDailySeries, evaluateMonth } from './engine/kpiEngine';
import { getVnTimeParts } from './engine/reportBuilder';
import { generateActionRecommendations } from './engine/solutionEngine';
import type { DailyLogEntry, MonthDataset } from './types/kpi';

const STORAGE_KEY = 'tiktok_live_kpi_studio_v1';

type TabKey = 'overview' | 'daily' | 'monthly' | 'simulator' | 'zalo' | 'data';

function loadStoredDatasets(): MonthDataset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return ensureCurrentMonthDataset(getInitialDatasets()).datasets;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].month) {
      return ensureCurrentMonthDataset(parsed).datasets;
    }
  } catch {
    // ignore corrupted local storage
  }
  return ensureCurrentMonthDataset(getInitialDatasets()).datasets;
}

function pickInitialActiveMonth(list: MonthDataset[]): string {
  const vnMonth = getVnTimeParts().monthKey;
  const exact = list.find((d) => d.month === vnMonth);
  // If current month already has activity, open it; on Day 1 while Backstage still wraps prev month, open latest active month
  if (exact && (exact.creators.some((c) => c.diamonds > 0) || getVnTimeParts().dayOfMonth >= 2)) {
    return exact.month;
  }
  const latestActive = [...list]
    .sort((a, b) => a.month.localeCompare(b.month))
    .reverse()
    .find((d) => d.creators.some((c) => c.diamonds > 0));
  return latestActive?.month ?? exact?.month ?? list[list.length - 1]?.month ?? '2026-11';
}

export default function App() {
  const [datasets, setDatasets] = useState<MonthDataset[]>(loadStoredDatasets);
  const [activeMonth, setActiveMonth] = useState<string>(() =>
    pickInitialActiveMonth(loadStoredDatasets())
  );
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [serverConnected, setServerConnected] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [bookmarkletBanner, setBookmarkletBanner] = useState<string | null>(null);
  const hydratedFromServer = useRef(false);

  // Handle 1-Click Bookmarklet hash bridge (#bsync=<base64>) when triggered from remote PC HTTPS -> VPS HTTP
  useEffect(() => {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#bsync=')) return;
    const encoded = hash.slice('#bsync='.length);
    window.history.replaceState(null, '', window.location.pathname);
    try {
      const jsonStr = decodeURIComponent(escape(atob(decodeURIComponent(encoded))));
      const payload = JSON.parse(jsonStr);
      fetch('/api/backstage/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res.ok && Array.isArray(res.datasets)) {
            hydratedFromServer.current = true;
            setDatasets(res.datasets);
            if (res.log?.month) setActiveMonth(res.log.month);
            setBookmarkletBanner(`✅ ${res.log?.message || 'Đã đồng bộ dữ liệu từ Bookmarklet thành công!'}`);
            setTimeout(() => setBookmarkletBanner(null), 8000);
          }
        })
        .catch(() => {});
    } catch {
      // invalid hash payload
    }
  }, []);

  // Hydrate datasets from VPS backend server on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/datasets');
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data.ok && Array.isArray(data.datasets) && data.datasets.length > 0) {
          hydratedFromServer.current = true;
          setServerConnected(true);
          setDatasets(data.datasets);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.datasets));
          } catch {
            // ignore
          }
        }
      } catch {
        setServerConnected(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist to localStorage immediately & sync to VPS backend (debounced)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(datasets));
    } catch {
      // ignore quota errors
    }

    if (!serverConnected) return;
    if (hydratedFromServer.current) {
      hydratedFromServer.current = false;
      return;
    }

    setSyncStatus('saving');
    const timer = setTimeout(async () => {
      try {
        const r = await fetch('/api/datasets', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ datasets }),
        });
        if (r.ok) {
          setSyncStatus('saved');
          setTimeout(() => setSyncStatus('idle'), 2000);
        }
      } catch {
        setSyncStatus('idle');
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [datasets, serverConnected]);

  const sortedDatasets = useMemo(
    () => [...datasets].sort((a, b) => a.month.localeCompare(b.month)),
    [datasets]
  );

  const activeDataset = useMemo(
    () =>
      sortedDatasets.find((d) => d.month === activeMonth) ??
      sortedDatasets[sortedDatasets.length - 1],
    [sortedDatasets, activeMonth]
  );

  const prevDataset = useMemo(() => {
    const idx = sortedDatasets.findIndex((d) => d.month === activeDataset.month);
    return idx > 0 ? sortedDatasets[idx - 1] : null;
  }, [sortedDatasets, activeDataset]);

  const summary = useMemo(() => evaluateMonth(activeDataset), [activeDataset]);
  const prevSummary = useMemo(
    () => (prevDataset ? evaluateMonth(prevDataset) : null),
    [prevDataset]
  );
  const dailySeries = useMemo(() => buildDailySeries(activeDataset), [activeDataset]);
  const recommendations = useMemo(
    () => generateActionRecommendations(activeDataset, summary),
    [activeDataset, summary]
  );

  const updateActiveDataset = (updated: MonthDataset) => {
    setDatasets((prev) => prev.map((d) => (d.month === updated.month ? updated : d)));
  };

  const handleSaveDailyLogsForDate = (
    date: string,
    logs: DailyLogEntry[],
    advanceCurrentDay?: number
  ) => {
    const updated: MonthDataset = {
      ...activeDataset,
      currentDay: advanceCurrentDay
        ? Math.max(activeDataset.currentDay, advanceCurrentDay)
        : activeDataset.currentDay,
      lastUpdated: new Date().toLocaleString('vi-VN'),
      dailyLogs: [...activeDataset.dailyLogs.filter((l) => l.date !== date), ...logs],
    };
    updateActiveDataset(updated);
  };

  const handleCreateNextMonth = () => {
    const latest = sortedDatasets[sortedDatasets.length - 1];
    const [y, m] = latest.month.split('-').map(Number);
    const nextY = m === 12 ? y + 1 : y;
    const nextM = m === 12 ? 1 : m + 1;
    const nextKey = `${nextY}-${String(nextM).padStart(2, '0')}`;
    if (datasets.some((d) => d.month === nextKey)) {
      setActiveMonth(nextKey);
      return;
    }
    const nextDs = createNextMonthFromPrevious(latest, nextKey);
    setDatasets((prev) => [...prev, nextDs]);
    setActiveMonth(nextKey);
  };

  const handleResetToSeed = () => {
    const fresh = getInitialDatasets();
    setDatasets(fresh);
    setActiveMonth('2026-11');
  };

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode; highlight?: boolean }> = [
    { key: 'overview', label: 'Tổng quan', icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { key: 'daily', label: 'Từng Ngày', icon: <CalendarDays className="h-3.5 w-3.5" /> },
    { key: 'monthly', label: 'Từng Tháng', icon: <Layers className="h-3.5 w-3.5" /> },
    { key: 'simulator', label: 'What-If', icon: <Sliders className="h-3.5 w-3.5" /> },
    { key: 'zalo', label: 'Tự động Backstage & Zalo', icon: <Bell className="h-3.5 w-3.5" />, highlight: true },
    { key: 'data', label: 'Dữ liệu & Excel', icon: <Database className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 via-pink-500 to-cyan-400 shadow-lg shadow-rose-500/25">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base font-extrabold tracking-tight text-white">
                    TikTok LIVE KPI Studio
                  </h1>
                  <span className="rounded-md bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                    [VN] 2026 Policy
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                      serverConnected
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {serverConnected ? (
                      <>
                        <Cloud className="h-3 w-3" />
                        {syncStatus === 'saving'
                          ? 'Đang lưu Server...'
                          : syncStatus === 'saved'
                          ? 'Đã đồng bộ Server'
                          : 'Server VPS Online'}
                      </>
                    ) : (
                      <>
                        <CloudOff className="h-3 w-3" />
                        Chế độ Local
                      </>
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Đại lý <strong className="text-slate-200">{activeDataset.agencyName}</strong> · Phân tích 7 Quỹ thưởng & Báo cáo Zalo 08:00
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activeDataset.month}
                onChange={(e) => setActiveMonth(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-white focus:border-rose-500 focus:outline-none"
              >
                {sortedDatasets.map((d) => (
                  <option key={d.month} value={d.month}>
                    {d.label} ({d.currentDay}/{d.daysInMonth}d)
                  </option>
                ))}
              </select>

              <button
                onClick={() => exportMonthToExcel(activeDataset)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Xuất Excel
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="mt-3 flex flex-wrap gap-1.5">
            {tabs.map((t) => {
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setActiveTab(t.key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-rose-500 text-white shadow-md shadow-rose-500/25'
                      : t.highlight
                      ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/20'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {bookmarkletBanner && (
          <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-200">
            {bookmarkletBanner}
          </div>
        )}
        {activeTab === 'overview' && (
          <OverviewDashboard
            dataset={activeDataset}
            summary={summary}
            prevSummary={prevSummary}
            dailySeries={dailySeries}
            recommendations={recommendations}
            onGoToSimulator={() => setActiveTab('simulator')}
            onGoToDaily={() => setActiveTab('daily')}
          />
        )}

        {activeTab === 'daily' && (
          <DailyAnalytics
            dataset={activeDataset}
            summary={summary}
            dailySeries={dailySeries}
            onSaveDailyLogsForDate={handleSaveDailyLogsForDate}
          />
        )}

        {activeTab === 'monthly' && (
          <MonthlyAnalytics
            datasets={sortedDatasets}
            activeMonth={activeDataset.month}
            onSelectMonth={(m) => {
              setActiveMonth(m);
              setActiveTab('overview');
            }}
            onCreateNextMonth={handleCreateNextMonth}
          />
        )}

        {activeTab === 'simulator' && (
          <WhatIfSimulator dataset={activeDataset} actualSummary={summary} />
        )}

        {activeTab === 'zalo' && (
          <ZaloReportPanel
            datasets={sortedDatasets}
            activeMonth={activeDataset.month}
            serverConnected={serverConnected}
            onDatasetsSynced={(next) => {
              hydratedFromServer.current = true;
              setDatasets(next);
            }}
          />
        )}

        {activeTab === 'data' && (
          <DataManager
            dataset={activeDataset}
            allDatasets={sortedDatasets}
            onUpdateDataset={updateActiveDataset}
            onReplaceAllDatasets={(all) => {
              setDatasets(all);
              setActiveMonth(all[all.length - 1].month);
            }}
            onResetToSeed={handleResetToSeed}
          />
        )}
      </main>
    </div>
  );
}
