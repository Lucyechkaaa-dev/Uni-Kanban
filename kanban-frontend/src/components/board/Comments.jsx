import { useCallback, useId, useState } from 'react';
import { MAX_COMMENT_LENGTH } from '../../constants';
import { useComments } from '../../hooks/useComments';
import { formatDateTime, initials, isBlank } from '../../utils';
import ErrorBanner from '../common/ErrorBanner';

/**
 * The comments under a card, oldest first, and the field for a new one (Ctrl+Enter sends it).
 * Editors write; the author deletes his own comment, owners and admins (canModerate) any.
 * setCommentsCount(taskId, update) keeps the number on the card in step.
 */
export default function Comments({ taskId, count, setCommentsCount, canComment, canModerate, currentUserId }) {
    const setCount = useCallback((update) => setCommentsCount(taskId, update), [setCommentsCount, taskId]);
    const { comments, loaded, error, setError, busy, add, remove } = useComments(taskId, count, setCount);
    const [draft, setDraft] = useState('');
    const id = useId();

    const submit = async (e) => {
        e.preventDefault();
        if (isBlank(draft) || busy) return;
        if (await add(draft.trim())) setDraft('');
    };

    const confirmRemove = (comment) => {
        if (window.confirm('Delete this comment?')) remove(comment);
    };

    return (
        <section className="comments" aria-label="Comments">
            <h3 className="section-title">
                Comments <span className="count-badge">{loaded ? comments.length : count}</span>
            </h3>

            <ErrorBanner message={error} onDismiss={() => setError('')} />

            {!loaded && <div className="field-hint">Loading comments…</div>}
            {loaded && comments.length === 0 && <div className="field-hint">No comments yet.</div>}
            {loaded && comments.length > 0 && (
                <ul className="comment-list">
                    {comments.map((c) => (
                        <li key={c.id} className="comment">
                            <div className="avatar avatar-sm" aria-hidden="true">{initials(c.authorName)}</div>
                            <div className="comment-body">
                                <div className="comment-meta">
                                    <span className="comment-author">{c.authorName ?? 'Deleted user'}</span>
                                    <time dateTime={c.createdAt}>{formatDateTime(c.createdAt)}</time>
                                    {(canModerate || (c.authorId && c.authorId === currentUserId)) && (
                                        <button type="button" className="comment-delete" onClick={() => confirmRemove(c)}>
                                            Delete
                                        </button>
                                    )}
                                </div>
                                <p className="comment-text">{c.text}</p>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {canComment && (
                <form className="comment-form" onSubmit={submit}>
                    <label className="field-label" htmlFor={`${id}-comment`}>Add a comment</label>
                    <textarea
                        id={`${id}-comment`}
                        className="edit-input"
                        rows={3}
                        maxLength={MAX_COMMENT_LENGTH}
                        placeholder="Write a comment… (Ctrl+Enter to send)"
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e);
                        }}
                    />
                    <div className="modal-actions">
                        <button type="submit" className="btn-sm-save" disabled={busy || isBlank(draft)}>Comment</button>
                    </div>
                </form>
            )}
        </section>
    );
}
