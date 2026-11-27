import { useRef, useState } from 'react';
import { DRAG_MIME } from '../constants';

/**
 * Dragging cards to another column, or up and down inside a column, with highlighting:
 *  - the dragged card fades, the column under the pointer lights up;
 *  - a line shows where the card will land (in the manual order only: when the cards are sorted by a field,
 *    the sort decides the place, so a card dropped on another column simply joins it);
 *  - the moved card flashes once it lands (see useTaskActions.moveTask).
 *
 * The place is worked out from the pointer and the cards of the column (each card carries data-card-index),
 * so the gaps between the cards and the empty end of a column count too.
 * onMove(taskId, columnId, index): index counted without the card itself, null = at the end.
 */
export function useDragAndDrop({ manualOrder, onMove }) {
    const dragged = useRef(null);                   // { taskId, columnId, index }: known at once, for the handlers
    const aimed = useRef(null);                     // the last place under the pointer, for the drop handler
    const [origin, setOrigin] = useState(null);     // the same, for drawing (set a frame later, see startDrag)
    const [target, setTarget] = useState(null);     // { columnId, index }; index null when sorted

    const startDrag = (e, task, columnId, index) => {
        e.dataTransfer.setData(DRAG_MIME, task.id);
        e.dataTransfer.effectAllowed = 'move';
        const from = { taskId: task.id, columnId, index };
        dragged.current = from;
        // the browser takes the picture of the dragged card right after this handler: fade the card a frame later
        requestAnimationFrame(() => {
            if (dragged.current === from) setOrigin(from);
        });
    };

    const endDrag = () => {
        dragged.current = null;
        aimed.current = null;
        setOrigin(null);
        setTarget(null);
    };

    const aim = (columnId, index) => {
        aimed.current = { columnId, index };
        setTarget((current) => (current && current.columnId === columnId && current.index === index
            ? current
            : { columnId, index }));
    };

    const overColumn = (e, columnId) => {
        if (!dragged.current) return; // not one of our cards (a file, a text ...): no drop here
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (!manualOrder) {
            aim(columnId, null);
            return;
        }
        const cards = e.currentTarget.querySelectorAll('[data-card-index]');
        let index = cards.length;
        for (const card of cards) {
            const box = card.getBoundingClientRect();
            if (e.clientY < box.top + box.height / 2) {
                index = Number(card.dataset.cardIndex);
                break;
            }
        }
        aim(columnId, index);
    };

    const leaveColumn = (e, columnId) => {
        // dragleave also fires when the pointer goes onto a card inside the column: only a real exit counts
        if (e.currentTarget.contains(e.relatedTarget)) return;
        if (aimed.current && aimed.current.columnId === columnId) aimed.current = null;
        setTarget((current) => (current && current.columnId === columnId ? null : current));
    };

    const drop = (e, columnId) => {
        const from = dragged.current;
        if (!from) return;
        e.preventDefault();
        // the ref, not the state: the last dragover may not have been drawn yet
        const place = aimed.current;
        const at = place && place.columnId === columnId ? place.index : null;
        endDrag();
        const sameColumn = from.columnId === columnId;
        if (at === null) {
            if (!sameColumn) onMove(from.taskId, columnId, null); // sorted view: the card joins the column
            return;
        }
        const index = sameColumn && from.index < at ? at - 1 : at; // the server counts without the card too
        if (sameColumn && index === from.index) return;           // dropped where it was
        onMove(from.taskId, columnId, index);
    };

    // the line is not drawn right above or below the dragged card: dropping there changes nothing
    const pointless = origin && target && target.index !== null && target.columnId === origin.columnId
        && (target.index === origin.index || target.index === origin.index + 1);

    return {
        draggingId: origin ? origin.taskId : null,
        overColumnId: origin && target ? target.columnId : null,
        dropLine: origin && target && target.index !== null && !pointless ? target : null,
        startDrag, endDrag, overColumn, leaveColumn, drop,
    };
}
