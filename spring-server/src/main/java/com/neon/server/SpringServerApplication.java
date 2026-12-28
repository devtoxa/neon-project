package com.neon.server;

import java.util.TimeZone;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class SpringServerApplication {

	public static void main(String[] args) {
		// All business dates (orders, sales calendar, forecast) follow Asia/Seoul.
		TimeZone.setDefault(TimeZone.getTimeZone("Asia/Seoul"));
		SpringApplication.run(SpringServerApplication.class, args);
	}

}
