package com.neon.server.settings;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.neon.server.common.ApiException;
import com.neon.server.common.DataVersion;
import com.neon.server.user.User;
import com.neon.server.user.UserRepository;

@Service
public class SettingsService {

	public static final String FORECAST_ENABLED = "forecast.enabled";
	public static final String AUTO_ORDER_ENABLED = "autoOrder.enabled";
	public static final String DEFAULT_SAFETY_STOCK = "default.safetyStock";
	public static final String FORECAST_HORIZON = "forecast.horizonDays";
	public static final String FORECAST_DISPLAY = "forecast.displayDays";
	public static final String FORECAST_ALPHA = "forecast.alpha";
	public static final String FORECAST_WINDOW = "forecast.window";
	public static final String FORECAST_BACKTEST = "forecast.backtestDays";

	public record SettingsDto(boolean forecastEnabled, boolean autoOrderEnabled, int defaultSafetyStock,
			int forecastHorizonDays, int forecastDisplayDays, double forecastAlpha, int forecastWindow,
			int forecastBacktestDays, long memberCount) {
	}

	public record SettingsUpdateRequest(Boolean forecastEnabled, Boolean autoOrderEnabled, Integer defaultSafetyStock) {
	}

	private final AppSettingRepository repository;
	private final UserRepository userRepository;
	private final DataVersion dataVersion;

	public SettingsService(AppSettingRepository repository, UserRepository userRepository, DataVersion dataVersion) {
		this.repository = repository;
		this.userRepository = userRepository;
		this.dataVersion = dataVersion;
	}

	@Transactional
	public void ensureDefaults() {
		defaults().forEach((k, v) -> {
			if (!repository.existsById(k)) {
				repository.save(new AppSetting(k, v));
			}
		});
	}

	private java.util.Map<String, String> defaults() {
		java.util.Map<String, String> m = new java.util.LinkedHashMap<>();
		m.put(FORECAST_ENABLED, "true");
		// 자동발주 OFF(기본): 관리자가 발주 탭에서 전체발주·선택발주를 직접 사용.
		// 자동발주 ON: 발주 탭이 잠기고 수동 발주 API도 차단된다.
		m.put(AUTO_ORDER_ENABLED, "false");
		m.put(DEFAULT_SAFETY_STOCK, "10");
		m.put(FORECAST_HORIZON, "7");
		m.put(FORECAST_DISPLAY, "30");
		m.put(FORECAST_ALPHA, "0.3");
		m.put(FORECAST_WINDOW, "7");
		m.put(FORECAST_BACKTEST, "28");
		return m;
	}

	@Transactional(readOnly = true)
	public String get(String key, String fallback) {
		return repository.findById(key).map(AppSetting::getValue).orElse(fallback);
	}

	@Transactional(readOnly = true)
	public boolean getBool(String key, boolean fallback) {
		return Boolean.parseBoolean(get(key, String.valueOf(fallback)));
	}

	@Transactional(readOnly = true)
	public int getInt(String key, int fallback) {
		try {
			return Integer.parseInt(get(key, String.valueOf(fallback)).trim());
		} catch (Exception e) {
			return fallback;
		}
	}

	@Transactional(readOnly = true)
	public double getDouble(String key, double fallback) {
		try {
			return Double.parseDouble(get(key, String.valueOf(fallback)).trim());
		} catch (Exception e) {
			return fallback;
		}
	}

	@Transactional
	public void set(String key, String value) {
		repository.save(new AppSetting(key, value));
	}

	public boolean isForecastEnabled() {
		return getBool(FORECAST_ENABLED, true);
	}

	public boolean isAutoOrderEnabled() {
		return getBool(AUTO_ORDER_ENABLED, false);
	}

	public int defaultSafetyStock() {
		return getInt(DEFAULT_SAFETY_STOCK, 10);
	}

	public int forecastHorizon() {
		return getInt(FORECAST_HORIZON, 7);
	}

	public int forecastDisplayDays() {
		return getInt(FORECAST_DISPLAY, 30);
	}

	public double forecastAlpha() {
		return getDouble(FORECAST_ALPHA, 0.3);
	}

	public int forecastWindow() {
		return getInt(FORECAST_WINDOW, 7);
	}

	public int forecastBacktestDays() {
		return getInt(FORECAST_BACKTEST, 28);
	}

	@Transactional(readOnly = true)
	public SettingsDto dto() {
		long members = userRepository.countByRole(User.Role.USER);
		return new SettingsDto(isForecastEnabled(), getBool(AUTO_ORDER_ENABLED, true), defaultSafetyStock(),
				forecastHorizon(), forecastDisplayDays(), forecastAlpha(), forecastWindow(), forecastBacktestDays(),
				members);
	}

	@Transactional
	public SettingsDto update(SettingsUpdateRequest req) {
		if (req == null) {
			throw ApiException.badRequest("변경할 값을 확인하세요");
		}
		if (req.forecastEnabled() != null) {
			set(FORECAST_ENABLED, String.valueOf(req.forecastEnabled()));
		}
		if (req.autoOrderEnabled() != null) {
			set(AUTO_ORDER_ENABLED, String.valueOf(req.autoOrderEnabled()));
		}
		if (req.defaultSafetyStock() != null) {
			if (req.defaultSafetyStock() < 0 || req.defaultSafetyStock() > 100_000) {
				throw ApiException.badRequest("기본 안전재고는 0 이상이어야 해요");
			}
			set(DEFAULT_SAFETY_STOCK, String.valueOf(req.defaultSafetyStock()));
		}
		dataVersion.bump();
		return dto();
	}

	@Transactional
	public void resetToDefaults() {
		List<AppSetting> existing = repository.findAll();
		repository.deleteAll(existing);
		ensureDefaults();
		dataVersion.bump();
	}
}
