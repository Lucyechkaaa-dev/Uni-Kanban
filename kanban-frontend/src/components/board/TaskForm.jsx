import { useId, useState } from 'react';
import { MAX_TITLE_LENGTH, PRIORITIES } from '../../constants';
import { isBlank } from '../../utils';
import ColorPicker from './ColorPicker';
import TagPicker from './TagPicker';

/**
 * The card form, for a new card and for editing one: every field has a label above it.
 * initial is the form to start from (EMPTY_TASK_FORM or task.toForm()), initialAssigneeName the name of its assignee;
 * onSubmit(form, columnId) gets the result. columns + columnId: a new card also chooses its column.
 * onDeleteTag deletes a tag from the board.
 */
export default function TaskForm({
    initial, initialAssigneeName = null, board, currentUserId, columns, columnId, submitLabel, onSubmit, onCancel, onDeleteTag,
}) {
    const [form, setForm] = useState(initial);
    const [column, setColumn] = useState(columnId);
    const id = useId();

    const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
    const setValue = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));

    const submit = (e) => {
        e.preventDefault();
        if (isBlank(form.name)) return;
        onSubmit(form, column);
    };

    return (
        <form className="task-form" onSubmit={submit}>
            <div className="field">
                <label className="field-label" htmlFor={`${id}-title`}>
                    Title <span className="field-required" aria-hidden="true">*</span>
                </label>
                <input
                    id={`${id}-title`}
                    type="text"
                    className="edit-input"
                    value={form.name}
                    onChange={set('name')}
                    placeholder="What needs to be done?"
                    maxLength={MAX_TITLE_LENGTH}
                    required
                    autoFocus
                />
            </div>

            <div className="field">
                <label className="field-label" htmlFor={`${id}-description`}>Description</label>
                <textarea
                    id={`${id}-description`}
                    className="edit-input"
                    rows={4}
                    value={form.description}
                    onChange={set('description')}
                    placeholder="Details, links, acceptance criteria…"
                />
            </div>

            {columns && (
                <div className="field">
                    <label className="field-label" htmlFor={`${id}-column`}>Column</label>
                    <select id={`${id}-column`} className="edit-select" value={column} onChange={(e) => setColumn(e.target.value)}>
                        {columns.map((col) => <option key={col.id} value={col.id}>{col.title}</option>)}
                    </select>
                </div>
            )}

            <div className="field-row">
                <div className="field">
                    <label className="field-label" htmlFor={`${id}-date`}>Due date</label>
                    <input id={`${id}-date`} type="date" className="edit-input" value={form.date} onChange={set('date')} />
                </div>
                <div className="field">
                    <label className="field-label" htmlFor={`${id}-priority`}>Priority</label>
                    <select id={`${id}-priority`} className="edit-select" value={form.priority} onChange={set('priority')}>
                        {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                </div>
            </div>

            <div className="field">
                <label className="field-label" htmlFor={`${id}-assignee`}>Assignee</label>
                <AssigneeSelect
                    id={`${id}-assignee`}
                    value={form.assigneeId}
                    assignees={board.assignees}
                    knownName={initial.assigneeId === form.assigneeId ? initialAssigneeName : null}
                    currentUserId={currentUserId}
                    onChange={setValue('assigneeId')}
                />
            </div>

            <div className="field">
                <span className="field-label" id={`${id}-tags`}>Tags</span>
                <TagPicker
                    labelId={`${id}-tags`}
                    value={form.tags}
                    boardTags={board.tags}
                    onChange={setValue('tags')}
                    onDeleteTag={onDeleteTag}
                />
            </div>

            <div className="field">
                <span className="field-label" id={`${id}-color`}>Card color</span>
                <ColorPicker labelId={`${id}-color`} value={form.color} onChange={setValue('color')} />
            </div>

            <div className="modal-actions">
                <button type="button" className="btn-sm-cancel" onClick={onCancel}>Cancel</button>
                <button type="submit" className="btn-sm-save" disabled={isBlank(form.name)}>{submitLabel}</button>
            </div>
        </form>
    );
}

/**
 * Who works on the card: nobody, or somebody who may edit the board. A card can stay with someone who has lost
 * the access since; that person is still shown (and kept on save), but cannot be chosen again.
 */
function AssigneeSelect({ id, value, assignees, knownName, currentUserId, onChange }) {
    const listed = assignees.some((m) => m.userId === value);
    return (
        <select id={id} className="edit-select" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
            <option value="">Unassigned</option>
            {assignees.map((m) => (
                <option key={m.userId} value={m.userId}>
                    {m.username}{m.userId === currentUserId ? ' (you)' : ''}
                </option>
            ))}
            {value && !listed && <option value={value}>{knownName ?? 'Former member'} (no access)</option>}
        </select>
    );
}
