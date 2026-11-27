package backend.services;

import backend.models.task.Board;
import backend.models.task.BoardTag;
import backend.models.task.Task;
import backend.models.task.TaskList;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TaskService {

    // ==================== Task Table Operations ====================

    /** A new board of the user with the four default columns. */
    Board createTable(String name, UUID userId);

    /** The same, with a description (may be null). */
    Board createBoard(String name, String description, UUID userId);

    Optional<Board> findTable(UUID id);

    Board getTable(UUID id);

    List<Board> findTablesByUser(UUID userId);

    List<Board> findAllTables();

    Board renameTable(UUID tableId, String newName, UUID operatorId);

    boolean deleteTable(UUID tableId, UUID operatorId);

    // ==================== Access ====================

    /** What the user may do on the board: NONE, VIEW, EDIT or MANAGE. Sharing is handled by BoardSharingService. */
    Access accessLevel(UUID tableId, UUID userId);

    // ==================== Tags of a board ====================

    /** The tags the board offers, in alphabetical order. A card form adds new ones when the card is saved. */
    List<BoardTag> findTags(UUID boardId);

    /** Deletes the tag from the board and from all its cards. Needs EDIT. false = the board has no such tag. */
    boolean deleteTag(UUID boardId, String name, UUID operatorId);

    // ==================== Task List Operations ====================

    TaskList createList(String name, UUID tableId, UUID operatorId);

    Optional<TaskList> findList(UUID id);

    TaskList getList(UUID id);

    List<TaskList> findListsByTable(UUID tableId);

    TaskList renameList(UUID listId, String newName, UUID operatorId);

    boolean deleteList(UUID listId, UUID operatorId);

    // ==================== Task Operations ====================

    Task createTask(String title, String description, UUID assigneeId, UUID listId, UUID operatorId);

    /** A card with everything the form has (see TaskFields). New tags are added to the board's tags. */
    Task createTask(TaskFields fields, UUID listId, UUID operatorId);

    Optional<Task> findTask(UUID id);

    Task getTask(UUID id);

    List<Task> findTasksByList(UUID listId);

    /** Every card of the board with its assignee and tags loaded, ordered by position: for the board screen. */
    List<Task> findTasksByTable(UUID tableId);

    List<Task> findTasksByUser(UUID userId);

    List<Task> searchTasks(String query);

    List<Task> findAllTasks();

    Task updateTask(UUID id, String newTitle, String newDescription, UUID operatorId);

    /**
     * Replaces everything the form sets (see TaskFields), including the assignee and the tags; column and board
     * cannot be changed here. New tags are added to the board's tags.
     */
    Task updateTask(UUID id, TaskFields fields, UUID operatorId);

    Task assignTask(UUID taskId, UUID userId, UUID operatorId);

    Task unassignTask(UUID taskId, UUID operatorId);

    /**
     * Puts the card at a place of a column of its own board: position 0 = on top, counted without the card;
     * -1 (or past the end) = at the end. The cards of that column are numbered again in the new order.
     */
    Task moveTask(UUID taskId, UUID targetListId, int position, UUID operatorId);

    /** A new place in the card's own column (see moveTask). */
    Task reorderTask(UUID taskId, int newPosition, UUID operatorId);

    boolean deleteTask(UUID taskId, UUID operatorId);

    // ==================== Internal Helpers / Utilities ====================

    boolean isTableOwner(UUID tableId, UUID userId);
}
