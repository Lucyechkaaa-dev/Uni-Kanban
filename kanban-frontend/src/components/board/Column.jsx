/**
 * One column: the header with the counter and the "+" button; the cards come in as children.
 * highlighted: a card is being dragged over it; dropInEmpty: the dragged card would land in this empty column.
 */
export default function Column({ column, highlighted, dropInEmpty, canAdd, onQuickAdd, onDragOver, onDragLeave, onDrop, children }) {
    return (
        <div
            className={`kanban-column ${highlighted ? 'drag-over' : ''}`}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
        >
            <div className="column-header">
                <div className="column-title-wrap">
                    <span className="status-dot" style={{ backgroundColor: column.color }}></span>
                    {column.title} <span className="count-badge">{column.tasks.length}</span>
                </div>
                {canAdd && (
                    <div className="column-actions">
                        <button type="button" className="icon-btn" title="Add a card here" aria-label={`Add a card to ${column.title}`} onClick={onQuickAdd}>+</button>
                    </div>
                )}
            </div>

            <div className={`column-cards ${dropInEmpty ? 'drop-empty' : ''}`}>{children}</div>
        </div>
    );
}
