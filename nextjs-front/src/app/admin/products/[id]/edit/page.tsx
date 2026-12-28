'use client';

import { useParams } from 'next/navigation';
import ProductForm from '@/components/ProductForm';

export default function AdminProductEditPage() {
  const params = useParams<{ id: string }>();
  return <ProductForm productId={Number(params?.id)} />;
}
