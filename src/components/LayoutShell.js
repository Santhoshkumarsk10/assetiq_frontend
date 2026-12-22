'use client';
import { usePathname } from 'next/navigation';
import AppLayout from '@/components/AppLayout';

const PUBLIC_ROUTES = ['/', '/login', '/forgot-password', '/reset-password'];

export default function LayoutShell({ children }) {
  const pathname = usePathname();
  const isPublic = PUBLIC_ROUTES.includes(pathname);

  if (isPublic) {
    return children;
  }

  return <AppLayout>{children}</AppLayout>;
}

