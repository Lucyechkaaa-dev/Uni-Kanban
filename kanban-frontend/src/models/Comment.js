/** A comment under a card. Backend: CommentDto. */
export class Comment {
    /**
     * @param {{ id: string, taskId: string, authorId: string | null, authorName: string | null,
     *           text: string, createdAt: string }} fields
     */
    constructor({ id, taskId, authorId, authorName, text, createdAt }) {
        this.id = id;
        this.taskId = taskId;
        this.authorId = authorId;       // null when the author's account was deleted
        this.authorName = authorName;
        this.text = text;
        this.createdAt = createdAt;     // "2026-11-26T20:13:27.123Z"
    }

    static fromApi(dto) {
        return new Comment(dto);
    }
}
