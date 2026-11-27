package backend.services;

import java.util.UUID;

/**
 * What changed on a board, sent to everyone watching it.
 *  - kind "task": one card changed (created, edited, assigned, commented or deleted). Clients fetch that card.
 *  - kind "move": a card was moved or reordered; the places of the other cards in its column changed too,
 *    so clients reload the board.
 *  - kind "board": columns, the name, the members or the tags of the board changed. Clients reload the board.
 * actor is the username of who made the change (null when unknown).
 * source is the browser tab the change came from (the X-Client-Id header, see RequestSource), so that tab
 * can skip the echo of its own change; null when unknown.
 */
public record BoardChange(String kind, UUID taskId, String actor, String source) {

    public static final String TASK = "task";
    public static final String MOVE = "move";
    public static final String BOARD = "board";

    public static BoardChange task(UUID taskId, String actor) {
        return new BoardChange(TASK, taskId, actor, null);
    }

    public static BoardChange move(UUID taskId, String actor) {
        return new BoardChange(MOVE, taskId, actor, null);
    }

    public static BoardChange board(String actor) {
        return new BoardChange(BOARD, null, actor, null);
    }

    public BoardChange withSource(String newSource) {
        return new BoardChange(kind, taskId, actor, newSource);
    }
}
