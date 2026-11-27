// Small helper functions without state. Constants are in constants.js.
import {
    ASSIGNEE_NONE, ELLIPSIS, MAX_TAG_LENGTH, PRIORITY_RANK, ROUTES, SORT_DIR, SORT_FIELD, TAG_PREFIX,
} from './constants';

/** "Nick Name" -> "NI": the letters in an avatar. */
export const initials = (name) => (name ? name.trim().slice(0, 2).toUpperCase() : '?');

/** true for null, undefined, "" and "   ". */
export const isBlank = (value) => !value || !value.trim();

/** Today as "2026-11-16" in the local time zone (the format of <input type="date">). */
export const getTodayLocal = () => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** A unique key for a short message on the screen. */
export const makeId = () => `${Date.now()}-${Math.random()}`;

/** The address of a board; without an id the page opens the last board. */
export const boardPath = (id) => (id ? `${ROUTES.BOARDS}/${id}` : ROUTES.BOARDS);

/**
 * The first max characters of a text and then "..." (characters as the user sees them: an emoji counts as one).
 * A shorter text comes back as it is.
 */
export const truncate = (text, max) => {
    if (!text) return '';
    const chars = Array.from(text);
    return chars.length > max ? `${chars.slice(0, max).join('').trimEnd()}${ELLIPSIS}` : text;
};

/** "2026-11-26T20:13:27Z" -> "26 Nov 2026, 22:13" in the language and time zone of the browser. */
export const formatDateTime = (iso) =>
    new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** What may follow the fixed '#' of a new tag: no spaces, no more '#' in front, not longer than the limit. */
export const cleanTagInput = (value) =>
    value.replace(/\s+/g, '').replace(/^#+/, '').slice(0, MAX_TAG_LENGTH - TAG_PREFIX.length);

/** "#API" and "#api" are the same tag (the backend thinks so too). */
export const sameTag = (a, b) => a.toLowerCase() === b.toLowerCase();

// the value a card is sorted by; null = no value, such cards always go last
const SORT_KEY = {
    [SORT_FIELD.DUE_DATE]: (task) => task.date || null, // "2026-11-20" sorts correctly as text
    [SORT_FIELD.PRIORITY]: (task) => PRIORITY_RANK[task.priority] ?? null,
    [SORT_FIELD.ASSIGNEE]: (task) => task.assigneeName || null,
};

const compareValues = (a, b) =>
    typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), undefined, { sensitivity: 'base' });

/** Is the card given to this person? assigneeId may be ASSIGNEE_NONE: the cards without an assignee. */
export const isAssignedTo = (task, assigneeId) =>
    (assigneeId === ASSIGNEE_NONE ? !task.assigneeId : task.assigneeId === assigneeId);

/**
 * The cards of a column in the chosen order. Cards with the same value keep the manual order (the sort is stable);
 * "manual" returns the cards as they are. Sorted by assignee with one person chosen (assigneeId),
 * that person's cards come first, then everybody else's by name.
 */
export function sortTasks(tasks, { field, dir, assigneeId = null }) {
    const key = SORT_KEY[field];
    if (!key) return tasks;
    const sign = dir === SORT_DIR.DESC ? -1 : 1;
    const chosen = field === SORT_FIELD.ASSIGNEE && assigneeId ? assigneeId : null;
    return [...tasks].sort((a, b) => {
        if (chosen) {
            const aChosen = isAssignedTo(a, chosen);
            const bChosen = isAssignedTo(b, chosen);
            if (aChosen !== bChosen) return aChosen ? -1 : 1;
            if (aChosen) return 0; // among themselves the chosen person's cards keep the manual order
        }
        const ka = key(a);
        const kb = key(b);
        if (ka === kb) return 0;
        if (ka === null) return 1;
        if (kb === null) return -1;
        return compareValues(ka, kb) * sign;
    });
}
