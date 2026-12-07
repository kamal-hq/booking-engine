package bookingengine;

import bookingengine.api.BookingApiServer;
import bookingengine.config.BookingConfig;
import bookingengine.core.BookingManager;
import bookingengine.core.ReportService;
import bookingengine.persistence.StateStore;
import bookingengine.ui.BookingApp;

import javax.swing.*;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Entry point supporting REST API server (--serve, default), headless CLI (--report), and Swing desktop (--swing).
 */
public class Main {
    public static void main(String[] args) throws IOException {
        Path configPath = null;
        Integer reportPeriod = null;
        boolean swingMode = false;
        boolean explicitServe = false;
        int port = 8080;
        Path dataPath = Path.of("data", "state.json");
        Path staticDir = Path.of("web", "dist");

        for (int i = 0; i < args.length; i++) {
            switch (args[i]) {
                case "--config" -> {
                    if (i + 1 >= args.length) throw new IllegalArgumentException("--config requires a file path.");
                    configPath = Path.of(args[++i]);
                }
                case "--report" -> {
                    if (i + 1 >= args.length) throw new IllegalArgumentException("--report requires a period number.");
                    reportPeriod = Integer.parseInt(args[++i]);
                }
                case "--swing" -> swingMode = true;
                case "--serve" -> explicitServe = true;
                case "--port" -> {
                    if (i + 1 >= args.length) throw new IllegalArgumentException("--port requires an integer.");
                    port = Integer.parseInt(args[++i]);
                }
                case "--data" -> {
                    if (i + 1 >= args.length) throw new IllegalArgumentException("--data requires a file path.");
                    dataPath = Path.of(args[++i]);
                }
                case "--static" -> {
                    if (i + 1 >= args.length) throw new IllegalArgumentException("--static requires a directory path.");
                    staticDir = Path.of(args[++i]);
                }
                default -> throw new IllegalArgumentException("Unknown argument: " + args[i]);
            }
        }

        BookingConfig config = loadConfig(configPath);
        BookingManager manager;
        if (!swingMode && reportPeriod == null && configPath == null && Files.isRegularFile(dataPath)) {
            manager = StateStore.load(dataPath);
        } else {
            manager = new BookingManager(config);
        }

        if (reportPeriod != null) {
            ReportService reports = new ReportService(manager);
            System.out.println(reports.formatAttendanceReport(reportPeriod));
            System.out.println(reports.formatRevenueReport(reportPeriod));
            return;
        }

        if (swingMode && !explicitServe) {
            BookingManager swingManager = manager;
            SwingUtilities.invokeLater(() -> new BookingApp(swingManager).show());
            return;
        }

        if (!Files.exists(dataPath)) {
            StateStore.save(dataPath, manager);
        }
        BookingApiServer server = new BookingApiServer(manager, dataPath, staticDir);
        int actualPort = server.start(port);
        System.out.printf("Booking Engine API server running at http://localhost:%d%n", actualPort);
        System.out.printf("State file: %s%n", dataPath.toAbsolutePath());
    }

    private static BookingConfig loadConfig(Path configPath) throws IOException {
        if (configPath != null) {
            return BookingConfig.load(configPath);
        }
        Path defaultFile = Path.of("config", "studio.properties");
        return Files.exists(defaultFile) ? BookingConfig.load(defaultFile) : BookingConfig.defaults();
    }
}
