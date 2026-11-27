import { DESCRIPTION_PREVIEW_LENGTH } from '../../constants';
import { getTodayLocal, initials, truncate } from '../../utils';

/** "● High" — the priority of a card. */
export function PriorityBadge({ priority }) {
    if (!priority) return null;
    return (
        <span className="priority-badge">
            <span className={`priority-dot priority-dot-${priority.toLowerCase()}`}></span>
            {priority}
        </span>
    );
}

/**
 * One card on the board: number, priority, title, the start of the description (the whole text is in the dialog),
 * tags, assignee, due date and the number of comments. A click (or Enter) opens the dialog with everything.
 * Everything it can do comes in as functions: the card keeps no state. The drag state comes from useDragAndDrop:
 * dragging (faded), flashing (just moved or changed), dropBefore / dropAfter (the line where a card will land).
 * personFocused: the cards are sorted by assignee with this card's assignee chosen, so the assignee is highlighted.
 */
export default function TaskCard({
    task,
    index,
    canEdit,
    isMenuOpen,
    onToggleMenu,
    onOpen,
    onEdit,
    onDelete,
    dragging,
    flashing,
    personFocused,
    dropBefore,
    dropAfter,
    onDragStart,
    onDragEnd,
}) {
    const overdue = task.date && task.date < getTodayLocal();
    const classes = [
        'kanban-card',
        task.color && 'has-color',
        dragging && 'dragging',
        flashing && 'just-moved',
        dropBefore && 'drop-before',
        dropAfter && 'drop-after',
        !canEdit && 'read-only',
    ].filter(Boolean).join(' ');

    return (
        <div
            className={classes}
            style={task.color ? { '--card-color': task.color } : undefined}
            data-card-index={index}
            draggable={canEdit}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onClick={onOpen}
            onKeyDown={(e) => {
                if (e.key === 'Enter' && e.target === e.currentTarget) onOpen();
            }}
            role="button"
            tabIndex={0}
            aria-label={`${task.code}: ${task.name}`}
        >
            <div className="card-top">
                <div className="card-top-left">
                    <span>{task.code}</span>
                    <PriorityBadge priority={task.priority} />
                </div>
                {canEdit && (
                    <div className="card-menu-container" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                        <button type="button" className="icon-btn" aria-label="Card menu" aria-expanded={isMenuOpen} onClick={onToggleMenu}>
                            ···
                        </button>
                        {isMenuOpen && (
                            <div className="dropdown-menu">
                                <button type="button" className="dropdown-item" onClick={onEdit}>
                                    ✏️ Edit
                                </button>
                                <button type="button" className="dropdown-item delete" onClick={onDelete}>
                                    🗑️ Delete
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
            <div className="card-title">{task.name}</div>
            {task.description && (
                <div className="card-description">{truncate(task.description, DESCRIPTION_PREVIEW_LENGTH)}</div>
            )}
            {task.tags.length > 0 && (
                <div className="card-tags">
                    {task.tags.map((tag) => <span key={tag} className="custom-tag">{tag}</span>)}
                </div>
            )}
            <div className="card-footer">
                <div className={`card-footer-left ${personFocused ? 'person-focused' : ''}`}>
                    <div
                        className={`avatar avatar-xs ${task.assigneeName ? '' : 'avatar-empty'}`}
                        title={task.assigneeName ? `Assignee: ${task.assigneeName}` : 'Unassigned'}
                        aria-hidden="true"
                    >
                        {task.assigneeName ? initials(task.assigneeName) : '–'}
                    </div>
                    {/* the name, not only the initials: "Andrew" and "anna" are both "AN" */}
                    <span className={`card-assignee ${task.assigneeName ? '' : 'card-assignee-none'}`} title={task.assigneeName ?? undefined}>
                        {task.assigneeName ?? 'Unassigned'}
                    </span>
                    {task.date && (
                        <span className={overdue ? 'card-date overdue' : 'card-date'} title={overdue ? 'Overdue' : 'Due date'}>
                            📅 {task.date}
                        </span>
                    )}
                </div>
                <span className="card-comments" title="Comments">💬 {task.commentsCount}</span>
            </div>
        </div>
    );
}
