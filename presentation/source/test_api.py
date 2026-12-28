# -*- coding: utf-8 -*-
"""NEON API 통합 테스트 (실제 Spring + FastAPI + MySQL + Ollama 대상).

실행: python-ai 가상환경의 python으로 실행. 결과를 docs_test_video/data/api_test_result.json 에 저장한다.
"""
import json
import pathlib
import re
import sys
import time
from datetime import datetime

import httpx

sys.stdout.reconfigure(encoding="utf-8")

BASE = "http://localhost:8080/api/v1"
OUT = pathlib.Path(__file__).resolve().parent / "docs_test_video" / "data" / "api_test_result.json"
OUT.parent.mkdir(parents=True, exist_ok=True)
UPLOADS = pathlib.Path(__file__).resolve().parents[2] / "spring-server" / "uploads"
IMAGE_PNG = pathlib.Path(r"C:\workspace\neon\images\led-bulb.png")

groups = []
records = []


def group(title):
    groups.append({"title": title, "items": []})


def check(name, ok, detail=""):
    ms = round((time.perf_counter() - _t0) * 1000)
    no = len(records) + 1
    item = {"no": no, "name": name, "ok": bool(ok), "detail": detail, "ms": ms}
    records.append(item)
    if groups:
        groups[-1]["items"].append(item)
    print(f"[{no:02d}] {'PASS' if ok else 'FAIL'}  {name}  ({ms}ms)  {detail}")
    if not ok:
        raise AssertionError(f"{name} :: {detail}")


def reset_timer():
    global _t0
    _t0 = time.perf_counter()


_t0 = time.perf_counter()


def client(base=BASE, timeout=120):
    return httpx.Client(base_url=base, timeout=timeout, follow_redirects=False)


def main():
    started = time.time()
    anon = client()
    admin = client()
    user = client()

    # ------------------------------------------------------------ 1. 인증·보안
    group("인증·보안")
    reset_timer()
    r = admin.post("/auth/login", json={"username": "admin", "password": "admin"})
    ok = r.status_code == 200 and r.json()["user"]["role"] == "OWNER" and "refreshToken" in str(r.headers.get("set-cookie", ""))
    AH = {"Authorization": "Bearer " + r.json()["accessToken"]}
    check("관리자 로그인 · JWT Access + Refresh 쿠키 발급", ok, f"role={r.json().get('user', {}).get('role')}")

    reset_timer()
    r = user.post("/auth/login", json={"username": "user01", "password": "user01"})
    UH = {"Authorization": "Bearer " + r.json()["accessToken"]}
    bad = client().post("/auth/login", json={"username": "user01", "password": "wrong-password"})
    check("사용자 로그인 성공 · 잘못된 비밀번호 401 차단", r.status_code == 200 and bad.status_code == 401, f"login={r.status_code} bad={bad.status_code}")

    reset_timer()
    rf = client()
    rf.post("/auth/login", json={"username": "user03", "password": "user03"})
    old_refresh = rf.cookies.get("refreshToken")
    rr = rf.post("/auth/refresh")
    new_refresh = rf.cookies.get("refreshToken")
    reuse = client().post("/auth/refresh", cookies={"refreshToken": old_refresh})
    check("Refresh 토큰 회전 · 이전 토큰 재사용 차단", rr.status_code == 200 and new_refresh != old_refresh and reuse.status_code == 401, f"rotate={rr.status_code} reuse={reuse.status_code}")

    reset_timer()
    r1 = user.get("/admin/products", headers=UH)
    r2 = anon.get("/shop/orders/me")
    check("권한 차단: 사용자→관리자 API 403 · 비로그인 보호 API 401", r1.status_code == 403 and r2.status_code == 401, f"userToAdmin={r1.status_code} guest={r2.status_code}")

    reset_timer()
    nu = client()
    bad = nu.post("/auth/signup", json={"username": "A", "nickname": "x", "password": "short", "passwordConfirm": "x", "phone": "1", "address": "a", "agreeTerms": True, "agreeCollect": True, "agreePrivacy": True})
    good = nu.post("/auth/signup", json={"username": "qauser01", "nickname": "큐에이", "password": "QaTest123!", "passwordConfirm": "QaTest123!", "phone": "010-2222-3333", "address": "부산광역시 해운대구 센텀중앙로 5", "agreeTerms": True, "agreeCollect": True, "agreePrivacy": True, "marketing": True})
    check("회원가입 검증(형식 오류 400) · 정상 가입 200", bad.status_code == 400 and good.status_code == 200 and good.json()["user"]["username"] == "qauser01", f"invalid={bad.status_code} signup={good.status_code}")

    # -------------------------------------------------------- 2. 상품·노출 규칙
    group("상품·노출 규칙")
    reset_timer()
    home = anon.get("/shop/home").json()
    rank_keys = sorted(home[0]["ranks"][0].keys())
    check("홈 카테고리 카드 4개 · 랭킹에 순위변동(delta) 없음", len(home) == 4 and rank_keys == ["product", "rank"], f"cards={len(home)} rankKeys={rank_keys}")

    reset_timer()
    prod = anon.get("/shop/products", params={"q": "LED 전구 9W", "size": 5}).json()["content"][0]
    pid = prod["id"]
    detail = anon.get(f"/shop/products/{pid}").json()
    dk = detail["product"].keys()
    ok = ("safetyStock" not in dk) and ("location" not in dk) and "reviewCount" in detail and "opinionCount" in detail
    check("사용자 상품 상세: 안전재고·위치 비노출, 댓글 개수 제공", ok, f"keys={sorted(dk)}")

    reset_timer()
    revs = anon.get(f"/shop/products/{pid}/reviews", params={"page": 1, "size": 5}).json()
    ops = anon.get(f"/shop/products/{pid}/opinions", params={"page": 1, "size": 5}).json()
    ok = sorted(revs.keys()) == ["content", "page", "size", "total", "totalPages"] and revs["size"] == 5 and ops["size"] == 5 and len(revs["content"]) <= 5
    check("리뷰 댓글·의견 댓글 페이지 구조(5개씩) 응답", ok, f"reviews total={revs['total']} pages={revs['totalPages']} · opinions total={ops['total']}")

    # ------------------------------------------------------- 3. 재고·주문·환불
    def admin_stock(product_id):
        p = admin.get(f"/admin/products/{product_id}", headers=AH).json()["product"]
        return p["stock"], p["salesCount"]

    group("재고·주문·환불")
    reset_timer()
    stock0, sales0 = admin_stock(pid)
    order_res = user.post("/shop/orders", headers=UH, json={"items": [{"productId": pid, "qty": 2}]})
    order = order_res.json()
    stock1, sales1 = admin_stock(pid)
    ok = order_res.status_code == 200 and order["state"] == "접수" and stock1 == stock0 - 2 and sales1 == sales0 + 2
    order_no = order["orderNo"]
    check("주문 생성 → 재고 2 차감 · 판매량 2 증가 · 상태 접수", ok, f"{order_no} stock {stock0}→{stock1} sales {sales0}→{sales1}")

    reset_timer()
    over = user.post("/shop/orders", headers=UH, json={"items": [{"productId": pid, "qty": 9999}]})
    check("재고 초과 주문 차단(400) · 재고 음수 방지", over.status_code == 400 and "재고가 부족" in over.json().get("message", ""), over.json().get("message", ""))

    reset_timer()
    st = order
    for target in ["준비 중", "배송 중", "배송 완료"]:
        st = admin.patch(f"/admin/orders/{order_no}/status", headers=AH, json={"state": target}).json()
    ok = st["state"] == "배송 완료" and st.get("doneAt") is not None and st.get("doneDate") is not None
    check("주문 상태 흐름(접수→준비 중→배송 중→배송 완료) · doneAt 기록", ok, f"state={st['state']} doneAt={st.get('doneAt')}")

    reset_timer()
    rv = user.post(f"/shop/orders/{order_no}/reviews", headers=UH, json={"productId": pid, "rating": 5, "body": "통합 테스트 리뷰입니다"})
    mine = user.get("/shop/reviews/me", headers=UH).json()
    check("배송 완료 주문 리뷰 작성 · 내 리뷰 목록 반영", rv.status_code == 200 and any(x["id"] == rv.json()["id"] for x in mine["content"]), f"reviewId={rv.json().get('id')}")

    reset_timer()
    req = user.post(f"/shop/orders/{order_no}/refund", headers=UH)
    fin = admin.patch(f"/admin/orders/{order_no}/status", headers=AH, json={"state": "환불완료"})
    stock2, sales2 = admin_stock(pid)
    ok = req.status_code == 200 and req.json()["state"] == "환불요청" and fin.status_code == 200 and fin.json()["state"] == "환불완료" and stock2 == stock0 and sales2 == sales0
    check("환불요청 → 환불완료 · 재고 복원 · 판매량 원복", ok, f"stock {stock1}→{stock2} sales {sales1}→{sales2}")

    reset_timer()
    adj = admin.post(f"/admin/inventory/{pid}/adjust", headers=AH, json={"stock": stock2 + 1, "note": "통합 테스트 조정"})
    mv = admin.get("/admin/stock-movements", headers=AH, params={"q": "통합 테스트 조정", "size": 5}).json()
    ok = adj.status_code == 200 and adj.json()["stock"] == stock2 + 1 and mv["total"] >= 1 and mv["content"][0]["type"] == "수동조정"
    check("관리자 재고 수정 → 수동조정(ADJUST) 변동 이력 기록", ok, f"stock {stock2}→{adj.json().get('stock')} movement={mv['content'][0]['type'] if mv['content'] else '-'}")

    # ------------------------------------------------------- 4. 발주·수요예측
    group("발주·수요예측")
    reset_timer()
    ov = admin.get("/admin/forecast/overview", headers=AH).json()
    check("수요예측 overview: source=ai · 상품 57종 결과", ov["source"] == "ai" and len(ov["products"]) == 57, f"source={ov['source']} products={len(ov['products'])} model0={ov['products'][0]['model']}")

    reset_timer()
    cands = admin.get("/admin/forecast/candidates", headers=AH, params={"page": 1, "size": 5}).json()
    first = cands["content"][0]
    check("발주 후보(재고부족/수요예측부족) · 추천 발주량 계산", cands["total"] > 0 and first["recommendedQty"] > 0 and first["badge"] in ("재고부족", "수요예측부족"), f"total={cands['total']} first={first['name']} qty={first['recommendedQty']} badge={first['badge']}")

    reset_timer()
    admin.patch("/admin/settings", headers=AH, json={"autoOrderEnabled": True})
    blocked = admin.post("/admin/purchases/auto-order", headers=AH, json={"mode": "ALL"})
    admin.patch("/admin/settings", headers=AH, json={"autoOrderEnabled": False})
    check("자동발주 ON → 수동 발주(전체/선택) 400 차단", blocked.status_code == 400 and "자동발주" in blocked.json().get("message", ""), blocked.json().get("message", ""))

    reset_timer()
    cands = admin.get("/admin/forecast/candidates", headers=AH, params={"page": 1, "size": 5}).json()
    target = cands["content"][0]
    before_stock, _ = admin_stock(target["productId"])
    po = admin.post("/admin/purchases/auto-order", headers=AH, json={"mode": "SELECTED", "productIds": [target["productId"]]})
    after_stock, _ = admin_stock(target["productId"])
    expected_qty = max(2, target["recommendedQty"])
    ok = po.status_code == 200 and po.json()["items"][0]["qty"] == expected_qty and after_stock == before_stock + expected_qty
    check("자동발주 OFF → 선택발주 즉시 입고 · 재고 반영", ok, f"{po.json().get('purchaseNo')} {target['name']} x{expected_qty} stock {before_stock}→{after_stock}")

    # ------------------------------------------------- 5. 문의·의견·프로필 사진
    group("문의·의견·프로필")
    reset_timer()
    q = user.post("/shop/inquiries", headers=UH, json={"title": "통합 테스트 문의", "body": "답변 부탁드려요"}).json()
    rep = admin.post(f"/admin/inquiries/{q['id']}/replies", headers=AH, json={"body": "확인했습니다."})
    forbid = admin.post(f"/shop/inquiries/{q['id']}/resolve", headers=AH)
    done = user.post(f"/shop/inquiries/{q['id']}/resolve", headers=UH)
    ok = rep.status_code == 200 and forbid.status_code == 403 and done.status_code == 200 and done.json()["status"] == "해결됨"
    check("문의 작성 → 관리자 답글 → 해결됨은 고객만(관리자 403)", ok, f"inquiryId={q['id']} adminResolve={forbid.status_code} ownerResolve={done.status_code}")

    reset_timer()
    op = user.post(f"/shop/products/{pid}/opinions", headers=UH, json={"body": "이건 바보 상품인데 좋아요"})
    masked = op.json().get("body", "")
    dele = user.delete(f"/shop/opinions/{op.json()['id']}", headers=UH)
    check("의견 댓글 금칙어 마스킹 · 삭제", op.status_code == 200 and "**" in masked and "바보" not in masked and dele.status_code == 204, masked)

    reset_timer()
    with open(IMAGE_PNG, "rb") as f:
        up = user.post("/users/me/photo", headers=UH, files={"file": ("led-bulb.png", f, "image/png")})
    photo_id = up.json().get("profileImageId")
    photo_url = up.json().get("profileImageUrl")
    img = httpx.get("http://localhost:8080" + photo_url, timeout=20)
    stored = (UPLOADS / "profiles" / f"{photo_id}.png").exists() if photo_id else False
    rm = user.request("DELETE", "/users/me/photo", headers=UH)
    gone = httpx.get("http://localhost:8080" + photo_url, timeout=20).status_code
    ok = up.status_code == 200 and re.fullmatch(r"[a-f0-9]{32}", photo_id or "") is not None and img.status_code == 200 and stored and rm.json().get("profileImageId") is None and gone == 404
    check("프로필 사진: 전용 폴더 저장(파일 ID) · 서빙 · 삭제", ok, f"id={photo_id} serve={img.status_code} deleted={gone}")

    # ------------------------------------------------------------- 6. AI·파일
    group("AI·파일")
    reset_timer()
    cr = user.post("/chat", headers=UH, json={"message": "LED 전구 9W 재고와 가격 알려줘"})
    ans = cr.json().get("answer", "")
    hanja = re.search(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]", ans) is not None
    ok = cr.status_code == 200 and cr.json().get("grounded") is True and (not hanja) and ("재고" in ans) and ("원" in ans)
    check("챗봇 RAG: 상품 데이터 근거 답변 · 출처 · 한자 없음", ok, f"model={cr.json().get('model')} answer={ans[:46].replace(chr(10), ' ')}…")

    reset_timer()
    recos = anon.get(f"/shop/products/{pid}/recommendations", params={"limit": 5}).json()
    ok = len(recos) >= 1 and recos[0]["product"]["id"] != pid and ("유사도" in recos[0]["reason"] or "카테고리" in recos[0]["reason"])
    check("상품 추천: Chroma 벡터 유사도 + 추천 사유", ok, f"n={len(recos)} top={recos[0]['product']['name']} · {recos[0]['reason']}")

    reset_timer()
    with open(IMAGE_PNG, "rb") as f:
        au = admin.post("/admin/files", headers=AH, files={"file": ("led-bulb.png", f, "image/png")})
    aurl = au.json().get("url", "")
    simg = httpx.get("http://localhost:8080" + aurl, timeout=20)
    if aurl:
        try:
            (UPLOADS / aurl.rsplit("/", 1)[-1]).unlink(missing_ok=True)
        except Exception:
            pass
    check("관리자 상품 이미지 업로드 · 정적 서빙", au.status_code == 200 and simg.status_code == 200 and simg.headers.get("content-type", "").startswith("image/"), f"{aurl} → {simg.status_code}")

    # ---------------------------------------------------------------- summary
    passed = sum(1 for x in records if x["ok"])
    duration = round(time.time() - started, 1)
    result = {
        "ranAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "total": len(records),
        "passed": passed,
        "failed": len(records) - passed,
        "durationSec": duration,
        "groups": groups,
    }
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nRESULT {passed}/{len(records)} passed in {duration}s → {OUT}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        result = {
            "ranAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
            "total": len(records) + 1,
            "passed": sum(1 for x in records if x["ok"]),
            "failed": 1,
            "error": str(e),
            "groups": groups,
            "records": records,
        }
        OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
        print("TEST ERROR:", e)
        sys.exit(1)
