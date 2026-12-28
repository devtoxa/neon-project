package com.neon.server.forecast;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.neon.server.ai.AiClient;
import com.neon.server.common.DataVersion;
import com.neon.server.forecast.ForecastDtos.CandidatePage;
import com.neon.server.forecast.ForecastDtos.ForecastBatchRequest;
import com.neon.server.forecast.ForecastDtos.ForecastBatchResponse;
import com.neon.server.forecast.ForecastDtos.ForecastInput;
import com.neon.server.forecast.ForecastDtos.ForecastResult;
import com.neon.server.forecast.ForecastDtos.NeedItem;
import com.neon.server.forecast.ForecastDtos.OverviewItem;
import com.neon.server.forecast.ForecastDtos.OverviewResponse;
import com.neon.server.order.Order;
import com.neon.server.order.OrderRepository;
import com.neon.server.product.Product;
import com.neon.server.product.ProductRepository;
import com.neon.server.product.StockMovement;
import com.neon.server.product.StockMovementRepository;
import com.neon.server.settings.SettingsService;

/**
 * Demand forecast (moving average 7d vs exponential smoothing alpha=0.3, chosen per product by 28d backtest WAPE).
 * The math runs in python-ai; if the AI server is unreachable an identical Java fallback is used.
 */
@Service
public class ForecastService {

	private static final Logger log = LoggerFactory.getLogger(ForecastService.class);
	private static final int HISTORY_DAYS = 84;
	private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd");

	private final ProductRepository productRepository;
	private final OrderRepository orderRepository;
	private final StockMovementRepository stockMovementRepository;
	private final SettingsService settingsService;
	private final AiClient aiClient;
	private final DataVersion dataVersion;

	private volatile Cached cached;

	private record Cached(String key, ForecastBatchResponse response, Map<Long, ForecastResult> byProduct) {
	}

	public ForecastService(ProductRepository productRepository, OrderRepository orderRepository,
			StockMovementRepository stockMovementRepository, SettingsService settingsService, AiClient aiClient,
			DataVersion dataVersion) {
		this.productRepository = productRepository;
		this.orderRepository = orderRepository;
		this.stockMovementRepository = stockMovementRepository;
		this.settingsService = settingsService;
		this.aiClient = aiClient;
		this.dataVersion = dataVersion;
	}

	@Transactional(readOnly = true)
	public Map<Long, ForecastResult> getForecasts() {
		return load().byProduct();
	}

	public ForecastResult forecastOf(Long productId) {
		ForecastResult r = getForecasts().get(productId);
		return r == null ? zeroResult(productId) : r;
	}

	@Transactional(readOnly = true)
	public CandidatePage getCandidates(String category, String q, int page, int size) {
		int s = Math.min(Math.max(1, size), 50);
		if (!settingsService.isForecastEnabled()) {
			return new CandidatePage(false, List.of(), 1, s, 0, 1);
		}
		List<NeedItem> all = allCandidates(category, q);
		int p = Math.min(Math.max(1, page), Math.max(1, (int) Math.ceil(all.size() / (double) s)));
		int from = Math.min((p - 1) * s, all.size());
		int to = Math.min(from + s, all.size());
		return new CandidatePage(true, all.subList(from, to), p, s, all.size(),
				Math.max(1, (int) Math.ceil(all.size() / (double) s)));
	}

	/** Order candidates: need = recommendedOrderQty > 0, interleaved low-stock / forecast-shortage, sorted by qty desc. */
	@Transactional(readOnly = true)
	public List<NeedItem> allCandidates(String category, String q) {
		if (!settingsService.isForecastEnabled()) {
			return List.of();
		}
		Map<Long, ForecastResult> forecasts = getForecasts();
		List<Product> products = productRepository.findByDeletedFalseOrderByIdAsc();
		List<NeedItem> low = new ArrayList<>();
		List<NeedItem> forecastShort = new ArrayList<>();
		for (Product p : products) {
			ForecastResult f = forecasts.get(p.getId());
			if (f == null || f.recommendedOrderQty() <= 0) {
				continue;
			}
			if (category != null && !category.isBlank() && !"전체".equals(category) && !category.equals(p.getCategory())) {
				continue;
			}
			if (q != null && !q.isBlank()) {
				String needle = q.trim().toLowerCase();
				if (!p.getName().toLowerCase().contains(needle) && !(p.getBrand() != null && p.getBrand().toLowerCase().contains(needle))) {
					continue;
				}
			}
			boolean isLow = p.getStock() < p.getSafetyStock();
			NeedItem item = new NeedItem(p.getId(), p.getName(), p.getCategory(), p.getStock(), p.getSafetyStock(),
					f.recommendedOrderQty(), isLow, isLow ? "재고부족" : "수요예측부족");
			if (isLow) {
				low.add(item);
			} else {
				forecastShort.add(item);
			}
		}
		Comparator<NeedItem> cmp = Comparator.comparingInt(NeedItem::recommendedQty).reversed()
				.thenComparing(NeedItem::productId);
		low.sort(cmp);
		forecastShort.sort(cmp);
		List<NeedItem> out = new ArrayList<>(low.size() + forecastShort.size());
		for (int k = 0; k < Math.max(low.size(), forecastShort.size()); k++) {
			if (k < low.size()) {
				out.add(low.get(k));
			}
			if (k < forecastShort.size()) {
				out.add(forecastShort.get(k));
			}
		}
		return out;
	}

	@Transactional(readOnly = true)
	public OverviewResponse getOverview() {
		Cached c = load();
		Map<Long, ForecastResult> forecasts = c.byProduct();
		List<Product> products = productRepository.findByDeletedFalseOrderByIdAsc();

		Map<Long, List<StockMovement>> movementsByProduct = new HashMap<>();
		List<StockMovement> allMovements = stockMovementRepository.findAll(org.springframework.data.domain.Sort.by("id"));
		for (StockMovement m : allMovements) {
			movementsByProduct.computeIfAbsent(m.getProductId(), k -> new ArrayList<>()).add(m);
		}

		List<OverviewItem> items = new ArrayList<>();
		for (Product p : products) {
			ForecastResult f = forecasts.getOrDefault(p.getId(), zeroResult(p.getId()));
			items.add(new OverviewItem(p.getId(), p.getName(), p.getCategory(), p.getStock(), p.getSafetyStock(),
					p.getPrice(), f.m30(), f.m7(), f.m1(), f.p1(), f.p7(), f.p30(), f.recommendedOrderQty(), f.model(),
					f.wape(), f.direction(), stockTrend(p, movementsByProduct.getOrDefault(p.getId(), List.of())),
					p.getStock() < p.getSafetyStock()));
		}
		return new OverviewResponse(settingsService.isForecastEnabled(), LocalDate.now().format(DATE),
				c.response().source(), items);
	}

	/** Last 14 stock values for the sparkline, same deterministic padding as the prototype. */
	public static List<Integer> stockTrend(Product p, List<StockMovement> chronological) {
		List<Integer> vals = new ArrayList<>();
		for (StockMovement m : chronological) {
			if (vals.isEmpty()) {
				vals.add(Math.max(0, m.getBeforeQty()));
			}
			vals.add(Math.max(0, m.getAfterQty()));
		}
		if (vals.isEmpty()) {
			vals.add(p.getStock());
		} else {
			vals.set(vals.size() - 1, p.getStock());
		}
		if (vals.size() < 14) {
			int anchor = vals.get(0);
			int need = 14 - vals.size();
			List<Integer> pre = new ArrayList<>();
			for (int k = need; k >= 1; k--) {
				double wave = Math.sin((p.getId() * 3 + k) * 1.7) * Math.max(1, anchor * 0.06)
						+ Math.cos((p.getId() + k) * 1.1) * Math.max(1, anchor * 0.03);
				pre.add((int) Math.max(0, Math.round(anchor + wave)));
			}
			vals.addAll(0, pre);
		}
		return new ArrayList<>(vals.subList(vals.size() - 14, vals.size()));
	}

	// ------------------------------------------------------------- internals

	private Cached load() {
		String key = cacheKey();
		Cached c = cached;
		if (c != null && c.key().equals(key)) {
			return c;
		}
		synchronized (this) {
			c = cached;
			if (c != null && c.key().equals(key)) {
				return c;
			}
			List<Product> products = productRepository.findByDeletedFalseOrderByIdAsc();
			LocalDate today = LocalDate.now();
			Map<Long, int[]> history = buildHistory(products, today);

			List<ForecastInput> inputs = new ArrayList<>();
			for (Product p : products) {
				List<Integer> series = new ArrayList<>(HISTORY_DAYS);
				int[] arr = history.getOrDefault(p.getId(), new int[HISTORY_DAYS]);
				for (int v : arr) {
					series.add(v);
				}
				inputs.add(new ForecastInput(p.getId(), p.getName(), p.getCategory(), p.getStock(), p.getSafetyStock(),
						p.getPrice(), series));
			}
			ForecastBatchRequest request = new ForecastBatchRequest(today.format(DATE), settingsService.forecastHorizon(),
					settingsService.forecastDisplayDays(), settingsService.forecastAlpha(), settingsService.forecastWindow(),
					settingsService.forecastBacktestDays(), inputs);

			ForecastBatchResponse response;
			try {
				response = aiClient.forecast(request);
				if (response == null || response.results() == null || response.results().size() != inputs.size()) {
					throw new IllegalStateException("unexpected AI forecast response");
				}
				response = new ForecastBatchResponse("ai", response.results());
			} catch (Exception e) {
				log.warn("python-ai forecast failed ({}). Using local fallback.", e.getMessage());
				response = localFallback(request);
			}
			Map<Long, ForecastResult> byProduct = new LinkedHashMap<>();
			for (ForecastResult r : response.results()) {
				byProduct.put(r.productId(), r);
			}
			Cached fresh = new Cached(key, response, byProduct);
			cached = fresh;
			return fresh;
		}
	}

	private String cacheKey() {
		return LocalDate.now() + "|" + dataVersion.get() + "|" + settingsService.forecastHorizon() + "|"
				+ settingsService.forecastDisplayDays() + "|" + settingsService.forecastAlpha() + "|"
				+ settingsService.forecastWindow() + "|" + settingsService.forecastBacktestDays();
	}

	/** Net sales per product for the 84 days ending yesterday (DONE orders only; refunded orders are excluded). */
	private Map<Long, int[]> buildHistory(List<Product> products, LocalDate today) {
		LocalDate startDate = today.minusDays(HISTORY_DAYS);
		LocalDateTime from = startDate.atStartOfDay();
		LocalDateTime to = today.atStartOfDay();
		List<Order> delivered = orderRepository
				.findByStateAndDoneAtGreaterThanEqualAndDoneAtLessThanOrderByDoneAtAscIdAsc(Order.State.DONE, from, to);
		Map<Long, int[]> history = new HashMap<>();
		for (Product p : products) {
			history.put(p.getId(), new int[HISTORY_DAYS]);
		}
		for (Order o : delivered) {
			if (o.getDoneAt() == null) {
				continue;
			}
			int idx = (int) ChronoUnit.DAYS.between(startDate, o.getDoneAt().toLocalDate());
			if (idx < 0 || idx >= HISTORY_DAYS) {
				continue;
			}
			for (var it : o.getItems()) {
				if (it.getProductId() == null) {
					continue;
				}
				int[] arr = history.get(it.getProductId());
				if (arr != null) {
					arr[idx] += it.getQty();
				}
			}
		}
		return history;
	}

	// ------------------------------------------------------- Java fallback (identical math)

	private ForecastBatchResponse localFallback(ForecastBatchRequest req) {
		List<ForecastResult> results = new ArrayList<>();
		for (ForecastInput in : req.products()) {
			results.add(localForecast(in, req));
		}
		return new ForecastBatchResponse("fallback", results);
	}

	private ForecastResult localForecast(ForecastInput in, ForecastBatchRequest req) {
		List<Integer> h = in.dailySales() == null ? List.of() : in.dailySales();
		int n = h.size();
		int win = Math.max(1, req.window());
		double alpha = req.alpha();

		double maSum = 0;
		int maCnt = 0;
		for (int i = Math.max(0, n - win); i < n; i++) {
			maSum += h.get(i);
			maCnt++;
		}
		double maDaily = maCnt == 0 ? 0 : maSum / maCnt;

		double level = 0;
		int initN = Math.min(7, n);
		for (int i = 0; i < initN; i++) {
			level += h.get(i);
		}
		level = initN == 0 ? 0 : level / initN;
		for (int i = initN; i < n; i++) {
			level = alpha * h.get(i) + (1 - alpha) * level;
		}

		double maErr = 0, esErr = 0, actualSum = 0;
		int start = Math.max(win, n - req.backtestDays());
		for (int t = start; t < n; t++) {
			double act = h.get(t);
			actualSum += act;
			double s = 0;
			for (int j = t - win; j < t; j++) {
				s += h.get(j);
			}
			double maPred = s / win;
			double lv = 0;
			int inN = Math.min(7, t);
			for (int j = 0; j < inN; j++) {
				lv += h.get(j);
			}
			lv = inN == 0 ? 0 : lv / inN;
			for (int j = inN; j < t; j++) {
				lv = alpha * h.get(j) + (1 - alpha) * lv;
			}
			maErr += Math.abs(act - maPred);
			esErr += Math.abs(act - lv);
		}
		double wapeMa = actualSum == 0 ? 0 : maErr / actualSum;
		double wapeEs = actualSum == 0 ? 0 : esErr / actualSum;
		boolean useEs = wapeEs < wapeMa;
		double daily = Math.max(0, useEs ? level : maDaily);
		double wape = useEs ? wapeEs : wapeMa;
		String model = useEs ? "지수평활법" : "이동평균";

		int f1 = jsRound(daily);
		int f7 = jsRound(daily * 7);
		int f30 = jsRound(daily * 30);
		int rec = Math.max(0, jsRound(daily * 7 + in.safetyStock() - in.stock()));
		int ma7 = jsRound(maDaily * 7);
		int es7 = jsRound(level * 7);

		// Direction: forecast daily demand vs average of the last 7 actual days.
		double last7 = 0;
		int last7n = Math.min(7, n);
		for (int i = n - last7n; i < n; i++) {
			last7 += h.get(i);
		}
		last7 = last7n == 0 ? 0 : last7 / last7n;
		String direction = daily > last7 * 1.05 && daily > last7 ? "UP" : daily < last7 * 0.95 ? "DOWN" : "FLAT";

		return new ForecastResult(in.productId(), model, round4(wape), round4(daily), ma7, es7, f1, f1, f7, f7, f30,
				f30, f1, f7, f30, rec, direction, round4(wapeMa), round4(wapeEs));
	}

	private static int jsRound(double v) {
		return (int) Math.floor(v + 0.5);
	}

	private static double round4(double v) {
		return Math.round(v * 10000.0) / 10000.0;
	}

	private static ForecastResult zeroResult(Long productId) {
		return new ForecastResult(productId, "이동평균", 0.0, 0.0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, "FLAT", 0.0, 0.0);
	}
}
