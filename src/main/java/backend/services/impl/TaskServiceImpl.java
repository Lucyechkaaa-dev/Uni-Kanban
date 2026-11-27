package backend.services.impl;

import backend.dao.*;
import backend.models.task.Board;
import backend.models.task.BoardTag;
import backend.models.task.Task;
import backend.models.task.TaskList;
import backend.models.team.UserTeam;
import backend.models.user.User;
import backend.services.Access;
import backend.services.BoardChange;
import backend.services.BoardEvents;
import backend.services.TaskFields;
import backend.services.TaskService;
import lombok.RequiredArgsConstructor;
import lombok.extern.log4j.Log4j2;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.regex.Pattern;

@Log4j2
@Service
@RequiredArgsConstructor(onConstructor_ = @Autowired)
public class TaskServiceImpl implements TaskService{

	private final TaskDao taskDao;
	private final TaskListDao taskListDao;
	private final TaskTableDao taskTableDao;
	private final UserDao userDao;
	private final UserTeamDao userTeamDao;
	private final BoardTagDao boardTagDao;
	private final BoardEvents events;

	static final int MAX_BOARD_NAME_LENGTH = 100;
	static final int MAX_TAGS_PER_CARD = 10;
	private static final Pattern COLOR = Pattern.compile("^#[0-9a-fA-F]{6}$");

	// ==================== Task Table Operations ====================

	@Override
	public Board createTable(String name, UUID userId) {
		return createBoard(name, null, userId);
	}

	@Override
	public Board createBoard(String name, String description, UUID userId) {
		String cleanName = cleanBoardName(name, "Board name cannot be empty");
		User user = getUserOrThrow(userId);
		Board board = new Board(cleanName, user);
		board.setDescription(description == null || description.isBlank() ? null : description.trim());
		board.addDefaultColumns(); // Board -> TaskList is cascaded: one save writes the columns too
		taskTableDao.save(board);
		log.info("Created board '{}' (id={}) for user {}", board.getName(), board.getId(), userId);
		return board;
	}

	@Override
	public Optional<Board> findTable(UUID id) {
		return id != null ? Optional.ofNullable(taskTableDao.findById(id)) : Optional.empty();
	}

	@Override
	public Board getTable(UUID id) {
		return findTable(id).orElseThrow(() -> new NoSuchElementException("TaskTable not found with id: " + id));
	}

	@Override
	public List<Board> findTablesByUser(UUID userId) {
		return userId != null ? taskTableDao.findByUserId(userId) : Collections.emptyList();
	}

	@Override
	public List<Board> findAllTables() {
		return taskTableDao.findAll();
	}

	@Override
	public Board renameTable(UUID tableId, String newName, UUID operatorId) {
		String cleanName = cleanBoardName(newName, "New table name cannot be empty");
		Board table = getTable(tableId);
		require(Access.MANAGE, table, operatorId);
		table.setName(cleanName);
		taskTableDao.update(table);
		publish(table);
		log.info("Renamed TaskTable id={} to '{}' by operator {}", tableId, table.getName(), operatorId);
		return table;
	}

	@Override
	public boolean deleteTable(UUID tableId, UUID operatorId) {
		if (tableId == null) return false;
		Optional<Board> tableOpt = findTable(tableId);
		if (tableOpt.isEmpty()) {
			return false;
		}
		// deleting a board is the owner's decision only; members with MANAGE may run the board but not delete it
		Board table = tableOpt.get();
		if (operatorId == null || !table.isOwner(operatorId)) {
			throw new SecurityException("Only the owner can delete board " + tableId);
		}
		log.info("Deleting TaskTable id={} by operator {}", tableId, operatorId);
		boolean deleted = taskTableDao.deleteById(tableId);
		events.publish(tableId, BoardChange.board(null));
		return deleted;
	}

	// ==================== Access / Role Management Operations ====================

	@Override
	public Access accessLevel(UUID tableId, UUID userId) {
		return accessOf(getTable(tableId), userId);
	}

	// ==================== Tags of a board ====================

	@Override
	public List<BoardTag> findTags(UUID boardId) {
		return boardTagDao.findByBoardId(boardId);
	}

	@Override
	public boolean deleteTag(UUID boardId, String name, UUID operatorId) {
		Board board = getTable(boardId);
		require(Access.EDIT, board, operatorId);
		String clean = BoardTag.normalize(name);
		if (clean == null) {
			throw new IllegalArgumentException("Tag name is required");
		}
		boolean deleted = boardTagDao.delete(boardId, clean);
		if (deleted) {
			publish(board, operatorId);
			log.info("Deleted tag '{}' of board {} by operator {}", clean, boardId, operatorId);
		}
		return deleted;
	}

	// ==================== Task List Operations ====================

	@Override
	public TaskList createList(String name, UUID tableId, UUID operatorId) {
		validateNotBlank(name, "List name cannot be empty");
		Board table = getTable(tableId);
		require(Access.MANAGE, table, operatorId);
		TaskList list = new TaskList(name.trim(), table);
		list.setPosition(taskListDao.nextPositionInBoard(table.getId()));
		taskListDao.save(list);
		publish(table);
		log.info("Created TaskList '{}' (id={}) in table {}", list.getName(), list.getId(), tableId);
		return list;
	}

	@Override
	public Optional<TaskList> findList(UUID id) {
		return id != null ? Optional.ofNullable(taskListDao.findById(id)) : Optional.empty();
	}

	@Override
	public TaskList getList(UUID id) {
		return findList(id).orElseThrow(() -> new NoSuchElementException("TaskList not found with id: " + id));
	}

	@Override
	public List<TaskList> findListsByTable(UUID tableId) {
		return tableId != null ? taskListDao.findByTableId(tableId) : Collections.emptyList();
	}

	@Override
	public TaskList renameList(UUID listId, String newName, UUID operatorId) {
		validateNotBlank(newName, "New list name cannot be empty");
		TaskList list = getList(listId);
		require(Access.MANAGE, list.getBoard(), operatorId);
		list.setName(newName.trim());
		taskListDao.update(list);
		publish(list.getBoard());
		log.info("Renamed TaskList id={} to '{}' by operator {}", listId, list.getName(), operatorId);
		return list;
	}

	@Override
	public boolean deleteList(UUID listId, UUID operatorId) {
		if (listId == null) return false;
		Optional<TaskList> listOpt = findList(listId);
		if (listOpt.isEmpty()) {
			return false;
		}
		require(Access.MANAGE, listOpt.get().getBoard(), operatorId);
		log.info("Deleting TaskList id={} by operator {}", listId, operatorId);
		Board board = listOpt.get().getBoard();
		boolean deleted = taskListDao.deleteById(listId);
		publish(board);
		return deleted;
	}

	// ==================== Task Operations ====================

	@Override
	public Task createTask(String title, String description, UUID assigneeId, UUID listId, UUID operatorId) {
		return createTask(new TaskFields(title, description, null, null, null, assigneeId, null), listId, operatorId);
	}

	@Override
	public Task createTask(TaskFields fields, UUID listId, UUID operatorId) {
		Objects.requireNonNull(fields, "Task fields cannot be null");
		validateNotBlank(fields.title(), "Task title cannot be empty");
		List<String> tags = cleanTags(fields.tags());
		String color = cleanColor(fields.color());
		TaskList list = getList(listId);
		Board board = list.getBoard();
		require(Access.EDIT, board, operatorId);
		User assignee = fields.assigneeId() != null ? getUserOrThrow(fields.assigneeId()) : null;
		if (assignee != null) {
			requireCanBeAssigned(board, assignee.getId());
		}
		BoardTagDao.EnsureResult boardTags = boardTagDao.ensure(board.getId(), tags);

		Task task = new Task(fields.title().trim(), cleanDescription(fields.description()), assignee, list);
		if (fields.priority() != null) {
			task.setPriority(fields.priority());
		}
		task.setTags(new ArrayList<>(boardTags.names()));
		task.setColor(color);
		task.setDueDate(fields.dueDate());
		// number and position are assigned inside the same transaction as the insert
		taskDao.saveInList(task);
		publishCard(board, task.getId(), operatorId, boardTags.added());
		log.info("Created Task '{}' (id={}) by operator {}", task.getTitle(), task.getId(), operatorId);
		return task;
	}

	@Override
	public Optional<Task> findTask(UUID id) {
		return id != null ? Optional.ofNullable(taskDao.findById(id)) : Optional.empty();
	}

	@Override
	public Task getTask(UUID id) {
		return findTask(id).orElseThrow(() -> new NoSuchElementException("Task not found with id: " + id));
	}

	@Override
	public List<Task> findTasksByList(UUID listId) {
		return listId != null ? taskDao.findByTaskListId(listId) : Collections.emptyList();
	}

	@Override
	public List<Task> findTasksByTable(UUID tableId) {
		return tableId != null ? taskDao.findByBoardId(tableId) : Collections.emptyList();
	}

	@Override
	public List<Task> findTasksByUser(UUID userId) {
		return userId != null ? taskDao.findByUserId(userId) : Collections.emptyList();
	}

	@Override
	public List<Task> searchTasks(String query) {
		return taskDao.searchByTitle(query);
	}

	@Override
	public List<Task> findAllTasks() {
		return taskDao.findAll();
	}

	@Override
	public Task updateTask(UUID id, String newTitle, String newDescription, UUID operatorId) {
		Task task = getTask(id);
		requireOnTask(Access.EDIT, task, operatorId);

		if (newTitle != null) {
			validateNotBlank(newTitle, "Task title cannot be empty");
			task.setTitle(newTitle.trim());
		}
		if (newDescription != null) {
			task.setDescription(newDescription.trim());
		}
		taskDao.update(task);
		publishTask(boardOf(task), id, operatorId);
		log.info("Updated Task id={}: title='{}' by operator {}", id, task.getTitle(), operatorId);
		return task;
	}

	@Override
	public Task updateTask(UUID id, TaskFields fields, UUID operatorId) {
		Objects.requireNonNull(fields, "Task fields cannot be null");
		if (id == null) {
			throw new IllegalArgumentException("Task ID cannot be null when updating");
		}
		validateNotBlank(fields.title(), "Task title cannot be empty");
		List<String> tags = cleanTags(fields.tags());
		String color = cleanColor(fields.color());

		// access is checked against the card as it is stored, and only the editable fields are copied:
		// the caller cannot move the card to another column or board through this method
		Task stored = getTask(id);
		requireOnTask(Access.EDIT, stored, operatorId);
		Board board = boardOf(stored);

		// the assignee is checked only when it changes: a card may stay with someone who has lost the access since
		UUID currentAssignee = stored.getUserOwner() != null ? stored.getUserOwner().getId() : null;
		if (!Objects.equals(currentAssignee, fields.assigneeId())) {
			User assignee = fields.assigneeId() != null ? getUserOrThrow(fields.assigneeId()) : null;
			if (assignee != null && board != null) {
				requireCanBeAssigned(board, assignee.getId());
			}
			stored.setUserOwner(assignee);
		}
		BoardTagDao.EnsureResult boardTags = board != null
				? boardTagDao.ensure(board.getId(), tags)
				: new BoardTagDao.EnsureResult(tags, false);

		stored.setTitle(fields.title().trim());
		stored.setDescription(cleanDescription(fields.description()));
		if (fields.priority() != null) {
			stored.setPriority(fields.priority());
		}
		stored.setTags(new ArrayList<>(boardTags.names()));
		stored.setColor(color);
		stored.setDueDate(fields.dueDate());
		taskDao.update(stored);
		publishCard(board, stored.getId(), operatorId, boardTags.added());
		log.info("Updated Task entity id={} by operator {}", stored.getId(), operatorId);
		return stored;
	}

	@Override
	public Task assignTask(UUID taskId, UUID userId, UUID operatorId) {
		Task task = getTask(taskId);
		requireOnTask(Access.EDIT, task, operatorId);
		User user = getUserOrThrow(userId);
		Board board = boardOf(task);
		if (board != null) {
			requireCanBeAssigned(board, user.getId());
		}
		task.setUserOwner(user);
		taskDao.update(task);
		publishTask(boardOf(task), taskId, operatorId);
		log.info("Assigned Task id={} to User id={} by operator {}", taskId, userId, operatorId);
		return task;
	}

	@Override
	public Task unassignTask(UUID taskId, UUID operatorId) {
		Task task = getTask(taskId);
		requireOnTask(Access.EDIT, task, operatorId);
		task.setUserOwner(null);
		taskDao.update(task);
		publishTask(boardOf(task), taskId, operatorId);
		log.info("Unassigned Task id={} by operator {}", taskId, operatorId);
		return task;
	}

	@Override
	public Task moveTask(UUID taskId, UUID targetListId, int position, UUID operatorId) {
		Task task = getTask(taskId);
		requireOnTask(Access.EDIT, task, operatorId);
		TaskList targetList = getList(targetListId);
		require(Access.EDIT, targetList.getBoard(), operatorId);

		// card numbers (TASK-1, TASK-2...) are counted per board, so a card stays on its board
		Board currentBoard = boardOf(task);
		if (currentBoard != null && !Objects.equals(currentBoard.getId(), targetList.getBoard().getId())) {
			throw new IllegalArgumentException("A card cannot be moved to a column of another board");
		}

		taskDao.moveTo(taskId, targetListId, position);
		publishMove(targetList.getBoard(), taskId, operatorId);
		Task moved = getTask(taskId);
		log.info("Moved Task id={} to List id={} at position {} by operator {}", taskId, targetListId, moved.getPosition(), operatorId);
		return moved;
	}

	@Override
	public Task reorderTask(UUID taskId, int newPosition, UUID operatorId) {
		if (newPosition < 0) {
			throw new IllegalArgumentException("Position must be non-negative: " + newPosition);
		}
		Task task = getTask(taskId);
		if (task.getTaskListParent() == null) {
			throw new IllegalArgumentException("Task " + taskId + " is not in a column");
		}
		return moveTask(taskId, task.getTaskListParent().getId(), newPosition, operatorId);
	}

	@Override
	public boolean deleteTask(UUID taskId, UUID operatorId) {
		if (taskId == null) return false;
		Optional<Task> taskOpt = findTask(taskId);
		if (taskOpt.isEmpty()) {
			return false;
		}
		requireOnTask(Access.EDIT, taskOpt.get(), operatorId);
		log.info("Deleting Task id={} by operator {}", taskId, operatorId);
		Board board = boardOf(taskOpt.get());
		boolean deleted = taskDao.deleteById(taskId);
		publishTask(board, taskId, operatorId);
		return deleted;
	}

	// ==================== Internal Helpers / Utilities ====================

	@Override
	public boolean isTableOwner(UUID tableId, UUID userId) {
		if (tableId == null || userId == null) return false;
		return getTable(tableId).isOwner(userId);
	}

	private Access accessOf(Board board, UUID userId) {
		if (board == null || userId == null) {
			return Access.NONE;
		}
		if (board.isOwner(userId)) {
			return Access.MANAGE;
		}
		if (board.getTeam() != null) {
			UserTeam membership = userTeamDao.findByUserAndTeam(userId, board.getTeam().getId());
			return membership != null ? Access.of(membership.getRole()) : Access.NONE;
		}
		return Access.NONE;
	}

		private void require(Access needed, Board board, UUID operatorId) {
		if (operatorId == null) {
			throw new SecurityException("Authentication required");
		}
		if (!accessOf(board, operatorId).atLeast(needed)) {
			throw new SecurityException("User " + operatorId + " has no " + needed + " access to table "
					+ (board != null ? board.getId() : "null"));
		}
	}

	private void requireOnTask(Access needed, Task task, UUID operatorId) {
		Board board = boardOf(task);
		if (board != null) {
			require(needed, board, operatorId);
			return;
		}
		// Normally a card sits in a column and the column belongs to a board: the board decides who may touch it.
		// Old rows can hold a card that sits in no column at all (taskListParent == null), so there is no board to ask.
		// For such a card the only person allowed to touch it is the one it is assigned to.
		if (operatorId == null) {
			throw new SecurityException("Authentication required");
		}
		boolean isAssignee = task.getUserOwner() != null && operatorId.equals(task.getUserOwner().getId());
		if (!isAssignee) {
			throw new SecurityException("User " + operatorId + " is not authorized to modify task " + task.getId());
		}
	}

		private void requireCanBeAssigned(Board board, UUID assigneeId) {
		if (!accessOf(board, assigneeId).atLeast(Access.EDIT)) {
			throw new IllegalArgumentException("User " + assigneeId + " cannot edit this board, so cards cannot be assigned to him");
		}
	}

	/** Tells everyone watching the board that its structure changed (columns, name, tags). Called after the change is stored. */
	private void publish(Board board) {
		publish(board, null);
	}

	private void publish(Board board, UUID operatorId) {
		if (board != null) {
			events.publish(board.getId(), BoardChange.board(usernameOf(operatorId)));
		}
	}

	/** Tells everyone watching the board that one card changed, and who changed it. */
	private void publishTask(Board board, UUID taskId, UUID operatorId) {
		if (board != null) {
			events.publish(board.getId(), BoardChange.task(taskId, usernameOf(operatorId)));
		}
	}

	/** A saved card. If it brought new tags to the board, the others must read the whole board to get them. */
	private void publishCard(Board board, UUID taskId, UUID operatorId, boolean boardGotNewTags) {
		if (boardGotNewTags) {
			publish(board, operatorId);
		} else {
			publishTask(board, taskId, operatorId);
		}
	}

	/** A moved card changes the places of the cards around it, so the others reload the board. */
	private void publishMove(Board board, UUID taskId, UUID operatorId) {
		if (board != null) {
			events.publish(board.getId(), BoardChange.move(taskId, usernameOf(operatorId)));
		}
	}

	private String usernameOf(UUID userId) {
		if (userId == null) return null;
		User user = userDao.findById(userId);
		return user != null ? user.getUsername() : null;
	}

	private Board boardOf(Task task) {
		return task.getTaskListParent() != null ? task.getTaskListParent().getBoard() : null;
	}

	private User getUserOrThrow(UUID userId) {
		if (userId == null) {
			throw new IllegalArgumentException("User ID cannot be null");
		}
		User user = userDao.findById(userId);
		if (user == null) {
			throw new NoSuchElementException("User not found with id: " + userId);
		}
		return user;
	}

	/**
	 * The tags as the card will keep them: each one normalized ("bug" -> "#bug"), blanks dropped, the same tag
	 * written twice kept once. Too long tags and too many tags are refused here, not by the database.
	 */
	static List<String> cleanTags(List<String> raw) {
		if (raw == null || raw.isEmpty()) {
			return List.of();
		}
		Map<String, String> unique = new LinkedHashMap<>();
		for (String value : raw) {
			String name = BoardTag.normalize(value);
			if (name == null) {
				continue;
			}
			if (name.length() > BoardTag.MAX_NAME_LENGTH) {
				throw new IllegalArgumentException("A tag must be at most " + BoardTag.MAX_NAME_LENGTH
						+ " characters long, '#' included");
			}
			unique.putIfAbsent(BoardTag.key(name), name);
		}
		if (unique.size() > MAX_TAGS_PER_CARD) {
			throw new IllegalArgumentException("A card can have at most " + MAX_TAGS_PER_CARD + " tags");
		}
		return List.copyOf(unique.values());
	}

	/** "#3B82F6" -> "#3b82f6"; blank = no color. Anything else is refused. */
	static String cleanColor(String raw) {
		if (raw == null || raw.isBlank()) {
			return null;
		}
		String color = raw.trim();
		if (!COLOR.matcher(color).matches()) {
			throw new IllegalArgumentException("Color must be written as #rrggbb, for example #3b82f6");
		}
		return color.toLowerCase(Locale.ROOT);
	}

	private static String cleanDescription(String description) {
		return description != null ? description.trim() : null;
	}

	private String cleanBoardName(String name, String emptyMessage) {
		validateNotBlank(name, emptyMessage);
		String clean = name.trim();
		if (clean.length() > MAX_BOARD_NAME_LENGTH) {
			throw new IllegalArgumentException("Board name must be at most " + MAX_BOARD_NAME_LENGTH + " characters long");
		}
		return clean;
	}

	private void validateNotBlank(String value, String message) {
		if (value == null || value.isBlank()) {
			throw new IllegalArgumentException(message);
		}
	}
}
