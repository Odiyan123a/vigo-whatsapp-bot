'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw, Radio } from 'lucide-react';

export default function LiveDashboardRefresher() {
  const router = useRouter();
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setLastUpdated(new Date());
    setTimeout(() => setIsRefreshing(false), 600);
  };

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      setIsRefreshing(true);
      router.refresh();
      setLastUpdated(new Date());
      setTimeout(() => setIsRefreshing(false), 500);
    }, 5000);

    return () => clearInterval(interval);
  }, [autoRefresh, router]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${
          autoRefresh
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-gray-50 text-gray-500 border-gray-200'
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full ${
            autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'
          }`}
        />
        <span>{autoRefresh ? 'Live Sync (Every 5s)' : 'Sync Paused'}</span>
      </div>

      <button
        onClick={() => setAutoRefresh(!autoRefresh)}
        className="rounded-xl border border-vigo-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-vigo-gray-600 hover:bg-vigo-gray-50"
      >
        {autoRefresh ? 'Pause' : 'Resume'}
      </button>

      <button
        onClick={handleRefresh}
        className="inline-flex items-center gap-1 rounded-xl border border-vigo-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-vigo-gray-600 hover:bg-vigo-gray-50"
      >
        <RefreshCw className={`h-3 w-3 ${isRefreshing ? 'animate-spin text-vigo-blue' : ''}`} />
        <span>Update</span>
      </button>
    </div>
  );
}
