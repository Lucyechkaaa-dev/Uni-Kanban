package controllers;

import backend.models.task.Board;
import backend.models.task.Task;
import backend.models.task.TaskComment;
import backend.models.user.User;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * What travels over HTTP. Entities never leave the backend: User holds the password hash,
 * and Board / TaskList / Task point at each other through lazy relations that are closed by then.
 */
public final class ApiDtos {

    private ApiDtos() {
    }

    // ==================== requests ====================

    public record RegisterRequest(String username, String email, String password) {
    }

    public record LoginRequest(String email, String password) {
    }

    /**
     * title is required, the rest may be null. priority is LOW, MEDIUM or HIGH; tags like "#API" (the '#' is added
     * if missing); color like "#3b82f6". An update replaces everything: no assigneeId = nobody, no tags = none.
     */
    public record TaskRequest(String title, String description, String priority, List<String> tags,
                              LocalDate dueDate, UUID assigneeId, String color) {
    }

    /** position = the place in the column, 0 = on top, counted without the moved card; null = to the end. */
    public record MoveRequest(UUID columnId, Integer position) {
    }

    /** A new board of the user; description may be null. */
    public record CreateBoardRequest(String name, String description) {
    }

    public record CommentRequest(String text) {
    }

    // ==================== responses ====================

    public record UserDto(UUID id, String username, String email) {
        public static UserDto of(User user) {
            return new UserDto(user.getId(), user.getUsername(), user.getEmail());
        }
    }

    public record BoardSummary(UUID id, String name, String description) {
        public static BoardSummary of(Board board) {
            return new BoardSummary(board.getId(), board.getName(), board.getDescription());
        }
    }

    /** color = the background of the card ("#3b82f6") or null; commentsCount = how many comments it has. */
    public record TaskDto(UUID id, int number, String title, String description, String priority,
                          List<String> tags, String color, LocalDate dueDate, UUID columnId, int position,
                          UUID assigneeId, String assigneeName, long commentsCount) {
        /** The assignee, the column and the tags must already be loaded (findById and findByBoardId fetch them). */
        public static TaskDto of(Task task, long commentsCount) {
            User assignee = task.getUserOwner();
            return new TaskDto(
                    task.getId(),
                    task.getNumber(),
                    task.getTitle(),
                    task.getDescription(),
                    task.getPriority() != null ? task.getPriority().name() : null,
                    task.getTags() != null ? List.copyOf(task.getTags()) : List.of(),
                    task.getColor(),
                    task.getDueDate(),
                    task.getTaskListParent() != null ? task.getTaskListParent().getId() : null,
                    task.getPosition(),
                    assignee != null ? assignee.getId() : null,
                    assignee != null ? assignee.getUsername() : null,
                    commentsCount);
        }
    }

    public record ColumnDto(UUID id, String name, String color, int position, List<TaskDto> tasks) {
    }

    /**
     * access = NONE, VIEW, EDIT or MANAGE: what the asking user may do on this board. owner = the asking user owns it.
     * tags = the tags the board offers ("#API" ...); members = who has access (cards can be assigned to all but viewers).
     */
    public record BoardDto(UUID id, String name, String description, String access, boolean owner,
                           List<ColumnDto> columns, List<String> tags, List<MemberDto> members) {
    }

    /** authorId and authorName are null when the author's account was deleted. */
    public record CommentDto(UUID id, UUID taskId, UUID authorId, String authorName, String text, Instant createdAt) {
        /** The author must already be loaded (the comment DAO fetches him). */
        public static CommentDto of(TaskComment comment) {
            User author = comment.getAuthor();
            return new CommentDto(
                    comment.getId(),
                    comment.getTask() != null ? comment.getTask().getId() : null,
                    author != null ? author.getId() : null,
                    author != null ? author.getUsername() : null,
                    comment.getText(),
                    comment.getCreatedAt());
        }
    }

    /** A board another user shared with the asking user; role = VIEWER, MEMBER or ADMIN. */
    public record SharedBoardDto(UUID id, String name, String description, String ownerUsername, String role) {
    }

    /** Someone who can see the board. role = OWNER, VIEWER, MEMBER or ADMIN. */
    public record MemberDto(UUID userId, String username, String role) {
    }

    /** What the sharing dialog needs about a user: nothing private (no e-mail). */
    public record UserSearchDto(UUID id, String username) {
    }

    // ==================== sharing requests ====================

    /** role = VIEWER, MEMBER or ADMIN. */
    public record ShareRequest(UUID userId, String role) {
    }

    public record RoleRequest(String role) {
    }

    public record RenameBoardRequest(String name) {
    }

    public record ErrorResponse(String error) {
    }
}
