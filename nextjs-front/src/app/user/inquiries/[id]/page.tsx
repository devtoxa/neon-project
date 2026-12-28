'use client';

import { useParams } from 'next/navigation';
import InquiryView from '@/components/InquiryView';
import RequireUser from '@/components/RequireUser';

function Inner() {
  const params = useParams<{ id: string }>();
  return <InquiryView id={String(params?.id ?? '')} admin={false} />;
}

export default function UserInquiryDetailPage() {
  return (
    <RequireUser>
      <Inner />
    </RequireUser>
  );
}
