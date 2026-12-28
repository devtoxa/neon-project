import type { ReactNode } from 'react';
import UserShell from '@/components/UserShell';

export default function UserLayout({ children }: { children: ReactNode }) {
  return <UserShell>{children}</UserShell>;
}
