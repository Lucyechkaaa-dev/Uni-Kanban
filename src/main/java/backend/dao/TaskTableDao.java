package backend.dao;

import backend.models.task.Board;
import backend.utils.HibernateFactory;
import lombok.extern.log4j.Log4j2;
import org.hibernate.Session;
import org.hibernate.Transaction;
import org.springframework.stereotype.Repository;

import java.util.Collections;
import java.util.List;
import java.util.UUID;

@Log4j2
@Repository
public class TaskTableDao {

	public Board findById(UUID id) {
		if (id == null) return null;
		log.info("Search task table for id {}", id);
		try (Session session = HibernateFactory.getSessionFactory().openSession()) {
			Board table = session.createQuery(
							"select distinct b from Board b left join fetch b.user left join fetch b.team "
									+ "where b.id = :id", Board.class)
					.setParameter("id", id)
					.uniqueResult();
			if (table != null) {
				log.info("TaskTable found: id={}, name={}", table.getId(), table.getName());
				return table;
			}
			log.info("TaskTable with id {} not found", id);
			return null;
		}
	}

	public void save(Board table) {
		Transaction tx = null;
		try (Session session = HibernateFactory.getSessionFactory().openSession()) {
			tx = session.beginTransaction();
			session.persist(table);
			tx.commit();
			log.info("TaskTable saved with id: {}", table.getId());
		} catch (Exception e) {
			if (tx != null && tx.isActive()) tx.rollback();
			log.error("TaskTable save failed: {}", table, e);
			throw e;
		}
	}

	public void update(Board table) {
		Transaction tx = null;
		try (Session session = HibernateFactory.getSessionFactory().openSession()) {
			tx = session.beginTransaction();
			session.merge(table);
			tx.commit();
			log.info("TaskTable updated with id: {}", table.getId());
		} catch (Exception e) {
			if (tx != null && tx.isActive()) tx.rollback();
			log.error("TaskTable update failed: {}", table, e);
			throw e;
		}
	}

	public void delete(Board table) {
		Transaction tx = null;
		try (Session session = HibernateFactory.getSessionFactory().openSession()) {
			tx = session.beginTransaction();
			session.remove(session.contains(table) ? table : session.merge(table));
			tx.commit();
			log.info("TaskTable deleted with id: {}", table.getId());
		} catch (Exception e) {
			if (tx != null && tx.isActive()) tx.rollback();
			log.error("TaskTable deletion failed: {}", table, e);
			throw e;
		}
	}

	public boolean deleteById(UUID id) {
		if (id == null) return false;
		log.info("Delete task table for id {}", id);
		Transaction tx = null;
		try (Session session = HibernateFactory.getSessionFactory().openSession()) {
			tx = session.beginTransaction();
			Board table = session.find(Board.class, id);
			if (table != null) {
				session.remove(table);
				tx.commit();
				log.info("TaskTable deleted with id: {}", id);
				return true;
			}
			tx.commit();
			log.info("TaskTable with id {} not found for deletion", id);
			return false;
		} catch (Exception e) {
			if (tx != null && tx.isActive()) tx.rollback();
			log.error("TaskTable deletion failed for id: {}", id, e);
			throw e;
		}
	}

	public List<Board> findAll() {
		try (Session session = HibernateFactory.getSessionFactory().openSession()) {
			return session.createQuery("select distinct b from Board b", Board.class).list();
		}
	}

	/** The boards the user owns, by name (the list in the left panel keeps its order). */
	public List<Board> findByUserId(UUID userId) {
		if (userId == null) return Collections.emptyList();
		try (Session session = HibernateFactory.getSessionFactory().openSession()) {
			return session.createQuery(
							"select b from Board b where b.user.id = :userId order by lower(b.name) asc, b.id asc", Board.class)
					.setParameter("userId", userId)
					.list();
		}
	}
}
