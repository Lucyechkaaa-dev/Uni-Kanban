package controllers;

import backend.models.task.Board;
import backend.models.task.BoardTag;
import backend.models.task.Task;
import backend.models.team.TeamRole;
import backend.security.AuthInterceptor;
import backend.services.Access;
import backend.services.BoardSharingService;
import backend.services.CommentService;
import backend.services.TaskService;
import controllers.ApiDtos.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/boards")
public class BoardController {

    private final TaskService tasks;
    private final BoardSharingService sharing;
    private final CommentService comments;

    public BoardController(TaskService tasks, BoardSharingService sharing, CommentService comments) {
        this.tasks = tasks;
        this.sharing = sharing;
        this.comments = comments;
    }

    /** The boards the user owns. */
    @GetMapping
    public List<BoardSummary> myBoards(@RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        return tasks.findTablesByUser(userId).stream().map(BoardSummary::of).toList();
    }

    /** A new board of the user, with the four default columns. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BoardSummary create(@RequestBody CreateBoardRequest body,
                               @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        return BoardSummary.of(tasks.createBoard(body.name(), body.description(), userId));
    }

    /** The boards other users shared with the user, with the user's role on each. */
    @GetMapping("/shared")
    public List<SharedBoardDto> sharedWithMe(@RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        return sharing.sharedWith(userId).stream()
                .map(s -> new SharedBoardDto(s.board().getId(), s.board().getName(), s.board().getDescription(),
                        s.board().getUser() != null ? s.board().getUser().getUsername() : null,
                        s.role().name()))
                .toList();
    }

    /**
     * The whole board for the screen: columns in order, cards inside them, the tags of the board and the people
     * with access. Boards the user cannot see are 404.
     */
    @GetMapping("/{id}")
    public BoardDto board(@PathVariable("id") UUID id,
                          @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        Access access = visible(id, userId);
        Board board = tasks.getTable(id);

        Map<UUID, Long> commentCounts = comments.countByBoard(id);
        Map<UUID, List<TaskDto>> cardsByColumn = new HashMap<>();
        for (Task task : tasks.findTasksByTable(id)) {
            cardsByColumn.computeIfAbsent(task.getTaskListParent().getId(), key -> new ArrayList<>())
                    .add(TaskDto.of(task, commentCounts.getOrDefault(task.getId(), 0L)));
        }
        List<ColumnDto> columns = tasks.findListsByTable(id).stream()
                .map(list -> new ColumnDto(list.getId(), list.getName(), list.getColor(), list.getPosition(),
                        cardsByColumn.getOrDefault(list.getId(), List.of())))
                .toList();
        List<String> tags = tasks.findTags(id).stream().map(BoardTag::getName).toList();
        List<MemberDto> members = sharing.members(id, userId).stream()
                .map(m -> new MemberDto(m.userId(), m.username(), m.role().name()))
                .toList();

        return new BoardDto(board.getId(), board.getName(), board.getDescription(), access.name(),
                board.isOwner(userId), columns, tags, members);
    }

    /** Renames the board. Needs MANAGE (owner or admin); a board the user cannot see is 404. */
    @PutMapping("/{id}")
    public BoardSummary rename(@PathVariable("id") UUID id, @RequestBody ApiDtos.RenameBoardRequest body,
                               @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        visible(id, userId);
        return BoardSummary.of(tasks.renameTable(id, body.name(), userId));
    }

    // ==================== tags ====================

    /** Deletes a tag from the board and from every card that has it. Needs EDIT; ?name=%23API */
    @DeleteMapping("/{id}/tags")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTag(@PathVariable("id") UUID id, @RequestParam("name") String name,
                          @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        visible(id, userId);
        if (!tasks.deleteTag(id, name, userId)) {
            throw new NoSuchElementException("This board has no tag " + name);
        }
    }

    // ==================== members ====================

    @GetMapping("/{id}/members")
    public List<MemberDto> members(@PathVariable("id") UUID id,
                                   @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        return sharing.members(id, userId).stream()
                .map(m -> new MemberDto(m.userId(), m.username(), m.role().name()))
                .toList();
    }

    @PostMapping("/{id}/members")
    @ResponseStatus(HttpStatus.CREATED)
    public MemberDto addMember(@PathVariable("id") UUID id, @RequestBody ShareRequest body,
                               @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        var member = sharing.addMember(id, body.userId(), parseRole(body.role()), userId);
        return new MemberDto(member.userId(), member.username(), member.role().name());
    }

    @PutMapping("/{id}/members/{memberId}")
    public MemberDto changeRole(@PathVariable("id") UUID id, @PathVariable("memberId") UUID memberId,
                                @RequestBody RoleRequest body,
                                @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        var member = sharing.changeRole(id, memberId, parseRole(body.role()), userId);
        return new MemberDto(member.userId(), member.username(), member.role().name());
    }

    @DeleteMapping("/{id}/members/{memberId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@PathVariable("id") UUID id, @PathVariable("memberId") UUID memberId,
                             @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        sharing.removeMember(id, memberId, userId);
    }

    /** The access of the user to the board; a board he cannot see is 404, the same as a board that does not exist. */
    private Access visible(UUID boardId, UUID userId) {
        Access access = tasks.accessLevel(boardId, userId); // 404 if there is no such board
        if (access == Access.NONE) {
            throw new NoSuchElementException("Board not found with id: " + boardId);
        }
        return access;
    }

    /** Role names as the UI sends them. Unknown names are a 400 (IllegalArgumentException). */
    private static TeamRole parseRole(String role) {
        if (role == null || role.isBlank()) {
            throw new IllegalArgumentException("Role is required");
        }
        return TeamRole.valueOf(role.trim().toUpperCase(Locale.ROOT));
    }
}
