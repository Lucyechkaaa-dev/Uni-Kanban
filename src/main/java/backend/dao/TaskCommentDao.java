package backend.dao;

import backend.models.task.TaskComment;
import backend.utils.HibernateFactory;
import lombok.extern.log4j.Log4j2;
import org.hibernate.Session;
import org.hibernate.Transaction;
import org.springframework.stereotype.Repository;

import java.util.*;

/** Comments under the cards. */
@Log4j2
@Repository
public class TaskCommentDao {

    /** One comment with its author, its card, the card's column and board (and the board's owner and team) loaded. */
    public TaskComment findById(UUID id) {
        if (id == null) return null;
        try (Session session = HibernateFactory.getSessionFactory().openSession()) {
            return session.createQuery(
                            "select c from TaskComment c left join fetch c.author join fetch c.task t "
                                    + "left join fetch t.taskListParent l left join fetch l.board b "
                                    + "left join fetch b.user left join fetch b.team where c.id = :id", TaskComment.class)
                    .setParameter("id", id)
                    .uniqueResult();
        }
    }

    /** The comments of a card with their authors, oldest first. */
    public List<TaskComment> findByTaskId(UUID taskId) {
        if (taskId == null) return Collections.emptyList();
        try (Session session = HibernateFactory.getSessionFactory().openSession()) {
            return session.createQuery(
                            "select c from TaskComment c left join fetch c.author where c.task.id = :taskId "
                                    + "order by c.createdAt asc, c.id asc", TaskComment.class)
                    .setParameter("taskId", taskId)
                    .list();
        }
    }

    public void save(TaskComment comment) {
        Transaction tx = null;
        try (Session session = HibernateFactory.getSessionFactory().openSession()) {
            tx = session.beginTransaction();
            session.persist(comment);
            tx.commit();
            log.info("Comment saved with id: {}", comment.getId());
        } catch (Exception e) {
            if (tx != null && tx.isActive()) tx.rollback();
            log.error("Comment save failed", e);
            throw e;
        }
    }

    public boolean deleteById(UUID id) {
        if (id == null) return false;
        Transaction tx = null;
        try (Session session = HibernateFactory.getSessionFactory().openSession()) {
            tx = session.beginTransaction();
            TaskComment comment = session.find(TaskComment.class, id);
            if (comment == null) {
                tx.commit();
                return false;
            }
            session.remove(comment);
            tx.commit();
            log.info("Comment deleted with id: {}", id);
            return true;
        } catch (Exception e) {
            if (tx != null && tx.isActive()) tx.rollback();
            log.error("Comment deletion failed for id: {}", id, e);
            throw e;
        }
    }

    public long countByTaskId(UUID taskId) {
        if (taskId == null) return 0;
        try (Session session = HibernateFactory.getSessionFactory().openSession()) {
            Long count = session.createQuery("select count(c) from TaskComment c where c.task.id = :taskId", Long.class)
                    .setParameter("taskId", taskId)
                    .uniqueResult();
            return count == null ? 0 : count;
        }
    }

    /** How many comments each card of the board has; cards without comments are missing from the map. */
    public Map<UUID, Long> countByBoardId(UUID boardId) {
        if (boardId == null) return Collections.emptyMap();
        try (Session session = HibernateFactory.getSessionFactory().openSession()) {
            Map<UUID, Long> counts = new HashMap<>();
            for (Object[] row : session.createQuery(
                            "select t.id, count(c) from TaskComment c join c.task t join t.taskListParent l "
                                    + "where l.board.id = :boardId group by t.id", Object[].class)
                    .setParameter("boardId", boardId)
                    .list()) {
                counts.put((UUID) row[0], ((Number) row[1]).longValue());
            }
            return counts;
        }
    }
}
