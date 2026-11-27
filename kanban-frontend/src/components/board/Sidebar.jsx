import { useState } from 'react';
import { Link } from 'react-router';
import { MAX_BOARD_NAME_LENGTH } from '../../constants';
import { boardPath, initials, isBlank } from '../../utils';
import BrandIcon from '../common/BrandIcon';

/**
 * Left panel: the logo, the list of boards (mine, with "+" for a new one, and the ones shared with me)
 * and the logged-in user with the logout button. Every board is a link to its own address.
 * onCreateBoard(name) resolves with true when the board was created.
 */
export default function Sidebar({ user, boards, boardId, onCreateBoard, onLogout }) {
    const mine = boards.filter((b) => b.owned);
    const shared = boards.filter((b) => !b.owned);
    const [creating, setCreating] = useState(false);
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);

    const stopCreating = () => {
        setCreating(false);
        setName('');
    };

    const submit = async (e) => {
        e.preventDefault();
        if (isBlank(name) || busy) return;
        setBusy(true);
        const created = await onCreateBoard(name.trim());
        setBusy(false);
        if (created) stopCreating();
    };

    return (
        <aside className="sidebar">
            <div className="sidebar-top">
                <div className="logo-area">
                    <div className="brand-logo-icon">
                        <BrandIcon size={16} rounded={false} />
                    </div>
                    Uni-Kanban
                </div>
                <div className="nav-item active">
                    <span>🏠</span> Overview
                </div>
                <div className="board-switcher">
                    <div className="sidebar-section-title">
                        <span className="user-role">My boards</span>
                        <button
                            type="button"
                            className="icon-btn"
                            title="New board"
                            aria-label="New board"
                            aria-expanded={creating}
                            onClick={() => (creating ? stopCreating() : setCreating(true))}
                        >
                            +
                        </button>
                    </div>
                    {creating && (
                        <form className="new-board-form" onSubmit={submit}>
                            <input
                                className="edit-input"
                                aria-label="Name of the new board"
                                placeholder="Board name"
                                maxLength={MAX_BOARD_NAME_LENGTH}
                                autoFocus
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Escape') stopCreating();
                                }}
                            />
                            <div className="edit-actions">
                                <button type="button" className="btn-sm-cancel" onClick={stopCreating}>Cancel</button>
                                <button type="submit" className="btn-sm-save" disabled={busy || isBlank(name)}>Create</button>
                            </div>
                        </form>
                    )}
                    {mine.map((b) => (
                        <Link
                            key={b.id}
                            to={boardPath(b.id)}
                            className={`nav-item ${b.id === boardId ? 'active' : ''}`}
                            aria-current={b.id === boardId ? 'page' : undefined}
                        >
                            <span>📋</span> <span className="nav-item-text">{b.name}</span>
                        </Link>
                    ))}
                    {shared.length > 0 && <div className="user-role sidebar-group">Shared with me</div>}
                    {shared.map((b) => (
                        <Link
                            key={b.id}
                            to={boardPath(b.id)}
                            className={`nav-item ${b.id === boardId ? 'active' : ''}`}
                            aria-current={b.id === boardId ? 'page' : undefined}
                            title={`${b.ownerName ?? ''} · ${b.role}`}
                        >
                            <span>👥</span> <span className="nav-item-text">{b.name}</span>
                        </Link>
                    ))}
                </div>
            </div>
            <div className="user-profile">
                <div className="user-info">
                    <div className="avatar">{initials(user.username)}</div>
                    <div>
                        <div className="user-name">{user.username}</div>
                        <div className="user-role">{user.email}</div>
                    </div>
                </div>
                <button className="icon-btn" title="Log out" aria-label="Log out" onClick={onLogout}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                </button>
            </div>
        </aside>
    );
}
