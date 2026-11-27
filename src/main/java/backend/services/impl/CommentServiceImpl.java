package backend.services.impl;

import backend.dao.TaskCommentDao;
import backend.dao.UserDao;
import backend.models.task.Board;
import backend.models.task.Task;
import backend.models.task.TaskComment;
import backend.models.user.User;
import backend.services.Access;
import backend.services.BoardChange;
import backend.services.BoardEvents;
import backend.services.CommentService;
import backend.services.TaskService;
import lombok.RequiredArgsConstructor;
import lombok.extern.log4j.Log4j2;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.UUID;

@Log4j2
@Service
@RequiredArgsConstructor(onConstructor_ = @Autowired)
public class CommentServiceImpl implements CommentService {

    private final TaskCommentDao commentDao;
    private final TaskService taskService;
    private final UserDao userDao;
    private final BoardEvents events;

    @Override
    public List<TaskComment> findByTask(UUID taskId, UUID operatorId) {
        visibleBoardOf(taskId, operatorId);
        return commentDao.findByTaskId(taskId);
    }

    @Override
    public TaskComment add(UUID taskId, String text, UUID operatorId) {
        String clean = text != null ? text.strip() : "";
        if (clean.isEmpty()) {
            throw new IllegalArgumentException("Comment cannot be empty");
        }
        if (clean.length() > TaskComment.MAX_TEXT_LENGTH) {
            throw new IllegalArgumentException("Comment must be at most " + TaskComment.MAX_TEXT_LENGTH + " characters long");
        }
        Task task = taskService.findTask(taskId).orElseThrow(() -> notFound(taskId));
        Board board = boardOf(task);
        Access access = accessTo(board, taskId, operatorId);
        if (!access.atLeast(Access.EDIT)) {
            throw new SecurityException("User " + operatorId + " cannot comment on board " + board.getId());
        }
        User author = userDao.findById(operatorId);
        if (author == null) {
            throw new SecurityException("Authentication required");
        }

        TaskComment comment = new TaskComment(task, author, clean);
        commentDao.save(comment);
        events.publish(board.getId(), BoardChange.task(taskId, author.getUsername()));
        log.info("User {} commented on task {}", operatorId, taskId);
        return comment;
    }

    @Override
    public void delete(UUID commentId, UUID operatorId) {
        TaskComment comment = commentDao.findById(commentId);
        if (comment == null) {
            throw new NoSuchElementException("Comment not found with id: " + commentId);
        }
        Task task = comment.getTask();
        Board board = boardOf(task);
        Access access = board != null && operatorId != null ? taskService.accessLevel(board.getId(), operatorId) : Access.NONE;
        if (access == Access.NONE) {
            throw new NoSuchElementException("Comment not found with id: " + commentId);
        }
        boolean isAuthor = comment.getAuthor() != null && comment.getAuthor().getId().equals(operatorId);
        if (!isAuthor && !access.atLeast(Access.MANAGE)) {
            throw new SecurityException("User " + operatorId + " cannot delete comment " + commentId);
        }

        commentDao.deleteById(commentId);
        User operator = userDao.findById(operatorId);
        events.publish(board.getId(), BoardChange.task(task.getId(), operator != null ? operator.getUsername() : null));
        log.info("User {} deleted comment {} of task {}", operatorId, commentId, task.getId());
    }

    @Override
    public long countByTask(UUID taskId) {
        return commentDao.countByTaskId(taskId);
    }

    @Override
    public Map<UUID, Long> countByBoard(UUID boardId) {
        return commentDao.countByBoardId(boardId);
    }

    /** The board of the card, if the user may see it; otherwise the card does not exist for him. */
    private Board visibleBoardOf(UUID taskId, UUID operatorId) {
        Task task = taskService.findTask(taskId).orElseThrow(() -> notFound(taskId));
        Board board = boardOf(task);
        accessTo(board, taskId, operatorId);
        return board;
    }

    private Access accessTo(Board board, UUID taskId, UUID operatorId) {
        if (operatorId == null) {
            throw new SecurityException("Authentication required");
        }
        Access access = board != null ? taskService.accessLevel(board.getId(), operatorId) : Access.NONE;
        if (access == Access.NONE) {
            throw notFound(taskId);
        }
        return access;
    }

    private static Board boardOf(Task task) {
        return task.getTaskListParent() != null ? task.getTaskListParent().getBoard() : null;
    }

    private static NoSuchElementException notFound(UUID taskId) {
        return new NoSuchElementException("Task not found with id: " + taskId);
    }
}
