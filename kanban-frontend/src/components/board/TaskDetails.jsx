import { getTodayLocal, initials } from '../../utils';
import { PriorityBadge } from './TaskCard';

/** Everything about a card, read only (the dialog that opens on a click on a card). Comments come below it. */
export default function TaskDetails({ task, column, canEdit, onEdit, onDelete }) {
    const overdue = task.date && task.date < getTodayLocal();

    return (
        <div className="task-details">
            <div className="task-details-title" style={task.color ? { '--card-color': task.color } : undefined}>
                {task.color && <span className="task-color-dot" aria-hidden="true" />}
                <h2>{task.name}</h2>
            </div>

            <dl className="task-meta">
                <div>
                    <dt>Column</dt>
                    <dd>{column ? column.title : '—'}</dd>
                </div>
                <div>
                    <dt>Priority</dt>
                    <dd><PriorityBadge priority={task.priority} /></dd>
                </div>
                <div>
                    <dt>Due date</dt>
                    <dd className={overdue ? 'overdue' : undefined}>
                        {task.date || 'No due date'}{overdue && ' (overdue)'}
                    </dd>
                </div>
                <div>
                    <dt>Assignee</dt>
                    <dd className="task-assignee">
                        {task.assigneeName ? (
                            <>
                                <span className="avatar avatar-sm" aria-hidden="true">{initials(task.assigneeName)}</span>
                                {task.assigneeName}
                            </>
                        ) : 'Unassigned'}
                    </dd>
                </div>
            </dl>

            <section>
                <h3 className="section-title">Tags</h3>
                {task.tags.length > 0 ? (
                    <div className="card-tags">
                        {task.tags.map((tag) => <span key={tag} className="custom-tag">{tag}</span>)}
                    </div>
                ) : <div className="field-hint">No tags</div>}
            </section>

            <section>
                <h3 className="section-title">Description</h3>
                {task.description
                    ? <p className="task-description">{task.description}</p>
                    : <div className="field-hint">No description</div>}
            </section>

            {canEdit && (
                <div className="modal-actions">
                    <button type="button" className="btn-sm-cancel btn-danger" onClick={onDelete}>🗑️ Delete</button>
                    <button type="button" className="btn-sm-save" onClick={onEdit}>✏️ Edit</button>
                </div>
            )}
        </div>
    );
}
