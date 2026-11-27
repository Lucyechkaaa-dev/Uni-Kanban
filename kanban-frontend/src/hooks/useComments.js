import { useEffect, useState } from 'react';
import { api } from '../api';

/**
 * The comments of the card open in the dialog.
 * count is the number on the card. Comments of other users arrive through the live updates as a new number
 * on the card; when the number and the list disagree, the list is read again. Our own comments change both,
 * so they cause no second read. setCount(update) changes the number on the card (update: old -> new).
 */
export function useComments(taskId, count, setCount) {
    const [comments, setComments] = useState([]); // Comment[]
    const [loadedFor, setLoadedFor] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const loaded = loadedFor === taskId;
    const stale = !loaded || comments.length !== count;

    useEffect(() => {
        if (!stale) return undefined;
        let cancelled = false;
        api.comments(taskId)
            .then((list) => {
                if (cancelled) return;
                setComments(list);
                setLoadedFor(taskId);
                if (list.length !== count) setCount(() => list.length); // the number on the card was behind
            })
            .catch((err) => { if (!cancelled) setError(err.message); });
        return () => { cancelled = true; };
    }, [taskId, stale, count, setCount]);

    const add = async (text) => {
        setBusy(true);
        setError('');
        try {
            const created = await api.addComment(taskId, text);
            setComments((list) => [...list, created]);
            setCount((n) => n + 1);
            return true;
        } catch (err) {
            setError(err.message);
            return false;
        } finally {
            setBusy(false);
        }
    };

    const remove = async (comment) => {
        setError('');
        try {
            await api.deleteComment(comment.id);
            setComments((list) => list.filter((c) => c.id !== comment.id));
            setCount((n) => Math.max(0, n - 1));
        } catch (err) {
            setError(err.message);
        }
    };

    return { comments: loaded ? comments : [], loaded, error, setError, busy, add, remove };
}
