'use client';

import { useEffect } from 'react';
import { useUiStore } from '@/lib/store';

export default function Toast() {
  const message = useUiStore((s) => s.toast);
  const toastId = useUiStore((s) => s.toastId);
  const clearToast = useUiStore((s) => s.clearToast);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => clearToast(), 2200);
    return () => clearTimeout(timer);
  }, [message, toastId, clearToast]);

  return (
    <div id="toast" style={{ display: message ? 'block' : 'none' }}>
      {message}
    </div>
  );
}
