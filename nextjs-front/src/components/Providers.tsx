'use client';

import { useEffect, type ReactNode } from 'react';
import { useAuthStore } from '@/lib/store';
import Toast from './Toast';

export default function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    // Restore the session from the httpOnly refresh cookie once per page load.
    void useAuthStore.getState().refreshSession();
  }, []);
  return (
    <>
      {children}
      <Toast />
    </>
  );
}
