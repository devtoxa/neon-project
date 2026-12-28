'use client';

import { useParams } from 'next/navigation';
import InquiryView from '@/components/InquiryView';

export default function AdminInquiryDetailPage() {
  const params = useParams<{ id: string }>();
  return <InquiryView id={String(params?.id ?? '')} admin />;
}
