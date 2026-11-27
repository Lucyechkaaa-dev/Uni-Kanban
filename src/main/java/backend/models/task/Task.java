package backend.models.task;

import backend.models.user.User;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.ColumnDefault;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@AllArgsConstructor
@NoArgsConstructor
@Data
@Entity
@Table(name = "tasks")
public class Task{

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	@EqualsAndHashCode.Include
	private UUID id;

	@Column(nullable = false, updatable = false, name = "created_date")
	private long createdDate = LocalDate.now().toEpochDay();

	@Column(nullable = false)
	private String title;

	@Column(columnDefinition = "TEXT")
	private String description;

	@Column(nullable = false)
	private int position = 0;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	@ColumnDefault("'MEDIUM'")
	private Priority priority = Priority.MEDIUM;

	@Column(name = "task_number", nullable = false)
	@ColumnDefault("0")
	private int number = 0;

	/**
	 * "#API", "#Bug" ... in the order they were added; a card may have none. Every name is also kept
	 * in the tag list of its board (BoardTag), with the same spelling.
	 */
	@ElementCollection(fetch = FetchType.EAGER)
	@CollectionTable(name = "task_tags", joinColumns = @JoinColumn(name = "task_id"))
	@OrderColumn(name = "tag_order")
	@Column(name = "tag", length = BoardTag.MAX_NAME_LENGTH, nullable = false)
	@BatchSize(size = 64)
	@EqualsAndHashCode.Exclude
	private List<String> tags = new ArrayList<>();

	/** The background of the card as "#3b82f6"; null = the default background. */
	@Column(length = 7)
	private String color;

	/**
	 * The single tag of the cards made before a card could have several (the old "tag" column).
	 * LegacyTagMigration moves it into {@link #tags} once at startup; nothing else reads or writes it.
	 */
	@Column(name = "tag", length = BoardTag.MAX_NAME_LENGTH)
	private String legacyTag;

	@Column(name = "due_date")
	private LocalDate dueDate;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "userOwner_id")
	@ToString.Exclude
	@EqualsAndHashCode.Exclude
	private User userOwner;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "task_list_id")
	@ToString.Exclude
	@EqualsAndHashCode.Exclude
	private TaskList taskListParent;

	public Task(String title){
		this(title, null, null, null);
	}

	public Task(String title, String description){
		this(title, description, null, null);
	}

	public Task(String title, TaskList taskListParent){
		this(title, null, null, taskListParent);
	}

	public Task(String title, String description, TaskList taskListParent){
		this(title, description, null, taskListParent);
	}

	public Task(String title, String description, User userOwner, TaskList taskListParent){
		this.title = title;
		this.description = description;
		this.userOwner = userOwner;
		this.taskListParent = taskListParent;
	}
}
