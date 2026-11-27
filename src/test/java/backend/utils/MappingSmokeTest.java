package backend.utils;

import backend.dao.BoardTagDao;
import backend.dao.LegacyTagMigration;
import backend.dao.TaskCommentDao;
import backend.dao.TaskDao;
import backend.dao.TaskListDao;
import backend.dao.TaskTableDao;
import backend.dao.TeamDao;
import backend.dao.UserDao;
import backend.dao.UserTeamDao;
import backend.models.task.Board;
import backend.models.task.BoardTag;
import backend.models.task.Priority;
import backend.models.task.Task;
import backend.models.task.TaskComment;
import backend.models.task.TaskList;
import backend.models.team.TeamRole;
import backend.models.user.User;
import backend.services.CommentService;
import backend.services.TaskFields;
import backend.services.TaskService;
import backend.services.impl.CommentServiceImpl;
import backend.services.impl.TaskServiceImpl;
import jakarta.persistence.metamodel.EntityType;
import org.hibernate.SessionFactory;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

class MappingSmokeTest {

    private static SessionFactory sessionFactory;

    @BeforeAll
    static void startDatabase() {
        Configuration cfg = new Configuration().configure("hibernate.cfg.xml");
        cfg.setProperty("hibernate.connection.driver_class", "org.h2.Driver");
        cfg.setProperty("hibernate.connection.url", "jdbc:h2:mem:kanban_test;DB_CLOSE_DELAY=-1");
        cfg.setProperty("hibernate.connection.username", "sa");
        cfg.setProperty("hibernate.connection.password", "");
        cfg.getProperties().remove("hibernate.default_schema");
        cfg.setProperty("hibernate.hbm2ddl.auto", "create-drop");
        cfg.setProperty("hibernate.show_sql", "false");
        cfg.setProperty("hibernate.format_sql", "false");
        cfg.setProperty("hibernate.highlight_sql", "false");
        sessionFactory = cfg.buildSessionFactory();
        HibernateFactory.setSessionFactoryForTest(sessionFactory);
    }

    @AfterAll
    static void stopDatabase() {
        HibernateFactory.setSessionFactoryForTest(null);
        if (sessionFactory != null) sessionFactory.close();
    }

    private static User newUser(String prefix) {
        User user = new User(prefix + "-" + UUID.randomUUID(), "secret123");
        new UserDao().save(user);
        return user;
    }

    /** A board with the four default columns, saved. */
    private static Board newBoard(User owner) {
        Board board = new Board("Main", owner);
        board.addDefaultColumns();
        new TaskTableDao().save(board);
        return board;
    }

    /** Services are container singletons; tests wire the same constructor Spring uses. */
    private static TaskService newTaskService() {
        return new TaskServiceImpl(new TaskDao(), new TaskListDao(), new TaskTableDao(),
                new UserDao(), new UserTeamDao(), new BoardTagDao(), new backend.services.BoardEvents());
    }

    private static CommentService newCommentService() {
        return new CommentServiceImpl(new TaskCommentDao(), newTaskService(), new UserDao(),
                new backend.services.BoardEvents());
    }

    /** Only the title, the rest empty: what the card form sends when nothing else is filled in. */
    private static TaskFields titled(String title) {
        return new TaskFields(title, null, null, null, null, null, null);
    }

    private static List<String> titlesOf(UUID listId) {
        return new TaskDao().findByTaskListId(listId).stream().map(Task::getTitle).toList();
    }

    @Test
    @DisplayName("All nine entities are registered in hibernate.cfg.xml")
    void allEntitiesAreMapped() {
        Set<String> names = sessionFactory.getMetamodel().getEntities().stream()
                .map(EntityType::getName)
                .collect(Collectors.toSet());
        assertEquals(Set.of("User", "Task", "Board", "TaskList", "Team", "UserTeam", "AuthSession",
                "BoardTag", "TaskComment"), names);
    }

    @Test
    @DisplayName("Every DAO query is valid HQL for the current mapping")
    void everyDaoQueryParses() {
        UUID id = UUID.randomUUID();
        UserDao users = new UserDao();
        TaskTableDao boards = new TaskTableDao();
        TaskListDao lists = new TaskListDao();
        TaskDao tasks = new TaskDao();

        assertDoesNotThrow(() -> {
            users.findByUsername("nobody");
            users.findByEmail("nobody@mail.test");
            users.findById(id);
            users.searchByUsername("no");
            boards.findById(id);
            boards.findAll();
            boards.findByUserId(id);
            lists.findById(id);
            lists.findAll();
            lists.findByTableId(id);
            lists.nextPositionInBoard(id);
            tasks.findById(id);
            tasks.findAll();
            tasks.findByUserId(id);
            tasks.findByTaskListId(id);
            tasks.searchByTitle("x");
            tasks.nextPositionInList(id);
            tasks.findByBoardId(id);
            new BoardTagDao().findByBoardId(id);
            new BoardTagDao().delete(id, "#x");
            new TaskCommentDao().findById(id);
            new TaskCommentDao().findByTaskId(id);
            new TaskCommentDao().countByTaskId(id);
            new TaskCommentDao().countByBoardId(id);
            LegacyTagMigration.run();
            new TeamDao().findById(id);
            new TeamDao().findByName("x");
            new TeamDao().searchByName("x");
            new TeamDao().findAll();
            UserTeamDao userTeams = new UserTeamDao();
            userTeams.findById(id);
            userTeams.findByUserAndTeam(id, id);
            userTeams.findByUserId(id);
            userTeams.findByTeamId(id);
            userTeams.findByTeamIdAndRole(id, TeamRole.MEMBER);
            userTeams.findAll();
        });
    }

    @Test
    @DisplayName("A board is saved with four ordered columns, and the card gets number, position and priority")
    void boardColumnsAndCardRoundTrip() {
        User owner = newUser("owner");
        Board board = newBoard(owner);

        List<TaskList> lists = new TaskListDao().findByTableId(board.getId());
        assertEquals(List.of("To-do", "In progress", "In review", "Done"),
                lists.stream().map(TaskList::getName).toList());
        assertEquals(List.of(0, 1, 2, 3), lists.stream().map(TaskList::getPosition).toList());
        assertEquals("#94a3b8", lists.get(0).getColor());

        TaskService service = newTaskService();
        Task first = service.createTask("first", "details", owner.getId(), lists.get(0).getId(), owner.getId());
        Task second = service.createTask("second", null, owner.getId(), lists.get(0).getId(), owner.getId());

        assertEquals(1, first.getNumber());
        assertEquals(2, second.getNumber());
        assertEquals(0, first.getPosition());
        assertEquals(1, second.getPosition());
        assertEquals(Priority.MEDIUM, first.getPriority());

        Task stored = new TaskDao().findById(first.getId());
        assertEquals(1, stored.getNumber());
        assertEquals(lists.get(0).getId(), stored.getTaskListParent().getId());
    }

    @Test
    @DisplayName("Permission checks work with a real operator id (no lazy loading errors)")
    void ownerOperationsDoNotFailOnLazyLoading() {
        User owner = newUser("owner");
        Board board = newBoard(owner);
        List<TaskList> lists = new TaskListDao().findByTableId(board.getId());
        TaskService service = newTaskService();

        Task task = service.createTask("card", null, owner.getId(), lists.get(0).getId(), owner.getId());;

        Task moved = service.moveTask(task.getId(), lists.get(1).getId(), -1, owner.getId());
        assertEquals(0, moved.getPosition());
        assertEquals(lists.get(1).getId(), moved.getTaskListParent().getId());

        assertDoesNotThrow(() -> service.renameList(lists.get(0).getId(), "Backlog", owner.getId()));
        assertDoesNotThrow(() -> service.updateTask(task.getId(), "card!", "text", owner.getId()));
        assertThrows(SecurityException.class,
                () -> service.updateTask(task.getId(), "hack", null, UUID.randomUUID()));
    }

    @Test
    @DisplayName("Priority, tags, color, assignee and due date are stored; new tags join the board's tags")
    void newCardFieldsArePersisted() {
        User owner = newUser("owner");
        Board board = newBoard(owner);
        List<TaskList> lists = new TaskListDao().findByTableId(board.getId());
        TaskService service = newTaskService();

        Task task = service.createTask("card", null, owner.getId(), lists.get(0).getId(), owner.getId());
        service.updateTask(task.getId(), new TaskFields("card", null, Priority.HIGH, List.of("Frontend", " #api ", "#API"),
                LocalDate.of(2026, 11, 5), null, "#3B82F6"), owner.getId());

        Task stored = new TaskDao().findById(task.getId());
        assertEquals(Priority.HIGH, stored.getPriority());
        assertEquals(List.of("#Frontend", "#api"), stored.getTags(), "normalized, the same tag kept once");
        assertEquals("#3b82f6", stored.getColor());
        assertNull(stored.getUserOwner(), "no assignee in the form = nobody");
        assertEquals(LocalDate.of(2026, 11, 5), stored.getDueDate());
        assertEquals(List.of("#api", "#Frontend"),
                new BoardTagDao().findByBoardId(board.getId()).stream().map(BoardTag::getName).toList());

        // the board already has "#api": another card typing "#API" gets the board's spelling
        Task other = service.createTask(new TaskFields("other", null, null, List.of("#API"), null, null, null),
                lists.get(0).getId(), owner.getId());
        assertEquals(List.of("#api"), other.getTags());
        assertEquals(2, new BoardTagDao().findByBoardId(board.getId()).size());
    }

    @Test
    @DisplayName("Bad tags and colors are refused before anything is stored")
    void badTagsAndColorsAreRefused() {
        User owner = newUser("owner");
        Board board = newBoard(owner);
        UUID column = new TaskListDao().findByTableId(board.getId()).get(0).getId();
        TaskService service = newTaskService();

        String longTag = "#" + "x".repeat(BoardTag.MAX_NAME_LENGTH);
        assertThrows(IllegalArgumentException.class, () -> service.createTask(
                new TaskFields("t", null, null, List.of(longTag), null, null, null), column, owner.getId()));
        List<String> eleven = java.util.stream.IntStream.range(0, 11).mapToObj(i -> "#t" + i).toList();
        assertThrows(IllegalArgumentException.class, () -> service.createTask(
                new TaskFields("t", null, null, eleven, null, null, null), column, owner.getId()));
        assertThrows(IllegalArgumentException.class, () -> service.createTask(
                new TaskFields("t", null, null, null, null, null, "red"), column, owner.getId()));
        assertTrue(new TaskDao().findByTaskListId(column).isEmpty());
        assertTrue(new BoardTagDao().findByBoardId(board.getId()).isEmpty());
    }

    @Test
    @DisplayName("Deleting a tag of the board takes it off its cards, and only on that board")
    void deletingABoardTagRemovesItFromCards() {
        User owner = newUser("owner");
        Board board = newBoard(owner);
        Board otherBoard = newBoard(owner);
        UUID column = new TaskListDao().findByTableId(board.getId()).get(0).getId();
        UUID otherColumn = new TaskListDao().findByTableId(otherBoard.getId()).get(0).getId();
        TaskService service = newTaskService();

        Task card = service.createTask(new TaskFields("a", null, null, List.of("#Bug", "#UI"), null, null, null),
                column, owner.getId());
        Task elsewhere = service.createTask(new TaskFields("b", null, null, List.of("#Bug"), null, null, null),
                otherColumn, owner.getId());

        assertTrue(service.deleteTag(board.getId(), "#bug", owner.getId()), "letter case does not matter");
        assertEquals(List.of("#UI"), new TaskDao().findById(card.getId()).getTags());
        assertEquals(List.of("#UI"), service.findTags(board.getId()).stream().map(BoardTag::getName).toList());
        assertEquals(List.of("#Bug"), new TaskDao().findById(elsewhere.getId()).getTags());
        assertFalse(service.deleteTag(board.getId(), "#Bug", owner.getId()), "already gone");
        assertThrows(SecurityException.class, () -> service.deleteTag(otherBoard.getId(), "#Bug", UUID.randomUUID()));
    }

    @Test
    @DisplayName("Moving a card renumbers its column, so the stored order is the order the user sees")
    void moveAndReorderKeepTheVisibleOrder() {
        User owner = newUser("owner");
        Board board = newBoard(owner);
        List<TaskList> lists = new TaskListDao().findByTableId(board.getId());
        UUID todo = lists.get(0).getId();
        UUID done = lists.get(3).getId();
        TaskService service = newTaskService();

        Task a = service.createTask(titled("A"), todo, owner.getId());
        Task b = service.createTask(titled("B"), todo, owner.getId());
        Task c = service.createTask(titled("C"), todo, owner.getId());

        service.moveTask(c.getId(), todo, 0, owner.getId());           // up, within the column
        assertEquals(List.of("C", "A", "B"), titlesOf(todo));
        service.reorderTask(c.getId(), 2, owner.getId());              // down to the bottom
        assertEquals(List.of("A", "B", "C"), titlesOf(todo));
        service.moveTask(b.getId(), done, -1, owner.getId());          // to another column, at the end
        Task moved = service.moveTask(a.getId(), done, 0, owner.getId()); // to another column, on top
        assertEquals(List.of("C"), titlesOf(todo));
        assertEquals(List.of("A", "B"), titlesOf(done));
        assertEquals(0, moved.getPosition());
        assertEquals(done, moved.getTaskListParent().getId());
        assertEquals(List.of(0, 1), new TaskDao().findByTaskListId(done).stream().map(Task::getPosition).toList());
        service.moveTask(b.getId(), done, 99, owner.getId());          // past the end = the last place
        assertEquals(List.of("A", "B"), titlesOf(done));
    }

    @Test
    @DisplayName("Comments: editors write, viewers and strangers do not; author or manager deletes; counted per card")
    void commentsFollowTheBoardAccess() {
        User owner = newUser("owner");
        User viewer = newUser("viewer");
        User editor = newUser("editor");
        Board board = newBoard(owner);
        UUID column = new TaskListDao().findByTableId(board.getId()).get(0).getId();
        backend.services.TeamService teams = new backend.services.impl.TeamServiceImpl(
                new backend.dao.TeamDao(), new UserDao(), new backend.dao.UserTeamDao());
        backend.services.UserTeamService userTeams = new backend.services.impl.UserTeamServiceImpl(
                new backend.dao.UserTeamDao(), new backend.dao.TeamDao(), new UserDao());
        backend.models.team.Team team = teams.createTeam("team-" + UUID.randomUUID(), null, owner.getId());
        userTeams.addMember(team.getId(), viewer.getId(), TeamRole.VIEWER);
        userTeams.addMember(team.getId(), editor.getId(), TeamRole.MEMBER);
        Board fresh = new TaskTableDao().findById(board.getId());
        fresh.setTeam(team);
        new TaskTableDao().update(fresh);

        TaskService service = newTaskService();
        CommentService comments = newCommentService();
        Task card = service.createTask(titled("card"), column, owner.getId());

        TaskComment first = comments.add(card.getId(), "  first  ", editor.getId());
        assertEquals("first", first.getText());
        comments.add(card.getId(), "second", owner.getId());
        assertThrows(SecurityException.class, () -> comments.add(card.getId(), "nope", viewer.getId()));
        assertThrows(java.util.NoSuchElementException.class,
                () -> comments.add(card.getId(), "nope", UUID.randomUUID()));
        assertThrows(IllegalArgumentException.class, () -> comments.add(card.getId(), "   ", owner.getId()));

        assertEquals(List.of("first", "second"),
                comments.findByTask(card.getId(), viewer.getId()).stream().map(TaskComment::getText).toList());
        assertEquals(2, comments.countByTask(card.getId()));
        assertEquals(java.util.Map.of(card.getId(), 2L), comments.countByBoard(board.getId()));

        TaskComment ownersComment = comments.findByTask(card.getId(), owner.getId()).get(1);
        assertThrows(SecurityException.class, () -> comments.delete(ownersComment.getId(), editor.getId()));
        comments.delete(first.getId(), owner.getId());     // a manager deletes any comment
        comments.delete(ownersComment.getId(), owner.getId()); // the author his own
        assertEquals(0, comments.countByTask(card.getId()));
    }

    @Test
    @DisplayName("Deleting a card deletes its comments; deleting the author keeps them without an author")
    void commentsAndDeletions() {
        User owner = newUser("owner");
        Board board = newBoard(owner);
        UUID column = new TaskListDao().findByTableId(board.getId()).get(0).getId();
        TaskService service = newTaskService();
        CommentService comments = newCommentService();
        Task card = service.createTask(titled("card"), column, owner.getId());
        comments.add(card.getId(), "will be gone", owner.getId());
        assertTrue(service.deleteTask(card.getId(), owner.getId()));
        assertEquals(0, new TaskCommentDao().countByTaskId(card.getId()));

        // a commenter on somebody else's board
        User commenter = newUser("commenter");
        backend.services.TeamService teams = new backend.services.impl.TeamServiceImpl(
                new backend.dao.TeamDao(), new UserDao(), new backend.dao.UserTeamDao());
        backend.services.UserTeamService userTeams = new backend.services.impl.UserTeamServiceImpl(
                new backend.dao.UserTeamDao(), new backend.dao.TeamDao(), new UserDao());
        backend.models.team.Team team = teams.createTeam("team-" + UUID.randomUUID(), null, owner.getId());
        userTeams.addMember(team.getId(), commenter.getId(), TeamRole.MEMBER);
        Board fresh = new TaskTableDao().findById(board.getId());
        fresh.setTeam(team);
        new TaskTableDao().update(fresh);
        Task kept = service.createTask(titled("kept"), column, owner.getId());
        comments.add(kept.getId(), "still here", commenter.getId());

        assertTrue(new UserDao().deleteById(commenter.getId()));
        List<TaskComment> left = new TaskCommentDao().findByTaskId(kept.getId());
        assertEquals(1, left.size());
        assertNull(left.get(0).getAuthor());

        // deleting the whole board (and its cards, tags and comments) works too
        service.updateTask(kept.getId(), new TaskFields("kept", null, null, List.of("#x"), null, null, null), owner.getId());
        assertTrue(new TaskTableDao().deleteById(board.getId()));
        assertTrue(new BoardTagDao().findByBoardId(board.getId()).isEmpty());
        assertEquals(0, new TaskCommentDao().countByTaskId(kept.getId()));
    }

    @Test
    @DisplayName("A new board comes with the four default columns")
    void createdBoardHasDefaultColumns() {
        User owner = newUser("owner");
        TaskService service = newTaskService();
        Board created = service.createBoard("  Second board ", "  ", owner.getId());
        assertEquals("Second board", created.getName());
        assertNull(created.getDescription());
        assertEquals(List.of("To-do", "In progress", "In review", "Done"),
                new TaskListDao().findByTableId(created.getId()).stream().map(TaskList::getName).toList());
        assertThrows(IllegalArgumentException.class, () -> service.createBoard(" ", null, owner.getId()));
        assertThrows(IllegalArgumentException.class, () -> service.createBoard("x".repeat(101), null, owner.getId()));
    }

    @Test
    @DisplayName("The old single tag of a card moves into its tag list and the board's tags, once")
    void legacyTagsAreMigrated() {
        User owner = newUser("owner");
        Board board = newBoard(owner);
        UUID column = new TaskListDao().findByTableId(board.getId()).get(0).getId();
        TaskService service = newTaskService();
        Task old = service.createTask(titled("old"), column, owner.getId());
        Task alreadyTagged = service.createTask(new TaskFields("tagged", null, null, List.of("#API"), null, null, null),
                column, owner.getId());

        Task raw = new TaskDao().findById(old.getId());
        raw.setLegacyTag("Frontend");
        new TaskDao().update(raw);
        Task rawTagged = new TaskDao().findById(alreadyTagged.getId());
        rawTagged.setLegacyTag("#api");
        new TaskDao().update(rawTagged);

        assertTrue(LegacyTagMigration.run() >= 2);
        assertEquals(List.of("#Frontend"), new TaskDao().findById(old.getId()).getTags());
        assertEquals(List.of("#API"), new TaskDao().findById(alreadyTagged.getId()).getTags(), "not twice");
        assertNull(new TaskDao().findById(old.getId()).getLegacyTag());
        assertEquals(List.of("#API", "#Frontend"),
                service.findTags(board.getId()).stream().map(BoardTag::getName).toList());
        assertEquals(0, LegacyTagMigration.run(), "nothing left to move");
    }

    @Test
    @DisplayName("Username and e-mail are unique in the database")
    void uniquenessIsEnforcedByTheDatabase() {
        String name = "dup-" + UUID.randomUUID();
        User first = new User(name, "secret123");
        first.setEmail("Dup-" + name + "@Mail.com");
        new UserDao().save(first);
        assertEquals(("dup-" + name + "@mail.com"), first.getEmail());

        assertThrows(RuntimeException.class, () -> new UserDao().save(new User(name, "secret123")));

        User sameEmail = new User("other-" + UUID.randomUUID(), "secret123");
        sameEmail.setEmail(first.getEmail().toUpperCase());
        assertThrows(RuntimeException.class, () -> new UserDao().save(sameEmail));
    }

    @Test
    @DisplayName("Deleting a user keeps the cards that were assigned to him")
    void deletingUserUnassignsCards() {
        User owner = newUser("owner");
        User assignee = newUser("assignee");
        Board board = newBoard(owner);
        List<TaskList> lists = new TaskListDao().findByTableId(board.getId());
        TaskService service = newTaskService();
        // the assignee can only get cards through a team that the board belongs to
        backend.services.TeamService teams = new backend.services.impl.TeamServiceImpl(
                new backend.dao.TeamDao(), new UserDao(), new backend.dao.UserTeamDao());
        backend.services.UserTeamService userTeams = new backend.services.impl.UserTeamServiceImpl(
                new backend.dao.UserTeamDao(), new backend.dao.TeamDao(), new UserDao());
        backend.models.team.Team team = teams.createTeam("team-" + UUID.randomUUID(), null, owner.getId());
        userTeams.addMember(team.getId(), assignee.getId(), backend.models.team.TeamRole.MEMBER);
        Board fresh = new TaskTableDao().findById(board.getId());
        fresh.setTeam(team);
        new TaskTableDao().update(fresh);

        Task task = service.createTask("card", null, assignee.getId(), lists.get(0).getId(), owner.getId());
        assertTrue(new UserDao().deleteById(assignee.getId()));

        Task stored = new TaskDao().findById(task.getId());
        assertNotNull(stored);
        assertNull(stored.getUserOwner());
    }

    @Test
    @DisplayName("Default columns are added only once")
    void defaultColumnsAreIdempotent() {
        Board board = new Board("b");
        board.addDefaultColumns();
        board.addDefaultColumns();
        assertEquals(4, board.getTaskLists().size());
    }

}