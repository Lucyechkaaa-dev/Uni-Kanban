import { useCallback, useState } from 'react';
import { api } from '../api';

/** The form as it is sent: title and description without the spaces around them. */
const cleanForm = (form) => ({ ...form, name: form.name.trim(), description: (form.description || '').trim() });

/**
 * Everything the user does with cards: create, edit, move (to another column or up and down), delete,
 * and delete a tag of the board. Each action changes the screen at once (setBoard) and passes the request
 * to send (see useSaveQueue); where the server answers with the stored card, the screen takes that answer.
 */
export function useTaskActions({ board, setBoard, send, flash }) {
    const [activeMenuTaskId, setActiveMenuTaskId] = useState(null);

    const nameOf = (userId) => board?.members.find((m) => m.userId === userId)?.username ?? null;

    // the id and the number of a new card are given by the server, so the card is added from its answer
    const createTask = (columnId, form) => {
        const clean = cleanForm(form);
        send(() => api.createTask(columnId, clean), (created) => {
            setBoard((b) => (b && b.hasColumn(created.columnId)
                ? b.withCardPlaced(created.id, created).withTagsAdded(created.tags)
                : b));
            flash(created.id);
        });
    };

    const updateTask = (taskId, form) => {
        const clean = cleanForm(form);
        setBoard((b) => (b
            ? b.withTask(taskId, (t) => t.with({ ...clean, assigneeName: nameOf(clean.assigneeId) })).withTagsAdded(clean.tags)
            : b));
        // the stored card replaces ours, but stays where it is now: it may have been dragged since the request left
        send(() => api.updateTask(taskId, clean), (saved) => setBoard((b) => (b
            ? b.withTask(taskId, (t) => saved.with({ columnId: t.columnId, position: t.position })).withTagsAdded(saved.tags)
            : b)));
    };

    // index: the place in the target column counted without the card, null = at the end
    const moveTask = (taskId, columnId, index) => {
        setBoard((b) => (b ? b.withCardMoved(taskId, columnId, index) : b));
        flash(taskId);
        send(() => api.moveTask(taskId, columnId, index));
    };

    const deleteTask = (taskId) => {
        setActiveMenuTaskId(null);
        setBoard((b) => (b ? b.withCardPlaced(taskId, null) : b));
        send(() => api.deleteTask(taskId));
    };

    // the tag disappears from the board and from every card that had it
    const deleteTag = (name) => {
        const boardId = board.id;
        setBoard((b) => (b ? b.withoutTag(name) : b));
        send(() => api.deleteTag(boardId, name));
    };

    // the number of comments on a card, after the comments dialog added, deleted or read them
    const setCommentsCount = useCallback(
        (taskId, update) =>
            setBoard((b) => (b ? b.withTask(taskId, (t) => t.with({ commentsCount: update(t.commentsCount) })) : b)),
        [setBoard]
    );

    return {
        activeMenuTaskId, setActiveMenuTaskId,
        createTask, updateTask, moveTask, deleteTask, deleteTag, setCommentsCount,
    };
}
