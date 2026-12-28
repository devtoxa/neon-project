'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { api, errMsg, get, post, put } from '@/lib/api';
import { assetUrl } from '@/lib/config';
import { toast } from '@/lib/store';
import type { AdminProduct, AdminProductDetail, SettingsDto } from '@/lib/types';
import PageHead from './PageHead';

interface UploadResponse {
  url: string;
}

export default function ProductForm({ productId }: { productId?: number }) {
  const [initial, setInitial] = useState<AdminProduct | null | 'loading'>(productId ? 'loading' : null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!productId) {
      setInitial(null);
      return;
    }
    setInitial('loading');
    get<AdminProductDetail>(`/admin/products/${productId}`)
      .then((d) => setInitial(d.product))
      .catch((e) => {
        setError(errMsg(e));
        setInitial(null);
      });
  }, [productId]);

  if (initial === 'loading') return <div className="boot-loading">상품을 불러오는 중...</div>;
  if (error) {
    return (
      <>
        <PageHead title="상품 수정" />
        <div className="box">{error}</div>
      </>
    );
  }
  return <ProductFields key={productId ?? 'new'} initial={initial} productId={productId} />;
}

function ProductFields({ initial, productId }: { initial: AdminProduct | null; productId?: number }) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState(initial?.category ?? '조명');
  const [brand, setBrand] = useState(initial?.brand ?? 'NEON');
  const [stock, setStock] = useState(initial ? String(initial.stock) : '10');
  const [safety, setSafety] = useState(initial ? String(initial.safetyStock) : '10');
  const [price, setPrice] = useState(initial ? String(initial.price) : '5000');
  const [location, setLocation] = useState(initial?.location ?? '');
  const [pub, setPub] = useState(initial ? initial.publicYn : true);
  const [status, setStatus] = useState(initial?.status ?? '판매중');
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const descRef = useRef<HTMLDivElement>(null);

  // New product: start 안전재고 from the 설정 default safety stock.
  useEffect(() => {
    if (initial) return;
    get<SettingsDto>('/admin/settings')
      .then((s) => setSafety(String(s.defaultSafetyStock)))
      .catch(() => undefined);
  }, [initial]);

  const exec = (cmd: string) => {
    descRef.current?.focus();
    try {
      document.execCommand(cmd);
    } catch {
      // ignore browsers that dropped execCommand
    }
  };

  const onFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    const added: string[] = [];
    for (const file of files) {
      const fd = new FormData();
      fd.append('file', file);
      try {
        const res = await api<UploadResponse>('/admin/files', { method: 'POST', formData: fd });
        if (res?.url) added.push(res.url);
      } catch (err) {
        toast(errMsg(err));
      }
    }
    if (added.length) setImages((prev) => [...prev, ...added]);
    setUploading(false);
    e.target.value = '';
  };

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast('상품명을 입력하세요');
      return;
    }
    const priceNum = Number(price);
    const stockNum = Math.round(Number(stock));
    if (!Number.isFinite(priceNum) || priceNum < 0 || !Number.isFinite(stockNum) || stockNum < 0) {
      toast('가격·재고를 확인하세요');
      return;
    }
    const safetyNum = Math.max(0, Math.round(Number(safety) || 0));
    const payload = {
      name: trimmed,
      category,
      brand: brand.trim() || 'NEON',
      price: priceNum,
      safetyStock: safetyNum,
      stock: stockNum,
      location: location.trim(),
      publicYn: pub,
      status,
      description: descRef.current?.innerHTML ?? '',
      images,
    };
    setSaving(true);
    try {
      if (productId) {
        await put<AdminProduct>(`/admin/products/${productId}`, payload);
        toast('상품을 수정했어요');
        router.push(`/admin/products/${productId}`);
      } else {
        const created = await post<AdminProduct>('/admin/products', payload);
        toast('상품을 추가했어요');
        router.push(`/admin/products/${created.id}`);
      }
    } catch (e) {
      toast(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHead
        title={productId ? '상품 수정' : '상품 추가'}
        desc="이미지 여러 개 · CKEditor 자리 (프로토타입)"
      />
      <div className="box">
        <div className="formgrid">
          <span>상품명</span>
          <input id="fn" value={name} onChange={(e) => setName(e.target.value)} />
          <span>분류</span>
          <select id="fc" value={category} onChange={(e) => setCategory(e.target.value)}>
            {['조명', '전기', '철물'].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <span>브랜드</span>
          <input id="fb" value={brand} onChange={(e) => setBrand(e.target.value)} />
          <span>재고 수량</span>
          <input id="fs" type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} />
          <span>안전재고</span>
          <input id="fsafe" type="number" min={0} value={safety} onChange={(e) => setSafety(e.target.value)} />
          <span>가격</span>
          <input id="fp" type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} />
          <span>위치</span>
          <input id="fl" value={location} onChange={(e) => setLocation(e.target.value)} />
          <span>공개</span>
          <select id="fpub" value={pub ? '1' : '0'} onChange={(e) => setPub(e.target.value === '1')}>
            <option value="1">공개</option>
            <option value="0">비공개</option>
          </select>
          <span>상태</span>
          <select id="fstatus" value={status} onChange={(e) => setStatus(e.target.value)}>
            {['판매중', '중지', '취소'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <span>이미지</span>
          <span>
            <input type="file" multiple accept="image/*" onChange={(e) => void onFiles(e)} disabled={uploading} />
            {uploading ? <span className="muted"> 업로드 중...</span> : null}
            <span id="imgPrev" className="img-preview">
              {images.map((src) => (
                <span className="thumb-edit" key={src}>
                  <img src={assetUrl(src)} alt="" />
                  <button
                    type="button"
                    title="이미지 제거"
                    onClick={() => setImages((prev) => prev.filter((x) => x !== src))}
                  >
                    ×
                  </button>
                </span>
              ))}
            </span>
          </span>
          <span>상세 설명</span>
          <span>
            <span className="editorbar">
              <button type="button" className="ghost act small" onMouseDown={(e) => e.preventDefault()} onClick={() => exec('bold')}>
                굵게
              </button>
              <button type="button" className="ghost act small" onMouseDown={(e) => e.preventDefault()} onClick={() => exec('italic')}>
                기울임
              </button>
              <button
                type="button"
                className="ghost act small"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => exec('insertUnorderedList')}
              >
                목록
              </button>
              <span style={{ color: '#666' }}>CKEditor 예정 자리</span>
            </span>
            <div
              id="fdesc"
              ref={descRef}
              className="editor"
              contentEditable
              suppressContentEditableWarning
              dangerouslySetInnerHTML={{
                __html: initial?.description || '<p>블로그 에디터처럼 편집하세요.</p>',
              }}
            />
          </span>
        </div>
        <p>
          <button className="act" onClick={() => void save()} disabled={saving || uploading}>
            저장
          </button>{' '}
          <button className="ghost act" onClick={() => router.back()}>
            취소
          </button>
        </p>
      </div>
    </>
  );
}
