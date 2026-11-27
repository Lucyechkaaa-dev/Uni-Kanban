import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { HTTP, MESSAGES } from '../constants';
import { forgetBoard, lastBoardId, rememberBoard } from '../storage';

/**
 * What the board page shows: the list of boards (mine and shared), the board of the address (/boards/:boardId)
 * and the last error. The address decides which board is open, so a reload of the page opens the same board.
 *
 * board is the loaded board only while it is the one in the address; during a switch it is null (loading).
 * missing holds the ids the server refused (deleted or no longer shared); nextBoardId is where to go instead
 * (the last open board, or the first one), when the address has no board or a missing one.
 */
export function useBoardData(boardId) {
    const [boards, setBoards] = useState([]);       // BoardSummary[]
    const [listLoaded, setListLoaded] = useState(false);
    const [loaded, setLoaded] = useState(null);     // Board
    const [loadedFor, setLoadedFor] = useState(boardId);
    const [missing, setMissing] = useState(() => new Set());
    const [error, setError] = useState('');

    // another board in the address: the old one is not shown while the new one loads
    if (loadedFor !== boardId) {
        setLoadedFor(boardId);
        setLoaded(null);
    }

    const loadBoardList = useCallback(
        () => api.boardList().then((list) => { setBoards(list); return list; }),
        []
    );

    // the server does not show this board (any more): forget it and read the list again
    const markMissing = useCallback((id) => {
        forgetBoard(id);
        setMissing((ids) => (ids.has(id) ? ids : new Set(ids).add(id)));
        loadBoardList().catch(() => {});
    }, [loadBoardList]);

    // replaces the board only with the same board (a late answer for a board left behind is dropped)
    const setBoard = useCallback(
        (update) => setLoaded((current) => {
            const next = typeof update === 'function' ? update(current) : update;
            return !current || !next || current.id === next.id ? next : current;
        }),
        []
    );

    // changes only the columns of the loaded board
    const setColumns = useCallback(
        (update) => setLoaded((current) => (current ? current.withColumns(update(current.columns)) : current)),
        []
    );

    useEffect(() => {
        let cancelled = false;
        loadBoardList()
            .then(() => { if (!cancelled) setListLoaded(true); })
            .catch((err) => { if (!cancelled) setError(err.message); });
        return () => { cancelled = true; };
    }, [loadBoardList]);

    useEffect(() => {
        if (!boardId) return undefined;
        let cancelled = false;
        api.board(boardId)
            .then((fresh) => {
                if (cancelled) return;
                setLoaded(fresh);
                rememberBoard(boardId);
                setMissing((ids) => {
                    if (!ids.has(boardId)) return ids;
                    const rest = new Set(ids);
                    rest.delete(boardId);
                    return rest;
                });
            })
            .catch((err) => {
                if (cancelled) return;
                if (err.status === HTTP.NOT_FOUND) {
                    setError(MESSAGES.BOARD_NOT_FOUND);
                    markMissing(boardId);
                } else {
                    setError(err.message);
                }
            });
        return () => { cancelled = true; };
    }, [boardId, markMissing]);

    const board = loaded && loaded.id === boardId ? loaded : null;

    // where to go when the address has no board, or one the server refused
    let nextBoardId = null;
    if (listLoaded && (!boardId || missing.has(boardId))) {
        const open = boards.filter((b) => !missing.has(b.id));
        const last = lastBoardId();
        nextBoardId = (open.find((b) => b.id === last) ?? open[0])?.id ?? null;
    }

    // my role on the open board: OWNER, or VIEWER / MEMBER / ADMIN from the shared list
    const myRole = boards.find((b) => b.id === boardId)?.role ?? null;

    return {
        boards, listLoaded, board, setBoard, setColumns, error, setError, loadBoardList, markMissing, nextBoardId, myRole,
    };
}
