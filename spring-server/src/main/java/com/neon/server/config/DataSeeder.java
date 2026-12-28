package com.neon.server.config;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.neon.server.auth.RefreshTokenRepository;
import com.neon.server.common.DataVersion;
import com.neon.server.inquiry.Inquiry;
import com.neon.server.inquiry.InquiryReply;
import com.neon.server.inquiry.InquiryRepository;
import com.neon.server.order.Order;
import com.neon.server.order.OrderItem;
import com.neon.server.order.OrderRepository;
import com.neon.server.product.Product;
import com.neon.server.product.ProductRepository;
import com.neon.server.product.StockMovementRepository;
import com.neon.server.purchase.Purchase;
import com.neon.server.purchase.PurchaseItem;
import com.neon.server.purchase.PurchaseRepository;
import com.neon.server.review.Opinion;
import com.neon.server.review.OpinionRepository;
import com.neon.server.review.Review;
import com.neon.server.review.ReviewRepository;
import com.neon.server.settings.AppSettingRepository;
import com.neon.server.settings.SettingsService;
import com.neon.server.user.User;
import com.neon.server.user.UserRepository;

/**
 * Seeds the demo data set that the prototype had in localStorage (users, 57 products, orders, purchases,
 * inquiries, reviews, opinions, 84+ days of deterministic demo sales, settings) into MySQL.
 * Runs only when the users table is empty.
 */
@Component
public class DataSeeder implements CommandLineRunner {

	private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

	private static final String[][] CATALOG = {
			{ "LED 전구 9W", "조명", "필립스", "led-bulb.png", "4500" },
			{ "실링라이트 50W", "조명", "NEON", "ceiling-light.png", "39000" },
			{ "다운라이트 6인치", "조명", "오스람", "downlight.webp", "12000" },
			{ "방수등 IP65", "조명", "NEON", "waterproof-light.webp", "23000" },
			{ "센서등 현관", "조명", "NEON", "sensor-light.jpg", "18000" },
			{ "차단기 30A", "전기", "LS", "circuit-breaker.png", "15000" },
			{ "콘센트 4구", "전기", "NEON", "electrical-outlet.webp", "8000" },
			{ "스위치 2구", "전기", "NEON", "light-switch.webp", "7000" },
			{ "전선 2.5sq 100m", "전기", "대한전선", "electrical-wire.png", "68000" },
			{ "멀티탭 6구", "전기", "NEON", "power-strip.webp", "16000" },
			{ "나사 세트 M4", "철물", "NEON", "screws.jpg", "3500" },
			{ "볼트 세트", "철물", "NEON", "bolts.webp", "6000" },
			{ "케이블타이 100개", "철물", "NEON", "cable-ties.png", "4000" },
			{ "힌지 경첩", "철물", "NEON", "door-hinge.jpg", "5000" },
			{ "실리콘 실란트", "철물", "NEON", "silicone-sealant.webp", "4500" } };

	private static final String[][] VARIANTS = {
			{ "LED 전구 12W", "LED 전구 15W", "LED 전구 20W", "LED 전구 7W" },
			{ "실링라이트 30W", "실링라이트 60W", "실링라이트 80W", "실링라이트 100W" },
			{ "다운라이트 4인치", "다운라이트 6인치", "다운라이트 8인치", "다운라이트 슬림 6인치" },
			{ "방수등 IP65 20W", "방수등 IP66 30W", "방수등 IP67 50W", "방수등 IP54 10W" },
			{ "센서등 현관", "센서등 복도", "센서등 계단", "센서등 창고" },
			{ "차단기 15A", "차단기 25A", "차단기 30A", "차단기 40A" },
			{ "콘센트 2구", "콘센트 4구", "콘센트 6구", "콘센트 8구" },
			{ "스위치 1구", "스위치 2구", "스위치 3구", "스위치 4구" },
			{ "전선 1.5sq 100m", "전선 2.5sq 50m", "전선 4sq 100m", "전선 6sq 50m" },
			{ "멀티탭 3구", "멀티탭 4구", "멀티탭 6구", "멀티탭 8구" },
			{ "나사 세트 M4", "나사 세트 M5", "나사 세트 M6", "나사 세트 M8" },
			{ "볼트 세트 M6", "볼트 세트 M8", "볼트 세트 M10", "볼트 세트 M12" },
			{ "케이블타이 50개", "케이블타이 100개", "케이블타이 200개", "케이블타이 300개" },
			{ "힌지 경첩 2인치", "힌지 경첩 3인치", "힌지 경첩 4인치", "힌지 자석 경첩" },
			{ "실리콘 실란트 투명", "실리콘 실란트 흰색", "실리콘 실란트 회색", "실리콘 방수 실란트" } };

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final ProductRepository productRepository;
	private final OrderRepository orderRepository;
	private final PurchaseRepository purchaseRepository;
	private final InquiryRepository inquiryRepository;
	private final ReviewRepository reviewRepository;
	private final OpinionRepository opinionRepository;
	private final RefreshTokenRepository refreshTokenRepository;
	private final StockMovementRepository stockMovementRepository;
	private final AppSettingRepository appSettingRepository;
	private final SettingsService settingsService;
	private final DataVersion dataVersion;

	public DataSeeder(UserRepository userRepository, PasswordEncoder passwordEncoder, ProductRepository productRepository,
			OrderRepository orderRepository, PurchaseRepository purchaseRepository, InquiryRepository inquiryRepository,
			ReviewRepository reviewRepository, OpinionRepository opinionRepository,
			RefreshTokenRepository refreshTokenRepository, StockMovementRepository stockMovementRepository,
			AppSettingRepository appSettingRepository, SettingsService settingsService, DataVersion dataVersion) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.productRepository = productRepository;
		this.orderRepository = orderRepository;
		this.purchaseRepository = purchaseRepository;
		this.inquiryRepository = inquiryRepository;
		this.reviewRepository = reviewRepository;
		this.opinionRepository = opinionRepository;
		this.refreshTokenRepository = refreshTokenRepository;
		this.stockMovementRepository = stockMovementRepository;
		this.appSettingRepository = appSettingRepository;
		this.settingsService = settingsService;
		this.dataVersion = dataVersion;
	}

	@Override
	@Transactional
	public void run(String... args) {
		settingsService.ensureDefaults();
		if (userRepository.count() == 0) {
			log.info("Empty database detected — seeding NEON demo data...");
			seedAll();
			dataVersion.bump();
			log.info("Seed completed: users={}, products={}, orders={}", userRepository.count(),
					productRepository.count(), orderRepository.count());
		}
	}

	@Transactional
	public void resetAndSeed() {
		refreshTokenRepository.deleteAll();
		orderRepository.deleteAll();
		purchaseRepository.deleteAll();
		inquiryRepository.deleteAll();
		reviewRepository.deleteAll();
		opinionRepository.deleteAll();
		stockMovementRepository.deleteAll();
		productRepository.deleteAll();
		userRepository.deleteAll();
		appSettingRepository.deleteAll();
		settingsService.ensureDefaults();
		seedAll();
		dataVersion.bump();
	}

	private void seedAll() {
		LocalDateTime now = LocalDateTime.now();

		// ------------------------------------------------------------- users
		User admin = newUser("admin", "admin", "admin", User.Role.OWNER, null, null, null, now.minusDays(60));
		userRepository.save(admin);
		User user01 = newUser("user01", "user01", "김고객", User.Role.USER, "user@example.com", "010-0000-0000",
				"부산광역시", now.minusDays(27));
		User user02 = newUser("user02", "user02", "이고객", User.Role.USER, "lee@example.com", "010-1111-2222",
				"부산광역시 해운대구", now.minusDays(23));
		User user03 = newUser("user03", "user03", "박고객", User.Role.USER, "park@example.com", "010-3333-4444",
				"부산광역시 수영구", now.minusDays(18));
		userRepository.saveAll(List.of(user01, user02, user03));

		// ---------------------------------------------------------- products
		List<Product> products = seedProducts();

		// ------------------------------------------------- seeded real orders
		LocalDate today = LocalDate.now();
		Order o1 = makeOrder(orderNo(today.minusDays(1), 1), Order.Source.REAL, Order.State.RECEIVED, user01,
				today.minusDays(1).atTime(10, 0), null);
		o1.addItem(new OrderItem(products.get(0).getId(), products.get(0).getName(), 10, 4500));
		o1.setTotalAmount(45000);
		orderRepository.save(o1);

		Order o2 = makeOrder(orderNo(today.minusDays(1), 2), Order.Source.REAL, Order.State.PREPARING, user01,
				today.minusDays(1).atTime(11, 0), null);
		o2.addItem(new OrderItem(products.get(2).getId(), products.get(2).getName(), 2, 12000));
		o2.addItem(new OrderItem(products.get(5).getId(), products.get(5).getName(), 3, 3500));
		o2.setTotalAmount(34500);
		orderRepository.save(o2);

		Order o3 = makeOrder(orderNo(today.minusDays(2), 1), Order.Source.REAL, Order.State.DONE, user01,
				today.minusDays(2).atTime(12, 0), today.minusDays(2).atTime(15, 0));
		o3.addItem(new OrderItem(products.get(4).getId(), products.get(4).getName(), 1, 23000));
		o3.setTotalAmount(23000);
		orderRepository.save(o3);

		// ------------------------------------------------------- seeded purchases
		Purchase p1 = new Purchase();
		p1.setPurchaseNo(purchaseNo(today.minusDays(3), 1));
		p1.setState("발주신청완료");
		p1.setCreatedBy("admin");
		p1.setCreatedAt(today.minusDays(3).atTime(9, 30));
		p1.setNote("수동 발주");
		p1.addItem(new PurchaseItem(products.get(1).getId(), products.get(1).getName(), 40, 8900, false));
		p1.addItem(new PurchaseItem(products.get(3).getId(), products.get(3).getName(), 10, 68000, false));
		p1.setTotalAmount(40 * 8900 + 10 * 68000);
		purchaseRepository.save(p1);

		Purchase p2 = new Purchase();
		p2.setPurchaseNo(purchaseNo(today.minusDays(4), 1));
		p2.setState("발주신청완료");
		p2.setCreatedBy("admin");
		p2.setCreatedAt(today.minusDays(4).atTime(14, 10));
		p2.setNote("신규 상품");
		p2.addItem(new PurchaseItem(null, "스마트 스위치 3구", 20, 18000, true));
		p2.setTotalAmount(20 * 18000);
		purchaseRepository.save(p2);

		Purchase p3 = new Purchase();
		p3.setPurchaseNo(purchaseNo(today.minusDays(5), 1));
		p3.setState("입고완료");
		p3.setCreatedBy("admin");
		p3.setCreatedAt(today.minusDays(5).atTime(10, 0));
		p3.setNote("자동 발주");
		p3.addItem(new PurchaseItem(products.get(0).getId(), products.get(0).getName(), 50, 4500, false));
		p3.setTotalAmount(50 * 4500);
		purchaseRepository.save(p3);

		// ------------------------------------------------------------ inquiries
		seedInquiries(today, user01, user02, user03);

		// ------------------------------------------------------- reviews / opinions
		Review r1 = new Review();
		r1.setProductId(products.get(0).getId());
		r1.setProductName(products.get(0).getName());
		r1.setUser(user01);
		r1.setAuthorName(user01.getNickname());
		r1.setRating(5);
		r1.setBody("밝아요");
		r1.setCreatedAt(today.minusDays(8).atTime(10, 0));
		reviewRepository.save(r1);

		Review r2 = new Review();
		r2.setProductId(products.get(4).getId());
		r2.setProductName(products.get(4).getName());
		r2.setUser(user02);
		r2.setAuthorName(user02.getNickname());
		r2.setRating(4);
		r2.setBody("설치 쉬움");
		r2.setCreatedAt(today.minusDays(7).atTime(11, 0));
		reviewRepository.save(r2);

		Opinion op1 = new Opinion();
		op1.setProductId(products.get(0).getId());
		op1.setUser(user02);
		op1.setAuthorName(user02.getNickname());
		op1.setBody("설치 방법이 간단해서 좋았어요.");
		op1.setCreatedAt(today.minusDays(7).atTime(12, 0));
		opinionRepository.save(op1);

		Opinion op2 = new Opinion();
		op2.setProductId(products.get(4).getId());
		op2.setUser(user02);
		op2.setAuthorName(user02.getNickname());
		op2.setBody("욕실에 딱 맞고 방수도 잘 되는 느낌이에요.");
		op2.setCreatedAt(today.minusDays(6).atTime(12, 0));
		opinionRepository.save(op2);

		// ------------------------------------------- deterministic demo sales (last 84 days + today)
		seedDemoSales(today, products, now);
	}

	private User newUser(String username, String rawPassword, String nickname, User.Role role, String email,
			String phone, String address, LocalDateTime createdAt) {
		User u = new User();
		u.setUsername(username);
		u.setPasswordHash(passwordEncoder.encode(rawPassword));
		u.setNickname(nickname);
		u.setRole(role);
		u.setEmail(email);
		u.setPhone(phone);
		u.setAddress(address);
		u.setActive(true);
		u.setMarketingAgree(false);
		u.setCreatedAt(createdAt);
		return u;
	}

	private List<Product> seedProducts() {
		List<Product> list = new ArrayList<>();
		// 6 hand-written products (same values as prototype)
		list.add(makeProduct("LED 전구 9W", "조명", "필립스", 128, 30, 4500, "A-1", true, "led-bulb.png", 1));
		list.add(makeProduct("LED 형광등 20W", "조명", "오스람", 18, 30, 8900, "A-2", true, "ceiling-light.png", 2));
		list.add(makeProduct("차단기 20A", "전기", "LS", 64, 20, 12000, "B-1", false, "circuit-breaker.png", 3));
		list.add(makeProduct("전선 2.5sq 100m", "전기", "대한전선", 9, 10, 68000, "B-2", true, "electrical-wire.png", 4));
		list.add(makeProduct("방수 조명 IP65", "조명", "NEON", 42, 15, 23000, "A-3", true, "waterproof-light.webp", 5));
		list.add(makeProduct("나사 세트", "철물", "NEON", 300, 50, 3500, "C-1", false, "screws.jpg", 6));

		for (int i = 7; i <= 57; i++) {
			int cidx = (i - 7) % 15;
			int occ = (i - 7) / 15;
			String[] c = CATALOG[cidx];
			int safety = 10 + ((i * 7) % 5) * 5;
			int mode = i % 17;
			int stock;
			if (mode == 2 || mode == 9) {
				stock = Math.max(0, safety - (3 + ((i * 3) % 10)));
			} else if (mode == 5 || mode == 13) {
				stock = safety + 5 + ((i * 2) % 3) * 5;
			} else {
				stock = safety + 45 + ((i % 4) * 10);
			}
			String name = VARIANTS[cidx][occ];
			int price = Integer.parseInt(c[4]) + (i % 5) * 500;
			boolean pub = i % 5 != 0;
			list.add(makeProduct(name, c[1], c[2], stock, safety, price, "A-" + i, pub, c[3], i));
		}
		return list;
	}

	private Product makeProduct(String name, String category, String brand, int stock, int safety, int price,
			String location, boolean pub, String imageFile, int seq) {
		Product p = new Product();
		p.setName(name);
		p.setCategory(category);
		p.setBrand(brand);
		p.setModelName(name);
		p.setLocation(location);
		p.setUnit("개");
		p.setPrice(price);
		p.setSafetyStock(safety);
		p.setStock(stock);
		p.setPublicYn(pub);
		p.setStatus(Product.Status.ON_SALE);
		p.setSupplier("NEON");
		p.setLeadTimeDays(2);
		p.setDescription("<p>" + name + " 상세 설명입니다. 규격·설치 방법은 MD 문서 기준으로 안내합니다.</p>");
		p.setImages(new ArrayList<>(List.of("/images/" + imageFile)));
		p.setSalesCount(20 + (seq * 13) % 80);
		p.setRating(Math.round((4.3 + (seq % 7) * 0.1) * 10.0) / 10.0);
		p.setLikes(30 + (seq * 17) % 150);
		p.setCreatedAt(LocalDateTime.now());
		p.setUpdatedAt(LocalDateTime.now());
		return productRepository.save(p);
	}

	private Order makeOrder(String no, Order.Source source, Order.State state, User user, LocalDateTime orderedAt,
			LocalDateTime doneAt) {
		Order o = new Order();
		o.setOrderNo(no);
		o.setSource(source);
		o.setState(state);
		o.setUser(user);
		o.setCustomerName(user == null ? null : user.getNickname());
		o.setOrderedAt(orderedAt);
		o.setDoneAt(doneAt);
		return o;
	}

	private static String orderNo(LocalDate date, int seq) {
		return date.toString().replace("-", "") + "-" + String.format("%04d", seq);
	}

	private static String purchaseNo(LocalDate date, int seq) {
		return date.toString().replace("-", "") + "-" + String.format("%04d", seq);
	}

	private void seedInquiries(LocalDate today, User user01, User user02, User user03) {
		Inquiry q1 = makeInquiry(user01, "user01", "김고객", "010-0000-0000", "방수 조명 설치 방법",
				"방수 조명 설치 방법 알려주세요.", Inquiry.Status.IN_PROGRESS,
				today.minusDays(5).atTime(12, 24));
		addReply(q1, "관리자", InquiryReply.AuthorRole.ADMIN, "MD 문서(설치 방법) 기준으로 안내합니다. 전원을 끄고 결선하세요.",
				today.minusDays(5).atTime(12, 25));
		inquiryRepository.save(q1);

		Inquiry q2 = makeInquiry(user02, "user02", "이고객", "010-1111-2222", "차단기 교체 문의",
				"차단기 용량을 올릴 수 있나요?", Inquiry.Status.RESOLVED, today.minusDays(6).atTime(10, 10));
		addReply(q2, "관리자", InquiryReply.AuthorRole.ADMIN, "전문가 상담이 필요합니다.", today.minusDays(6).atTime(10, 30));
		inquiryRepository.save(q2);

		Inquiry q3 = makeInquiry(user03, "user03", "박고객", "010-3333-4444", "배송 문의", "언제 도착하나요?",
				Inquiry.Status.IN_PROGRESS, today.minusDays(7).atTime(9, 0));
		inquiryRepository.save(q3);

		Inquiry q4 = makeInquiry(null, "user04", "최고객", "010-5555-6666", "센서등 감지 거리", "현관 센서등 감지 거리가 궁금해요.",
				Inquiry.Status.IN_PROGRESS, today.minusDays(8).atTime(15, 0));
		inquiryRepository.save(q4);

		Inquiry q5 = makeInquiry(null, "user05", "정고객", "010-7777-8888", "전선 규격 문의", "2.5sq면 충분한가요?",
				Inquiry.Status.RESOLVED, today.minusDays(9).atTime(11, 0));
		addReply(q5, "관리자", InquiryReply.AuthorRole.ADMIN, "용도에 따라 다릅니다.", today.minusDays(9).atTime(12, 0));
		inquiryRepository.save(q5);

		Inquiry q6 = makeInquiry(null, "user06", "한고객", "010-9999-0000", "실링라이트 밝기", "거실에 충분한가요?",
				Inquiry.Status.IN_PROGRESS, today.minusDays(10).atTime(13, 0));
		inquiryRepository.save(q6);
	}

	private Inquiry makeInquiry(User user, String uid, String customer, String phone, String title, String body,
			Inquiry.Status status, LocalDateTime at) {
		Inquiry q = new Inquiry();
		q.setUser(user);
		q.setCustomerUid(uid);
		q.setCustomerName(customer);
		q.setPhone(phone);
		q.setTitle(title);
		q.setBody(body);
		q.setStatus(status);
		q.setCreatedAt(at);
		q.setUpdatedAt(at);
		return q;
	}

	private void addReply(Inquiry q, String who, InquiryReply.AuthorRole role, String body, LocalDateTime at) {
		InquiryReply r = new InquiryReply();
		r.setAuthorName(who);
		r.setAuthorRole(role);
		r.setBody(body);
		r.setCreatedAt(at);
		q.addReply(r);
	}

	/**
	 * Deterministic demo sales identical to the prototype's dummySalesForDate:
	 * seed = y*372 + m*31 + d, n = seed % 4, 1..2 items per sale, times 10:00~18:59.
	 * Today's demo sales whose time is later than "now" are skipped.
	 */
	private void seedDemoSales(LocalDate today, List<Product> products, LocalDateTime now) {
		int size = products.size();
		Map<LocalDate, List<Order>> byDate = new HashMap<>();
		int totalOrders = 0;
		for (int k = 84; k >= 0; k--) {
			LocalDate date = today.minusDays(k);
			int y = date.getYear();
			int m = date.getMonthValue();
			int d = date.getDayOfMonth();
			int seed = y * 372 + m * 31 + d;
			int n = seed % 4;
			for (int i = 0; i < n; i++) {
				int hh = 10 + ((seed + i * 2) % 9);
				int mm = (seed + i * 11) % 60;
				LocalDateTime time = date.atTime(LocalTime.of(hh, mm));
				if (date.equals(today) && time.isAfter(now)) {
					continue;
				}
				int cnt = 1 + ((seed + i) % 2);
				Order o = new Order();
				o.setOrderNo("DEMO-" + date.toString().replace("-", "") + "-" + String.format("%04d", i + 1));
				o.setSource(Order.Source.DEMO);
				o.setState(Order.State.DONE);
				o.setCustomerName("데모 판매");
				o.setOrderedAt(time);
				o.setDoneAt(time);
				int total = 0;
				for (int j = 0; j < cnt; j++) {
					Product p = products.get((seed + i * 5 + j * 7) % size);
					int qty = 1 + ((seed + i + j) % 3);
					o.addItem(new OrderItem(p.getId(), p.getName(), qty, p.getPrice()));
					total += qty * p.getPrice();
				}
				o.setTotalAmount(total);
				byDate.computeIfAbsent(date, x -> new ArrayList<>()).add(o);
				totalOrders++;
			}
		}
		byDate.values().forEach(orderRepository::saveAll);
		log.info("Seeded {} demo sales orders", totalOrders);
	}
}
