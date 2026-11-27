package backend.dao;

import backend.models.task.Board;
import backend.models.task.BoardTag;
import backend.models.task.Task;
import backend.utils.HibernateFactory;
import jakarta.persistence.PersistenceException;
import lombok.extern.log4j.Log4j2;
import org.hibernate.Session;
import org.hibernate.Transaction;
import org.springframework.stereotype.Repository;

import java.util.*;

/** The tags of each board (see BoardTag). */
@Log4j2
@Repository
public class BoardTagDao {

    /** A board offers at most this many tags. */
    public static final int MAX_TAGS_PER_BOARD = 200;

    /**
     * What {@link #ensure} did: the names as the board spells them, and whether the board got new tags.
     */
    public record EnsureResult(List<String> names, boolean added) {
    }

    /** The tags of a board in alphabetical order (letter case ignored). */
    public List<BoardTag> findByBoardId(UUID boardId) {
        if (boardId == null) return Collections.emptyList();
        try (Session session = HibernateFactory.getSessionFactory().openSession()) {
            return session.createQuery(
                            "from BoardTag t where t.board.id = :boardId order by lower(t.name) asc, t.name asc", BoardTag.class)
                    .setParameter("boardId", boardId)
                    .list();
        }
    }

    /**
     * Adds to the board the tags it does not have yet and returns all the names as the board spells them:
     * if the board has "#API", the name "#api" comes back as "#API". The names must already be normalized
     * and free of duplicates (TaskServiceImpl does that).
     */
    public EnsureResult ensure(UUID boardId, List<String> names) {
        if (boardId == null || names == null || names.isEmpty()) {
            return new EnsureResult(names == null ? List.of() : List.copyOf(names), false);
        }
        try {
            return ensureOnce(boardId, names);
        } catch (PersistenceException e) {
            // two cards with the same new tag saved at the same moment: the other one won, read again
            log.info("A tag of board {} was added concurrently, reading the tags again", boardId);
            return ensureOnce(boardId, names);
        }
    }

    private EnsureResult ensureOnce(UUID boardId, List<String> names) {
        Transaction tx = null;
        try (Session session = HibernateFactory.getSessionFactory().openSession()) {
            tx = session.beginTransaction();
            Map<String, String> known = new HashMap<>(); // key -> the name as stored
            for (BoardTag tag : session.createQuery("from BoardTag t where t.board.id = :boardId", BoardTag.class)
                    .setParameter("boardId", boardId)
                    .list()) {
                known.putIfAbsent(BoardTag.key(tag.getName()), tag.getName());
            }

            Board board = session.getReference(Board.class, boardId);
            List<String> result = new ArrayList<>(names.size());
            boolean added = false;
            for (String name : names) {
                String stored = known.get(BoardTag.key(name));
                if (stored == null) {
                    if (known.size() >= MAX_TAGS_PER_BOARD) {
                        throw new IllegalArgumentException("A board can have at most " + MAX_TAGS_PER_BOARD + " tags");
                    }
                    session.persist(new BoardTag(name, board));
                    known.put(BoardTag.key(name), name);
                    stored = name;
                    added = true;
                }
                result.add(stored);
            }
            session.flush();
            tx.commit();
            if (added) log.info("Board {} got new tags, now has {}", boardId, known.size());
            return new EnsureResult(List.copyOf(result), added);
        } catch (RuntimeException e) {
            if (tx != null && tx.isActive()) tx.rollback();
            throw e;
        }
    }

    /**
     * Deletes the tag from the board and takes it off every card of the board, in one transaction.
     * false = the board has no such tag.
     */
    public boolean delete(UUID boardId, String name) {
        if (boardId == null || name == null) return false;
        Transaction tx = null;
        try (Session session = HibernateFactory.getSessionFactory().openSession()) {
            tx = session.beginTransaction();
            List<BoardTag> found = session.createQuery(
                            "from BoardTag t where t.board.id = :boardId and lower(t.name) = lower(:name)", BoardTag.class)
                    .setParameter("boardId", boardId)
                    .setParameter("name", name)
                    .list();
            if (found.isEmpty()) {
                tx.commit();
                return false;
            }
            List<Task> cards = session.createQuery(
                            "select distinct t from Task t join t.taskListParent l join t.tags tg "
                                    + "where l.board.id = :boardId and lower(tg) = lower(:name)", Task.class)
                    .setParameter("boardId", boardId)
                    .setParameter("name", name)
                    .list();
            for (Task card : cards) {
                card.getTags().removeIf(tag -> tag.equalsIgnoreCase(name));
            }
            found.forEach(session::remove);
            tx.commit();
            log.info("Deleted tag '{}' from board {} and from {} cards", name, boardId, cards.size());
            return true;
        } catch (RuntimeException e) {
            if (tx != null && tx.isActive()) tx.rollback();
            log.error("Deleting tag '{}' of board {} failed", name, boardId, e);
            throw e;
        }
    }
}
