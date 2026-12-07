package bookingengine.ui;

import bookingengine.config.BookingConfig;
import bookingengine.core.BookingException;
import bookingengine.core.BookingManager;
import bookingengine.core.ReportService;
import bookingengine.model.*;

import javax.swing.*;
import javax.swing.border.EmptyBorder;
import java.awt.*;
import java.awt.event.ComponentAdapter;
import java.awt.event.ComponentEvent;
import java.util.function.Consumer;

/**
 * Config-driven Swing desktop UI using CardLayout over BookingManager and ReportService.
 */
public class BookingApp {
    private static final Color BG_COLOR = new Color(240, 240, 240);
    private static final Color PRIMARY_COLOR = new Color(52, 92, 196);
    private static final Color DANGER_COLOR = new Color(210, 53, 69);
    private static final Font TITLE_FONT = new Font("Segoe UI", Font.BOLD, 20);

    private final BookingManager manager;
    private final ReportService reportService;
    private final BookingConfig config;

    private JFrame frame;
    private JPanel cardPanel;
    private CardLayout cardLayout;

    public BookingApp(BookingManager manager) {
        this.manager = manager;
        this.reportService = new ReportService(manager);
        this.config = manager.getConfig();
    }

    public void show() {
        try {
            UIManager.setLookAndFeel(UIManager.getCrossPlatformLookAndFeelClassName());
        } catch (Exception ignored) {
        }

        frame = new JFrame(config.getBusinessName() + " \u2014 Booking System");
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        frame.setSize(1000, 520);
        frame.setLocationRelativeTo(null);

        cardLayout = new CardLayout();
        cardPanel = new JPanel(cardLayout);
        cardPanel.setBackground(BG_COLOR);

        cardPanel.add(createHomePanel(), "HOME");
        cardPanel.add(createBookPanel(), "BOOK");
        cardPanel.add(createModifyPanel(), "MODIFY");
        cardPanel.add(createAttendPanel(), "ATTEND");

        frame.add(cardPanel);
        frame.setVisible(true);
    }

    private void styleButton(JButton btn, Color bg) {
        btn.setBackground(bg);
        btn.setForeground(Color.WHITE);
        btn.setFont(new Font("Segoe UI", Font.BOLD, 14));
        btn.setFocusPainted(false);
        btn.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        btn.setCursor(new Cursor(Cursor.HAND_CURSOR));
    }

    private JPanel createHeader(String titleText, boolean showBack) {
        JPanel header = new JPanel(new BorderLayout());
        header.setBackground(PRIMARY_COLOR);
        header.setBorder(new EmptyBorder(15, 15, 15, 15));

        JLabel title = new JLabel(titleText);
        title.setForeground(Color.WHITE);
        title.setFont(TITLE_FONT);
        header.add(title, BorderLayout.WEST);

        if (showBack) {
            JButton backBtn = new JButton("\u2190 Back to Dashboard");
            backBtn.setForeground(PRIMARY_COLOR);
            backBtn.setBackground(Color.WHITE);
            backBtn.setFocusPainted(false);
            backBtn.addActionListener(e -> cardLayout.show(cardPanel, "HOME"));
            header.add(backBtn, BorderLayout.EAST);
        }
        return header;
    }

    private JPanel createHomePanel() {
        JPanel panel = new JPanel(new BorderLayout());
        panel.add(createHeader(config.getBusinessName() + " \u2014 Dashboard", false), BorderLayout.NORTH);

        JPanel btnPanel = new JPanel(new GridLayout(5, 1, 10, 10));
        btnPanel.setBorder(new EmptyBorder(40, 100, 40, 100));
        btnPanel.setBackground(BG_COLOR);

        JButton btnBook = new JButton("Book a Session");
        JButton btnModify = new JButton("Change or Cancel a Booking");
        JButton btnAttend = new JButton("Attend & Leave Feedback");
        JButton btnAttReport = new JButton("Attendance Report");
        JButton btnRevReport = new JButton("Top Revenue Report");

        for (JButton b : new JButton[]{btnBook, btnModify, btnAttend, btnAttReport, btnRevReport}) {
            styleButton(b, PRIMARY_COLOR);
            btnPanel.add(b);
        }

        btnBook.addActionListener(e -> cardLayout.show(cardPanel, "BOOK"));
        btnModify.addActionListener(e -> cardLayout.show(cardPanel, "MODIFY"));
        btnAttend.addActionListener(e -> cardLayout.show(cardPanel, "ATTEND"));
        btnAttReport.addActionListener(e -> showPeriodReport("Attendance Report",
                p -> showScrollDialog("Attendance Report", reportService.formatAttendanceReport(p))));
        btnRevReport.addActionListener(e -> showPeriodReport("Top Revenue Report",
                p -> showScrollDialog("Top Revenue Report", reportService.formatRevenueReport(p))));

        panel.add(btnPanel, BorderLayout.CENTER);
        return panel;
    }

    private JPanel createBookPanel() {
        JPanel panel = new JPanel(new BorderLayout());
        panel.add(createHeader("Book a Session", true), BorderLayout.NORTH);

        JPanel form = new JPanel(new GridLayout(4, 2, 10, 20));
        form.setBorder(new EmptyBorder(30, 50, 140, 50));
        form.setBackground(BG_COLOR);

        JComboBox<String> memberBox = new JComboBox<>();
        JComboBox<String> dayBox = new JComboBox<>();
        dayBox.addItem("All days");
        for (String day : config.getDays()) {
            dayBox.addItem(day);
        }
        JComboBox<SessionItem> sessionBox = new JComboBox<>();

        Runnable refreshSessions = () -> {
            sessionBox.removeAllItems();
            String selected = (String) dayBox.getSelectedItem();
            for (Session s : manager.getSessions()) {
                if ("All days".equals(selected) || s.getDay().equalsIgnoreCase(selected)) {
                    sessionBox.addItem(new SessionItem(s, config.getCurrencySymbol()));
                }
            }
        };

        dayBox.addActionListener(e -> refreshSessions.run());
        panel.addComponentListener(new ComponentAdapter() {
            @Override
            public void componentShown(ComponentEvent evt) {
                memberBox.removeAllItems();
                for (Member m : manager.getMembers()) {
                    memberBox.addItem(m.getId() + " - " + m.getName());
                }
                refreshSessions.run();
            }
        });

        JButton submitBtn = new JButton("Confirm Booking");
        styleButton(submitBtn, PRIMARY_COLOR);
        submitBtn.addActionListener(e -> {
            String memberStr = (String) memberBox.getSelectedItem();
            SessionItem item = (SessionItem) sessionBox.getSelectedItem();
            if (memberStr == null || item == null) return;
            String memberId = memberStr.split(" - ")[0];
            Member member = manager.getMember(memberId);
            try {
                String resId = manager.book(member, item.session());
                JOptionPane.showMessageDialog(frame, "Booked! Reservation ID: " + resId,
                        "Success", JOptionPane.INFORMATION_MESSAGE);
                cardLayout.show(cardPanel, "HOME");
            } catch (BookingException ex) {
                JOptionPane.showMessageDialog(frame, ex.getMessage(), "Booking Failed", JOptionPane.ERROR_MESSAGE);
            }
        });

        form.add(new JLabel("Select Member:")); form.add(memberBox);
        form.add(new JLabel("Filter by Day:")); form.add(dayBox);
        form.add(new JLabel("Select Session:")); form.add(sessionBox);
        form.add(new JLabel("")); form.add(submitBtn);

        panel.add(form, BorderLayout.CENTER);
        return panel;
    }

    private JPanel createModifyPanel() {
        JPanel panel = new JPanel(new BorderLayout());
        panel.add(createHeader("Change or Cancel a Booking", true), BorderLayout.NORTH);

        JPanel form = new JPanel(new GridLayout(3, 2, 10, 20));
        form.setBorder(new EmptyBorder(30, 50, 160, 50));
        form.setBackground(BG_COLOR);

        JComboBox<String> activeResBox = new JComboBox<>();
        JComboBox<SessionItem> sessionBox = new JComboBox<>();

        panel.addComponentListener(new ComponentAdapter() {
            @Override
            public void componentShown(ComponentEvent evt) {
                activeResBox.removeAllItems();
                for (Reservation res : manager.getReservations()) {
                    if (res.getStatus() == ReservationStatus.ACTIVE) {
                        activeResBox.addItem(res.getId() + " (" + res.getMember().getName()
                                + " - " + res.getSession().getOffering().getDisplayName() + ")");
                    }
                }
                sessionBox.removeAllItems();
                for (Session s : manager.getSessions()) {
                    sessionBox.addItem(new SessionItem(s, config.getCurrencySymbol()));
                }
            }
        });

        JButton cancelBtn = new JButton("Cancel Booking");
        styleButton(cancelBtn, DANGER_COLOR);
        JButton changeBtn = new JButton("Change Session");
        styleButton(changeBtn, PRIMARY_COLOR);

        cancelBtn.addActionListener(e -> {
            String resStr = (String) activeResBox.getSelectedItem();
            if (resStr == null) return;
            String resId = resStr.split(" ")[0];
            try {
                manager.cancel(resId);
                JOptionPane.showMessageDialog(frame, "Reservation Cancelled.",
                        "Success", JOptionPane.INFORMATION_MESSAGE);
                cardLayout.show(cardPanel, "HOME");
            } catch (BookingException ex) {
                JOptionPane.showMessageDialog(frame, ex.getMessage(), "Error", JOptionPane.ERROR_MESSAGE);
            }
        });

        changeBtn.addActionListener(e -> {
            String resStr = (String) activeResBox.getSelectedItem();
            SessionItem item = (SessionItem) sessionBox.getSelectedItem();
            if (resStr == null || item == null) return;
            String resId = resStr.split(" ")[0];
            try {
                manager.change(resId, item.session());
                JOptionPane.showMessageDialog(frame,
                        "Reservation Changed to " + item.session().getOffering().getDisplayName(),
                        "Success", JOptionPane.INFORMATION_MESSAGE);
                cardLayout.show(cardPanel, "HOME");
            } catch (BookingException ex) {
                JOptionPane.showMessageDialog(frame, ex.getMessage(), "Error", JOptionPane.ERROR_MESSAGE);
            }
        });

        form.add(new JLabel("Select Active Booking:")); form.add(activeResBox);
        form.add(new JLabel("New Session (For Change):")); form.add(sessionBox);
        form.add(cancelBtn); form.add(changeBtn);

        panel.add(form, BorderLayout.CENTER);
        return panel;
    }

    private JPanel createAttendPanel() {
        JPanel panel = new JPanel(new BorderLayout());
        panel.add(createHeader("Attend & Leave Feedback", true), BorderLayout.NORTH);

        JPanel form = new JPanel(new GridLayout(4, 2, 10, 20));
        form.setBorder(new EmptyBorder(30, 50, 140, 50));
        form.setBackground(BG_COLOR);

        JComboBox<String> activeResBox = new JComboBox<>();
        panel.addComponentListener(new ComponentAdapter() {
            @Override
            public void componentShown(ComponentEvent evt) {
                activeResBox.removeAllItems();
                for (Reservation res : manager.getReservations()) {
                    if (res.getStatus() == ReservationStatus.ACTIVE) {
                        activeResBox.addItem(res.getId() + " (" + res.getSession().getOffering().getDisplayName() + ")");
                    }
                }
            }
        });

        JComboBox<Integer> ratingBox = new JComboBox<>(new Integer[]{1, 2, 3, 4, 5});
        JTextField commentField = new JTextField();
        JButton submitBtn = new JButton("Submit Attendance");
        styleButton(submitBtn, PRIMARY_COLOR);

        submitBtn.addActionListener(e -> {
            String resStr = (String) activeResBox.getSelectedItem();
            if (resStr == null) return;
            String resId = resStr.split(" ")[0];
            int rating = (Integer) ratingBox.getSelectedItem();
            try {
                manager.markAttended(resId, rating, commentField.getText());
                JOptionPane.showMessageDialog(frame, "Attendance and feedback saved!",
                        "Success", JOptionPane.INFORMATION_MESSAGE);
                commentField.setText("");
                cardLayout.show(cardPanel, "HOME");
            } catch (BookingException ex) {
                JOptionPane.showMessageDialog(frame, ex.getMessage(), "Error", JOptionPane.ERROR_MESSAGE);
            }
        });

        form.add(new JLabel("Select Active Booking:")); form.add(activeResBox);
        form.add(new JLabel("Rating (1-5):")); form.add(ratingBox);
        form.add(new JLabel("Short Review:")); form.add(commentField);
        form.add(new JLabel("")); form.add(submitBtn);

        panel.add(form, BorderLayout.CENTER);
        return panel;
    }

    private void showPeriodReport(String title, Consumer<Integer> renderer) {
        int maxPeriod = config.periodCount();
        String input = JOptionPane.showInputDialog(
                frame, "Period (1-" + maxPeriod + "):", title, JOptionPane.QUESTION_MESSAGE);
        if (input == null) return;
        try {
            int period = Integer.parseInt(input.trim());
            if (period < 1 || period > maxPeriod) {
                throw new NumberFormatException();
            }
            renderer.accept(period);
        } catch (NumberFormatException ex) {
            JOptionPane.showMessageDialog(frame,
                    "Invalid period. Please enter a number from 1 to " + maxPeriod + ".",
                    "Error", JOptionPane.ERROR_MESSAGE);
        }
    }

    private void showScrollDialog(String title, String content) {
        JTextArea area = new JTextArea(content);
        area.setEditable(false);
        area.setFont(new Font(Font.MONOSPACED, Font.PLAIN, 12));
        JScrollPane scroll = new JScrollPane(area);
        scroll.setPreferredSize(new Dimension(760, 380));
        JOptionPane.showMessageDialog(frame, scroll, title, JOptionPane.INFORMATION_MESSAGE);
    }

    private record SessionItem(Session session, String currency) {
        @Override
        public String toString() {
            return session.format(currency);
        }
    }
}
