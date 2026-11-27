package controllers;

import backend.models.task.Priority;
import backend.models.task.Task;
import backend.security.AuthInterceptor;
import backend.services.Access;
import backend.services.CommentService;
import backend.services.TaskFields;
import backend.services.TaskService;
import controllers.ApiDtos.MoveRequest;
import controllers.ApiDtos.TaskDto;
import controllers.ApiDtos.TaskRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.UUID;

/** Cards. The access checks (EDIT on the board) are done by TaskService; a refusal becomes 403. */
@RestController
@RequestMapping("/api")
public class TaskController {

    private final TaskService tasks;
    private final CommentService comments;

    public TaskController(TaskService tasks, CommentService comments) {
        this.tasks = tasks;
        this.comments = comments;
    }

    /** One card as it is stored now, for a live update. A card the user cannot see, or that is gone, is 404. */
    @GetMapping("/tasks/{id}")
    public TaskDto get(@PathVariable("id") UUID id,
                       @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        Task task = tasks.findTask(id).orElseThrow(() -> new NoSuchElementException("Task not found with id: " + id));
        if (task.getTaskListParent() == null || task.getTaskListParent().getBoard() == null) {
            throw new NoSuchElementException("Task not found with id: " + id);
        }
        UUID boardId = task.getTaskListParent().getBoard().getId();
        if (tasks.accessLevel(boardId, userId) == Access.NONE) {
            throw new NoSuchElementException("Task not found with id: " + id);
        }
        return dto(task);
    }

    @PostMapping("/columns/{columnId}/tasks")
    @ResponseStatus(HttpStatus.CREATED)
    public TaskDto create(@PathVariable("columnId") UUID columnId,
                          @RequestBody TaskRequest body,
                          @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        return TaskDto.of(tasks.createTask(fields(body), columnId, userId), 0);
    }

    /**
     * Replaces title, description, priority, tags, color, due date and assignee (no assigneeId = nobody).
     * The column is changed by /move, not here.
     */
    @PutMapping("/tasks/{id}")
    public TaskDto update(@PathVariable("id") UUID id,
                          @RequestBody TaskRequest body,
                          @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        return dto(tasks.updateTask(id, fields(body), userId));
    }

    /** To another column or to another place in the same column (see MoveRequest). */
    @PutMapping("/tasks/{id}/move")
    public TaskDto move(@PathVariable("id") UUID id,
                        @RequestBody MoveRequest body,
                        @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        int position = body.position() != null ? body.position() : -1; // -1 = to the end of the column
        return dto(tasks.moveTask(id, body.columnId(), position, userId));
    }

    @DeleteMapping("/tasks/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") UUID id,
                       @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        if (!tasks.deleteTask(id, userId)) {
            throw new NoSuchElementException("Task not found with id: " + id);
        }
    }

    private TaskDto dto(Task task) {
        return TaskDto.of(task, comments.countByTask(task.getId()));
    }

    private static TaskFields fields(TaskRequest body) {
        return new TaskFields(body.title(), body.description(), parsePriority(body.priority()), body.tags(),
                body.dueDate(), body.assigneeId(), body.color());
    }

    private static Priority parsePriority(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return Priority.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Unknown priority '" + value + "', use LOW, MEDIUM or HIGH");
        }
    }
}
