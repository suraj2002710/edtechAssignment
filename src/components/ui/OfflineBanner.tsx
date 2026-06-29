'use client';

import { useOnline } from '@/hooks/useOnline';
import { WifiOff } from 'lucide-react';

export default function OfflineBanner() {
  const isOnline = useOnline();
  if (isOnline) return null;

  return (
    <div className="bg-amber-500 text-white px-4 py-2 text-center text-sm font-medium flex items-center justify-center gap-2">
      <WifiOff size={16} />
      You are offline. Changes will be saved locally and synced when you reconnect.
    </div>
  );
}
