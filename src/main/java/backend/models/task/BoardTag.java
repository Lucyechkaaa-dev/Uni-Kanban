package backend.models.task;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.util.Locale;
import java.util.UUID;

/**
 * A tag that exists on a board ("#Backend"). The card forms offer these; a new tag typed on a card
 * is added here when the card is saved. The name always starts with '#', and a board never holds
 * two names that differ only in letter case.
 */
@Data
@NoArgsConstructor
@Entity
@Table(name = "board_tags",
        uniqueConstraints = @UniqueConstraint(name = "uk_board_tags_board_name", columnNames = {"board_id", "name"}))
public class BoardTag {

    /** '#' included; the same as the old "tag" column of the cards. */
    public static final int MAX_NAME_LENGTH = 32;
    public static final String PREFIX = "#";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = MAX_NAME_LENGTH)
    private String name;

    /** Deleting a board deletes its tags in the database (ON DELETE CASCADE). */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "board_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Board board;

    public BoardTag(String name, Board board) {
        this.name = name;
        this.board = board;
    }

    /**
     * The one spelling of a tag: " bug ", "bug" and "##bug" all become "#bug"; spaces inside become '-'.
     * null for nothing ("", "#"). The length is not checked here.
     */
    public static String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        String body = raw.strip().replaceFirst("^#+", "").strip().replaceAll("\\s+", "-");
        return body.isEmpty() ? null : PREFIX + body;
    }

    /** Two names are the same tag when this is equal ("#API" and "#api"). */
    public static String key(String name) {
        return name.toLowerCase(Locale.ROOT);
    }
}
