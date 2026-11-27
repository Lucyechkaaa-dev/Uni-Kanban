package controllers;

import backend.security.AuthInterceptor;
import backend.services.CommentService;
import controllers.ApiDtos.CommentDto;
import controllers.ApiDtos.CommentRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/** Comments under a card. The rules (who reads, writes, deletes) are in CommentService. */
@RestController
@RequestMapping("/api")
public class CommentController {

    private final CommentService comments;

    public CommentController(CommentService comments) {
        this.comments = comments;
    }

    /** Oldest first. */
    @GetMapping("/tasks/{id}/comments")
    public List<CommentDto> list(@PathVariable("id") UUID taskId,
                                 @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        return comments.findByTask(taskId, userId).stream().map(CommentDto::of).toList();
    }

    @PostMapping("/tasks/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public CommentDto add(@PathVariable("id") UUID taskId, @RequestBody CommentRequest body,
                          @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        return CommentDto.of(comments.add(taskId, body.text(), userId));
    }

    @DeleteMapping("/comments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") UUID commentId,
                       @RequestAttribute(AuthInterceptor.USER_ID) UUID userId) {
        comments.delete(commentId, userId);
    }
}
