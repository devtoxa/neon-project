'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { PolicyKey } from '@/lib/policies';
import PolicyModal from './PolicyModal';

export default function SiteFooter() {
  const router = useRouter();
  const [policy, setPolicy] = useState<PolicyKey | null>(null);
  return (
    <>
      <footer id="siteFooter" className="site-footer">
        <div className="foot-grid">
          <div>
            <b>NEON</b>
            <p>전기·조명·철물을 매장과 온라인으로 만나는 생활 공구 쇼핑몰.</p>
            <p>매장·온라인 동시 운영 · 평일·토요일 상담</p>
          </div>
          <div>
            <b>고객센터</b>
            <p>051-000-0000</p>
            <p>
              평일 09:00~18:00 (점심 12:00~13:00)
              <br />
              토요일 09:00~13:00
              <br />
              help@neon-demo.example
            </p>
          </div>
          <div>
            <b>회사 정보</b>
            <p>
              상호 (주)네온 NEON · 대표 김네온
              <br />
              사업자등록번호 123-45-67890
              <br />
              통신판매업신고 제2026-부산-0123호
              <br />
              부산광역시 해운대구 센텀중앙로 00, 2층
            </p>
          </div>
        </div>
        <div className="foot-links">
          <Link href="/about">회사소개</Link>
          <button type="button" onClick={() => setPolicy('terms')}>
            이용약관
          </button>
          <button type="button" onClick={() => setPolicy('privacy')}>
            고객정보처리방침
          </button>
          <button type="button" onClick={() => router.push('/user/inquiries')}>
            고객문의
          </button>
        </div>
        <p className="foot-note">
          본 사이트는 데모용 프로토타입이며 위 회사 정보는 가상의 예시입니다. 실제 결제·배송·개인정보 수집은 이루어지지 않습니다.
        </p>
      </footer>
      <PolicyModal policyKey={policy} onClose={() => setPolicy(null)} />
    </>
  );
}
