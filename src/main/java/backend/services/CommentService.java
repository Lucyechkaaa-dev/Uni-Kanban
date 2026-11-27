package backend.services;

import backend.models.task.TaskComment;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Comments under the cards. Who may do what follows the board: everybody who sees the board reads the comments,
 * editors (and above) write them; the author deletes his own comment, owners and admins delete any.
 * A card the user cannot see is "not found" (NoSuchElementException), never "forbidden".
 */
public interface CommentService {

    /** Oldest first. */
    List<TaskComment> findByTask(UUID taskId, UUID operatorId);

    TaskComment add(UUID taskId, String text, UUID operatorId);

    void delete(UUID commentId, UUID operatorId);

    long countByTask(UUID taskId);

    /** card id -> number of comments; cards without comments are missing. */
    Map<UUID, Long> countByBoard(UUID boardId);
}
