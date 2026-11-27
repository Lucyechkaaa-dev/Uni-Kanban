package backend.dao;

import backend.models.task.Board;
import backend.models.task.BoardTag;
import backend.models.task.Task;
import backend.utils.HibernateFactory;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import lombok.extern.log4j.Log4j2;
import org.hibernate.Session;
import org.hibernate.Transaction;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * A card used to have one tag (the column tasks.tag); now it has a list of tags (task_tags) and every board
 * keeps its own tags (board_tags). This moves the old values over: the tag goes into the card's list and into
 * the tags of its board, and the old column is emptied. Runs at every start (CompileLauncher); once nothing
 * is left in the old column it reads nothing and changes nothing.
 */
@Log4j2
@NoArgsConstructor(access = AccessLevel.PRIVATE)
public final class LegacyTagMigration {

    /** Returns how many cards were moved over. */
    public static int run() {
        Transaction tx = null;
        try (Session session = HibernateFactory.getSessionFactory().openSession()) {
            tx = session.beginTransaction();
            List<Task> cards = session.createQuery(
                            "select t from Task t left join fetch t.taskListParent l left join fetch l.board "
                                    + "where t.legacyTag is not null", Task.class)
                    .list();

            Map<UUID, Map<String, String>> tagsByBoard = new HashMap<>(); // board -> key -> the name as stored
            for (Task card : cards) {
                String name = BoardTag.normalize(card.getLegacyTag());
                card.setLegacyTag(null);
                if (name == null) {
                    continue;
                }
                if (name.length() > BoardTag.MAX_NAME_LENGTH) {
                    name = name.substring(0, BoardTag.MAX_NAME_LENGTH);
                }

                Board board = card.getTaskListParent() != null ? card.getTaskListParent().getBoard() : null;
                if (board != null) {
                    Map<String, String> known = tagsByBoard.computeIfAbsent(board.getId(), id -> tagsOf(session, id));
                    String stored = known.get(BoardTag.key(name));
                    if (stored == null) {
                        session.persist(new BoardTag(name, board));
                        known.put(BoardTag.key(name), name);
                        stored = name;
                    }
                    name = stored;
                }
                String finalName = name;
                if (card.getTags().stream().noneMatch(finalName::equalsIgnoreCase)) {
                    card.getTags().add(finalName);
                }
            }
            tx.commit();
            if (!cards.isEmpty()) {
                log.info("Moved the old single tag of {} cards into their tag lists", cards.size());
            }
            return cards.size();
        } catch (RuntimeException e) {
            if (tx != null && tx.isActive()) tx.rollback();
            log.error("Moving the old card tags failed; they stay where they are", e);
            throw e;
        }
    }

    private static Map<String, String> tagsOf(Session session, UUID boardId) {
        Map<String, String> known = new HashMap<>();
        for (BoardTag tag : session.createQuery("from BoardTag t where t.board.id = :boardId", BoardTag.class)
                .setParameter("boardId", boardId)
                .list()) {
            known.putIfAbsent(BoardTag.key(tag.getName()), tag.getName());
        }
        return known;
    }
}
