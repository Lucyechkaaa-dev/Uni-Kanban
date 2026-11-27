import { useEffect, useRef, useState } from 'react';
import { api, CLIENT_ID } from '../api';
import { CHANGE_KIND, EVENT_CHANGE, HTTP, LINK, NOTICE_LIFETIME_MS, NOTICES_KEPT } from '../constants';
import { makeId } from '../utils';

/**
 * Live updates, like a shared Trello board (the backend sends them as Server-Sent Events):
 *  - a card change updates only that card (no redraw, the open dialog and the scroll stay as they are);
 *  - a moved card, or a structural change (columns, name, members, tags), reloads the board;
 *  - the echo of a change made in this very tab is skipped: the screen already shows it (CLIENT_ID);
 *  - after a dropout, the board is reloaded, since events sent while disconnected are not replayed;
 *  - every server read waits for our own pending saves (enqueue), so it never shows an older state than we sent.
 * A card someone else changed or moved is highlighted for a moment (flash).
 *
 * Returns the state of the connection (link) and the short messages about what other users did (notices).
 */
export function useBoardEvents({ boardId, board, username, enqueue, setBoard, refreshList, onBoardGone, flash, setError }) {
    const [link, setLink] = useState(LINK.CONNECTING);
    const [notices, setNotices] = useState([]); // { id, text }

    // Keep the latest board for the live handlers (they run outside render).
    const boardRef = useRef(null);
    useEffect(() => {
        boardRef.current = board;
    }, [board]);

    useEffect(() => {
        if (!boardId) return undefined;
        let active = true;
        let wasDown = false;
        let source = null;

        const notify = (text) => {
            const id = makeId();
            setNotices((list) => [...list.slice(-NOTICES_KEPT), { id, text }]);
            setTimeout(() => setNotices((list) => list.filter((n) => n.id !== id)), NOTICE_LIFETIME_MS);
        };

        const reloadBoard = (afterLoad) => enqueue(async () => {
            try {
                const fresh = await api.board(boardId);
                if (!active) return;
                setBoard(fresh);
                if (afterLoad) afterLoad(fresh);
            } catch (err) {
                if (!active) return;
                if (err.status === HTTP.NOT_FOUND) onBoardGone(boardId); // unshared or deleted: another board opens
                else setError(err.message);
            }
        });

        const refreshCard = (taskId, actor) => enqueue(async () => {
            let card = null;
            try {
                card = await api.card(taskId);
            } catch (err) {
                if (err.status !== HTTP.NOT_FOUND) {
                    if (active) setError(err.message);
                    return;
                }
            }
            if (!active) return;

            const known = boardRef.current;
            if (card && known && !known.hasColumn(card.columnId)) {
                // a column we do not know yet (added by someone else): take the whole board
                reloadBoard();
                return;
            }
            setBoard((current) => (current ? current.withCardPlaced(taskId, card) : current));
            if (card) flash(taskId);
            if (actor) notify(card ? `${actor} changed “${card.name}”` : `${actor} deleted a card`);
        });

        const onChange = (event) => {
            let change;
            try {
                change = JSON.parse(event.data);
            } catch {
                return;
            }
            if (change.source && change.source === CLIENT_ID) return; // made here: already on the screen
            const otherUser = change.actor && change.actor !== username ? change.actor : null;

            if (change.kind === CHANGE_KIND.TASK) {
                refreshCard(change.taskId, otherUser);
            } else if (change.kind === CHANGE_KIND.MOVE) {
                reloadBoard((fresh) => {
                    const card = fresh.findTask(change.taskId);
                    if (!card) return;
                    flash(card.id);
                    if (otherUser) notify(`${otherUser} moved “${card.name}”`);
                });
            } else {
                reloadBoard();
                refreshList();
            }
        };

        // Connect a moment later: in development React runs this effect twice in a row (StrictMode), and the first
        // connection would be opened only to be closed at once (a cancelled duplicate in the dev tools).
        const connectTimer = setTimeout(() => {
            source = new EventSource(api.eventsUrl(boardId));
            source.onopen = () => {
                setLink(LINK.LIVE);
                if (wasDown) {
                    wasDown = false;
                    reloadBoard();   // we may have missed changes while disconnected
                    refreshList();
                }
            };
            source.onerror = () => {
                wasDown = true;
                setLink(LINK.RECONNECTING); // EventSource retries by itself
            };
            source.addEventListener(EVENT_CHANGE, onChange);
        }, 0);

        return () => {
            active = false;
            clearTimeout(connectTimer);
            if (source) source.close();
        };
    }, [boardId, username, enqueue, setBoard, refreshList, onBoardGone, flash, setError]);

    return { link, notices };
}
