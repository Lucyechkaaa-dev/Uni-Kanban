import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api } from '../api';
import { ASSIGNEE_NONE, HTTP, MESSAGES, ROLE, SORT_FIELD } from '../constants';
import { useBoardData } from '../hooks/useBoardData';
import { useSaveQueue } from '../hooks/useSaveQueue';
import { useBoardEvents } from '../hooks/useBoardEvents';
import { useBoardRename } from '../hooks/useBoardRename';
import { useTaskActions } from '../hooks/useTaskActions';
import { useDragAndDrop } from '../hooks/useDragAndDrop';
import { useFlash } from '../hooks/useFlash';
import { useSortPreference } from '../hooks/useSortPreference';
import { boardPath, isAssignedTo, sortTasks } from '../utils';
import ErrorBanner from './common/ErrorBanner';
import Sidebar from './board/Sidebar';
import BoardHeader from './board/BoardHeader';
import Column from './board/Column';
import TaskCard from './board/TaskCard';
import TaskDialog from './board/TaskDialog';
import NoticeStack from './board/NoticeStack';
import ShareDialog from './ShareDialog';
import './Live.css';

/**
 * The board page (/boards/:boardId). It only puts the pieces together:
 *   data and server           hooks/ (useBoardData, useSaveQueue, useBoardEvents, useTaskActions, useDragAndDrop ...)
 *   constants                 constants.js
 *   data structures           models/
 *   markup of the parts       components/board/
 * The board comes from the address, so a reload of the page stays on the same board.
 */
export default function BoardView({ user, theme, toggleTheme, onLogout }) {
    const { boardId } = useParams();
    const navigate = useNavigate();
    const {
        boards, listLoaded, board, setBoard, error, setError, loadBoardList, markMissing, nextBoardId, myRole,
    } = useBoardData(boardId);
    const { flashing, flash } = useFlash();
    const { enqueue, send } = useSaveQueue({ boardId: board?.id, setBoard, setError });
    const refreshList = useCallback(() => loadBoardList().catch(() => {}), [loadBoardList]);
    const onBoardGone = useCallback((id) => {
        setError(MESSAGES.BOARD_UNAVAILABLE);
        markMissing(id);
    }, [markMissing, setError]);
    const { link, notices } = useBoardEvents({
        boardId, board, username: user.username, enqueue, setBoard, refreshList, onBoardGone, flash, setError,
    });
    const rename = useBoardRename({ board, setBoard, reloadList: loadBoardList, setError });
    const tasks = useTaskActions({ board, setBoard, send, flash });
    const [sort, setSort] = useSortPreference();
    const dnd = useDragAndDrop({ manualOrder: sort.field === SORT_FIELD.MANUAL, onMove: tasks.moveTask });
    const [dialog, setDialog] = useState(null);   // see TaskDialog
    const [dialogBoardId, setDialogBoardId] = useState(boardId);
    const [sharing, setSharing] = useState(false);

    // another board: the dialog of a card of the old board closes
    if (dialogBoardId !== boardId) {
        setDialogBoardId(boardId);
        setDialog(null);
        setSharing(false);
    }

    // no board in the address (or one the server refused): open the last board, or the first one
    useEffect(() => {
        if (nextBoardId) navigate(boardPath(nextBoardId), { replace: true });
    }, [nextBoardId, navigate]);

    const createBoard = async (name) => {
        try {
            const created = await api.createBoard(name);
            await refreshList();
            navigate(boardPath(created.id));
            return true;
        } catch (err) {
            setError(err.message);
            return false;
        }
    };

    // after sharing changes: the list of boards and the people of this board (for the assignee field)
    const reloadAfterSharing = () => {
        refreshList();
        const id = board.id;
        enqueue(async () => {
            try {
                setBoard(await api.board(id));
            } catch (err) {
                if (err.status === HTTP.NOT_FOUND) onBoardGone(id); // the user has just left the board
            }
        });
    };

    const closeDialog = useCallback(() => setDialog(null), []);
    const confirmDelete = (task) => {
        tasks.setActiveMenuTaskId(null);
        if (!window.confirm(`Delete the card “${task.name}”?`)) return;
        tasks.deleteTask(task.id);
        setDialog(null);
    };

    let placeholder = MESSAGES.LOADING_BOARD;
    if (error) placeholder = error;
    if (listLoaded && boards.length === 0) placeholder = MESSAGES.NO_BOARDS;

    // sorting by assignee may put one person's cards first; a person remembered from another board who is not
    // on this one counts as "everyone"
    const assigneeChoice = board ? board.assigneeSummary(user.id) : null;
    const knownPerson = sort.assigneeId === ASSIGNEE_NONE
        || Boolean(assigneeChoice?.people.some((p) => p.id === sort.assigneeId));
    const shownSort = knownPerson ? sort : { ...sort, assigneeId: null };
    const focusedAssignee = shownSort.field === SORT_FIELD.ASSIGNEE ? shownSort.assigneeId : null;

    return (
        <div className="app-layout" onClick={() => tasks.setActiveMenuTaskId(null)}>
            <Sidebar
                user={user}
                boards={boards}
                boardId={boardId}
                onCreateBoard={createBoard}
                onLogout={onLogout}
            />

            <main className="main-content">
                {!board ? (
                    <>
                        {error && placeholder !== error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
                        <div className="board-placeholder">{placeholder}</div>
                    </>
                ) : (
                    <>
                        <BoardHeader
                            board={board}
                            user={user}
                            theme={theme}
                            toggleTheme={toggleTheme}
                            link={link}
                            rename={rename}
                            sort={shownSort}
                            assigneeChoice={assigneeChoice}
                            onSortChange={setSort}
                            onShare={() => setSharing(true)}
                            onAddTask={() => board.columns[0] && setDialog({ mode: 'create', columnId: board.columns[0].id })}
                        />

                        <ErrorBanner message={error} onDismiss={() => setError('')} title="Click to dismiss" />

                        <div className="kanban-board">
                            {board.columns.map((col) => {
                                const shown = sortTasks(col.tasks, shownSort);
                                const line = dnd.dropLine && dnd.dropLine.columnId === col.id ? dnd.dropLine.index : null;
                                return (
                                    <Column
                                        key={col.id}
                                        column={col}
                                        highlighted={dnd.overColumnId === col.id}
                                        dropInEmpty={line !== null && shown.length === 0}
                                        canAdd={board.canEdit}
                                        onQuickAdd={() => setDialog({ mode: 'create', columnId: col.id })}
                                        onDragOver={(e) => dnd.overColumn(e, col.id)}
                                        onDragLeave={(e) => dnd.leaveColumn(e, col.id)}
                                        onDrop={(e) => dnd.drop(e, col.id)}
                                    >
                                        {shown.map((task, index) => (
                                            <TaskCard
                                                key={task.id}
                                                task={task}
                                                index={index}
                                                canEdit={board.canEdit}
                                                isMenuOpen={tasks.activeMenuTaskId === task.id}
                                                onToggleMenu={() => tasks.setActiveMenuTaskId(tasks.activeMenuTaskId === task.id ? null : task.id)}
                                                onOpen={() => setDialog({ mode: 'view', taskId: task.id })}
                                                onEdit={() => {
                                                    tasks.setActiveMenuTaskId(null);
                                                    setDialog({ mode: 'edit', taskId: task.id });
                                                }}
                                                onDelete={() => confirmDelete(task)}
                                                dragging={dnd.draggingId === task.id}
                                                flashing={flashing.has(task.id)}
                                                personFocused={focusedAssignee !== null && isAssignedTo(task, focusedAssignee)}
                                                dropBefore={line === index}
                                                dropAfter={line === shown.length && index === shown.length - 1}
                                                onDragStart={(e) => dnd.startDrag(e, task, col.id, index)}
                                                onDragEnd={dnd.endDrag}
                                            />
                                        ))}
                                    </Column>
                                );
                            })}
                        </div>
                    </>
                )}
            </main>

            <NoticeStack notices={notices} />

            {board && dialog && (
                <TaskDialog
                    dialog={dialog}
                    board={board}
                    user={user}
                    tasks={{ ...tasks, confirmDelete }}
                    onChange={setDialog}
                    onClose={closeDialog}
                />
            )}

            {board && sharing && (
                <ShareDialog
                    boardId={board.id}
                    myRole={board.owner ? ROLE.OWNER : myRole}
                    currentUserId={user.id}
                    onClose={() => setSharing(false)}
                    onChanged={reloadAfterSharing}
                />
            )}
        </div>
    );
}
