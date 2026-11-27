package backend.models.task;

import backend.models.user.User;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.time.Instant;
import java.util.UUID;

/**
 * A comment under a card. Deleting the card deletes its comments; deleting the author keeps the comment
 * without an author (both are done by the database: ON DELETE CASCADE / SET NULL).
 */
@Data
@NoArgsConstructor
@Entity
@Table(name = "task_comments", indexes = @Index(name = "idx_task_comments_task", columnList = "task_id"))
public class TaskComment {

    public static final int MAX_TEXT_LENGTH = 4000;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "task_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Task task;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "author_id")
    @OnDelete(action = OnDeleteAction.SET_NULL)
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private User author;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String text;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public TaskComment(Task task, User author, String text) {
        this.task = task;
        this.author = author;
        this.text = text;
        this.createdAt = Instant.now();
    }
}
