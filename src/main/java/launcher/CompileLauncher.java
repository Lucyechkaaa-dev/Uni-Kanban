package launcher;

import backend.config.Config;
import backend.config.Env;
import backend.dao.LegacyTagMigration;
import backend.ui.ConsoleMenu;
import backend.utils.HibernateFactory;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import lombok.extern.log4j.Log4j2;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;

@Log4j2
@NoArgsConstructor(access = AccessLevel.PRIVATE)
public class CompileLauncher {

	public static void main(String[] args) {
		launch(false, args);
	}

	public static void launch(boolean dev, String[] args) {
		Env.setup(dev);
		printBanner(Env.getConfig());
		HibernateFactory.getSessionFactory();
		Runtime.getRuntime().addShutdownHook(new Thread(HibernateFactory::shutdown));
		try {
			LegacyTagMigration.run();
		} catch (RuntimeException e) {
			// the board works without it; the old tags are simply not shown until the next start
			log.error("Old card tags were not moved", e);
		}
		ConfigurableApplicationContext context = SpringApplication.run(Main.class, args);
		try {
			context.getBean(ConsoleMenu.class).init();
		} finally {
			context.close();
		}
	}

	public static void printBanner(Config cfg) {
		String maskedPass = (cfg.getDbPass() != null && !cfg.getDbPass().isEmpty())
				? "*".repeat(Math.min(cfg.getDbPass().length(), 8))
				: "(not set)";

		System.out.printf("""
						----------------- Launcher -----------------
						DB url ------ %s
						DB user ----- %s
						DB pass ----- %s (hidden)
						--------------------------------------------
						""",
				cfg.getDbUrl(),
				cfg.getDbUser(),
				maskedPass
		);
	}
}
