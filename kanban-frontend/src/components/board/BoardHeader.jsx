import {
    ASSIGNEE_NONE, MAX_BOARD_NAME_LENGTH, SORT_DIR, SORT_DIR_LABELS, SORT_FIELD, SORT_LABELS,
} from '../../constants';
import { initials } from '../../utils';
import LiveStatus from './LiveStatus';

/** The line under the title that says how the cards are ordered now. */
function sortHint(sort, assigneeChoice) {
    if (sort.field === SORT_FIELD.ASSIGNEE && sort.assigneeId) {
        const person = assigneeChoice.people.find((p) => p.id === sort.assigneeId);
        const whose = sort.assigneeId === ASSIGNEE_NONE ? 'Cards without an assignee' : `Cards of ${person ? person.name : 'this person'}`;
        return `${whose} come first in every column, then the others by assignee.`;
    }
    return `Cards are sorted by ${SORT_LABELS[sort.field].toLowerCase()}.`;
}

/**
 * The top bar (board name, theme switch, connection state, avatar) and the title row:
 * the title with the rename pencil, the sort of the cards and the buttons Share and Add task.
 * rename is what useBoardRename returns; sort is { field, dir, assigneeId } (see useSortPreference);
 * assigneeChoice is board.assigneeSummary(): the people whose cards can be put first when sorting by assignee.
 */
export default function BoardHeader({
    board, user, theme, toggleTheme, link, rename, sort, assigneeChoice, onSortChange, onShare, onAddTask,
}) {
    const { renaming, nameDraft, setNameDraft, startRename, saveName, cancelRename } = rename;
    const sorted = sort.field !== SORT_FIELD.MANUAL;

    return (
        <>
            <div className="board-header-top">
                <span>{board.name}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button className="theme-toggle-btn" onClick={toggleTheme}>
                        {theme === 'dark' ? '☀️' : '🌙'}
                    </button>
                    <LiveStatus link={link} />
                    <div className="avatar" style={{ width: '24px', height: '24px', fontSize: '0.65rem' }}>{initials(user.username)}</div>
                </div>
            </div>

            <div className="board-body-header">
                <div className="board-title-row">
                    {renaming ? (
                        <input
                            className="edit-input"
                            aria-label="Board name"
                            value={nameDraft}
                            autoFocus
                            maxLength={MAX_BOARD_NAME_LENGTH}
                            style={{ fontSize: 'inherit', width: 'min(420px, 100%)' }}
                            onChange={(e) => setNameDraft(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') saveName();
                                if (e.key === 'Escape') cancelRename();
                            }}
                            onBlur={saveName}
                        />
                    ) : (
                        <h1>
                            {board.name} ⭐
                            {board.canManage && (
                                <button
                                    className="icon-btn"
                                    title="Rename board"
                                    aria-label="Rename board"
                                    style={{ marginLeft: '8px' }}
                                    onClick={startRename}
                                >
                                    ✏️
                                </button>
                            )}
                        </h1>
                    )}
                    <div className="board-actions">
                        <div className="sort-control">
                            <label htmlFor="card-sort" className="sort-label">Sort by</label>
                            <select
                                id="card-sort"
                                className="edit-select"
                                value={sort.field}
                                onChange={(e) => onSortChange({ ...sort, field: e.target.value, dir: SORT_DIR.ASC })}
                            >
                                {Object.values(SORT_FIELD).map((field) => (
                                    <option key={field} value={field}>{SORT_LABELS[field]}</option>
                                ))}
                            </select>
                            {sort.field === SORT_FIELD.ASSIGNEE && (
                                <select
                                    className="edit-select sort-person"
                                    aria-label="Whose cards come first"
                                    title="Whose cards come first"
                                    value={sort.assigneeId ?? ''}
                                    onChange={(e) => onSortChange({ ...sort, assigneeId: e.target.value || null })}
                                >
                                    <option value="">Everyone</option>
                                    {assigneeChoice.people.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name}{p.me ? ' (you)' : ''} · {p.count}
                                        </option>
                                    ))}
                                    <option value={ASSIGNEE_NONE}>Unassigned · {assigneeChoice.unassigned}</option>
                                </select>
                            )}
                            {sorted && (
                                <button
                                    type="button"
                                    className="btn-secondary sort-dir"
                                    title="Reverse the order"
                                    onClick={() => onSortChange({ ...sort, dir: sort.dir === SORT_DIR.ASC ? SORT_DIR.DESC : SORT_DIR.ASC })}
                                >
                                    {sort.dir === SORT_DIR.ASC ? '↑' : '↓'} {SORT_DIR_LABELS[sort.field][sort.dir]}
                                </button>
                            )}
                        </div>
                        {board.canManage && (
                            <button className="btn-secondary" onClick={onShare}>🔗 Share</button>
                        )}
                        {board.canEdit && (
                            <button className="btn-success" onClick={onAddTask}>+ Add task</button>
                        )}
                    </div>
                </div>
                <div className="board-comment-text">{board.description}</div>
                {sorted && (
                    <div className="board-hint">
                        {sortHint(sort, assigneeChoice)}
                        {board.canEdit && (
                            <> Drag a card onto another column to move it; choose “{SORT_LABELS[SORT_FIELD.MANUAL]}” to arrange
                                the cards of a column by dragging.</>
                        )}
                    </div>
                )}
            </div>
        </>
    );
}
