import Link from 'next/link';

export const metadata = { title: 'NEON 회사소개' };

export default function AboutPage() {
  return (
    <div className="about-page">
      <div className="ab-header">
        <Link className="ab-brand" href="/user/home">
          [ NEON ]
        </Link>
        <nav className="ab-nav">
          <Link href="/user/home">쇼핑몰</Link>
          <Link href="/about" style={{ fontWeight: 700, textDecoration: 'underline' }}>
            회사소개
          </Link>
          <Link className="ab-btn small" href="/user/home">
            쇼핑하러 가기
          </Link>
        </nav>
      </div>
      <div className="ab-main">
        <div className="ab-page-head">
          <p className="ab-eyebrow">ABOUT NEON · 가상 회사 소개</p>
          <h1>
            불을 켜고, 전기를 잇고,
            <br />
            집을 단단하게 만드는 가게.
          </h1>
          <p>
            NEON은 부산의 작은 전기·조명·철물 가게에서 시작한 생활 공구 쇼핑몰입니다. 필요한 규격을 정확히 안내하고, 오늘
            바로 쓸 수 있게 준비하는 것이 우리가 일하는 방식입니다.
          </p>
        </div>

        <div className="ab-hero">
          <div className="ab-hero-img">
            <img src="/images/led-bulb.png" alt="NEON 대표 이미지" />
          </div>
          <div className="ab-hero-body">
            <h2>동네 가게의 꼼꼼함을 온라인에 그대로</h2>
            <p>
              매장에서 직접 만져보고 고르던 상품을 온라인에서도 같은 기준으로 소개합니다. 조명은 밝기와 설치 장소를,
              전기·철물은 규격과 용도를 함께 확인하세요.
            </p>
          </div>
        </div>

        <div className="ab-stats">
          <div className="ab-stat">
            <b>2018</b>
            <span>부산 해운대에서 출발 (가상)</span>
          </div>
          <div className="ab-stat">
            <b>57종</b>
            <span>조명·전기·철물 취급 상품</span>
          </div>
          <div className="ab-stat">
            <b>2가지</b>
            <span>매장 · 온라인</span>
          </div>
          <div className="ab-stat">
            <b>24시간</b>
            <span>온라인 주문 접수</span>
          </div>
        </div>

        <section className="ab-box">
          <h2>NEON이 하는 일</h2>
          <div className="ab-cols">
            <div className="ab-card">
              <h3>조명</h3>
              <p>LED 전구, 실링라이트, 다운라이트, 방수등, 센서등까지 공간에 맞는 조명을 제안합니다.</p>
            </div>
            <div className="ab-card">
              <h3>전기</h3>
              <p>차단기, 콘센트, 스위치, 전선, 멀티탭을 규격에 맞게 안내합니다.</p>
            </div>
            <div className="ab-card">
              <h3>철물</h3>
              <p>나사, 볼트, 케이블타이, 경첩, 실란트 등 설치와 마감에 필요한 자재를 함께 챙깁니다.</p>
            </div>
          </div>
        </section>

        <section className="ab-box">
          <h2>우리가 지키는 약속</h2>
          <div className="ab-cols">
            <div className="ab-card">
              <h3>정확한 규격 표기</h3>
              <p>와트(W), 굵기(sq), 길이, 구경을 실제 상품 기준으로 표시합니다.</p>
            </div>
            <div className="ab-card">
              <h3>안전은 사람이 확인</h3>
              <p>전기·설치 상품은 사용 전 확인 사항과 전문가 상담을 안내합니다.</p>
            </div>
            <div className="ab-card">
              <h3>필요한 만큼만 재고</h3>
              <p>남는 재고와 부족한 재고를 구분해 꼭 필요한 상품이 빠르게 도착하도록 준비합니다.</p>
            </div>
          </div>
        </section>

        <section className="ab-box">
          <h2>
            NEON이 걸어온 길 <span className="ab-note" style={{ fontWeight: 'normal' }}>— 모두 가상의 이야기입니다</span>
          </h2>
          <ul className="ab-timeline">
            <li>
              <b>2018</b>
              <span>부산 해운대에서 12평 전기·조명 가게로 시작</span>
            </li>
            <li>
              <b>2021</b>
              <span>NEON 온라인 쇼핑몰 오픈, 부산 밖 고객과 만나기 시작</span>
            </li>
            <li>
              <b>2023</b>
              <span>상품 추천 서비스 시작, 용도별 상품을 안내</span>
            </li>
            <li>
              <b>2025</b>
              <span>상품 추천과 수요예측 기반 재고 관리 도입</span>
            </li>
            <li>
              <b>2026</b>
              <span>(주)네온으로 법인 전환, 전기·조명·철물 전문 쇼핑몰로 성장</span>
            </li>
          </ul>
        </section>

        <section className="ab-box">
          <h2>매장에서 만나는 상품</h2>
          <div className="ab-photo-grid">
            <figure>
              <img src="/images/ceiling-light.png" alt="실링라이트" />
              <figcaption>실링라이트 · 공간을 환하게 밝히는 기본 조명</figcaption>
            </figure>
            <figure>
              <img src="/images/waterproof-light.webp" alt="방수등" />
              <figcaption>방수등 IP65 · 습한 곳에서도 안전하게</figcaption>
            </figure>
            <figure>
              <img src="/images/circuit-breaker.png" alt="차단기" />
              <figcaption>차단기 · 용량에 맞게 상담 후 선택</figcaption>
            </figure>
            <figure>
              <img src="/images/electrical-wire.png" alt="전선" />
              <figcaption>전선 · 굵기와 길이를 확인하는 기본 자재</figcaption>
            </figure>
            <figure>
              <img src="/images/door-hinge.jpg" alt="경첩" />
              <figcaption>경첩 · 문과 가구를 단단하게 고정</figcaption>
            </figure>
            <figure>
              <img src="/images/screws.jpg" alt="나사" />
              <figcaption>나사·볼트 · 설치와 마감에 빠지지 않는 철물</figcaption>
            </figure>
          </div>
        </section>

        <section className="ab-box">
          <h2>오시는 길 · 회사 정보</h2>
          <p>
            부산광역시 해운대구 센텀중앙로 00, 2층 (가상 주소)
            <br />
            영업시간: 평일 09:00~18:00 (점심 12:00~13:00) · 토요일 09:00~13:00 · 일요일 휴무
            <br />
            고객센터: 051-000-0000 · help@neon-demo.example
          </p>
          <p className="ab-note">위 주소·연락처·연혁은 모두 데모를 위한 가상의 정보입니다.</p>
        </section>

        <div className="ab-footer">
          <div className="ab-foot-grid">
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
          <div className="ab-foot-links">
            <Link href="/user/home">쇼핑몰 홈</Link>
            <Link href="/about">회사소개</Link>
            <span>이용약관 · 고객정보처리방침은 쇼핑몰 하단에서 확인</span>
          </div>
          <p className="ab-note">본 페이지는 데모용 프로토타입이며 위 회사 정보는 가상의 예시입니다.</p>
        </div>
      </div>
    </div>
  );
}
