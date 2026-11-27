// What the browser remembers between visits (localStorage): the last open board and the sort order.
// The theme is kept by App.jsx and index.html under THEME_STORAGE_KEY.
import { DEFAULT_SORT, LAST_BOARD_STORAGE_KEY, SORT_DIR, SORT_FIELD, SORT_STORAGE_KEY } from './constants';

// localStorage can be switched off (private mode, strict settings): then nothing is remembered
const read = (key) => {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
};
const write = (key, value) => {
    try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
    } catch {
        /* nothing is remembered */
    }
};

export const lastBoardId = () => read(LAST_BOARD_STORAGE_KEY);
export const rememberBoard = (id) => write(LAST_BOARD_STORAGE_KEY, id);
export const forgetBoard = (id) => {
    if (lastBoardId() === id) write(LAST_BOARD_STORAGE_KEY, null);
};

/** { field, dir, assigneeId } as saved, or the default when nothing (or nothing valid) is saved. */
export const readSort = () => {
    try {
        const saved = JSON.parse(read(SORT_STORAGE_KEY));
        if (Object.values(SORT_FIELD).includes(saved?.field) && Object.values(SORT_DIR).includes(saved?.dir)) {
            const assigneeId = typeof saved.assigneeId === 'string' && saved.assigneeId ? saved.assigneeId : null;
            return { field: saved.field, dir: saved.dir, assigneeId };
        }
    } catch {
        /* not JSON: the default */
    }
    return DEFAULT_SORT;
};
export const saveSort = (sort) => write(SORT_STORAGE_KEY, JSON.stringify(sort));
