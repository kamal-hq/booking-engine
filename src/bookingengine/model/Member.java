package bookingengine.model;

import java.util.Objects;

/**
 * Represents a registered member who can book sessions.
 */
public class Member {
    private final String id;
    private String name;
    private String email;
    private String phone;

    public Member(String id, String name) {
        this(id, name, "", "");
    }

    public Member(String id, String name, String email, String phone) {
        this.id = Objects.requireNonNull(id, "Member id is required");
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Member name is required.");
        }
        this.name = name.trim();
        this.email = email == null ? "" : email.trim();
        this.phone = phone == null ? "" : phone.trim();
    }

    public String getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getEmail() {
        return email;
    }

    public String getPhone() {
        return phone;
    }

    public void setName(String name) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Member name is required.");
        }
        this.name = name.trim();
    }

    public void setEmail(String email) {
        this.email = email == null ? "" : email.trim();
    }

    public void setPhone(String phone) {
        this.phone = phone == null ? "" : phone.trim();
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Member other)) return false;
        return id.equals(other.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }

    @Override
    public String toString() {
        return id + " - " + name;
    }
}
