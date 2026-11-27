// Every constant of the frontend lives here. Only values, no logic:
// components, hooks, models and api.js import what they need from this file.

// ---- backend and browser ----
export const API_BASE = '/api';
export const CLIENT_ID_HEADER = 'X-Client-Id';   // which browser tab sent a request (see api.js, CLIENT_ID)

// what the browser remembers between visits (see storage.js)
export const THEME_STORAGE_KEY = 'kanban-theme';
export const LAST_BOARD_STORAGE_KEY = 'kanban-last-board';
export const SORT_STORAGE_KEY = 'kanban-sort';

export const HTTP = Object.freeze({
    NO_CONTENT: 204,
    UNAUTHORIZED: 401,
    NOT_FOUND: 404,
});

// ---- addresses of the screens (react-router) ----
export const ROUTES = Object.freeze({
    LOGIN: '/login',
    REGISTER: '/register',
    BOARDS: '/boards',              // no board chosen: the page opens the last one (or the first one)
    BOARD: '/boards/:boardId?',     // the route pattern; links are made with boardPath(id) from utils.js
});

export const THEME = Object.freeze({
    LIGHT: 'light',
    DARK: 'dark',
});

// ---- cards ----
// the backend sends LOW / MEDIUM / HIGH, the screen shows Low / Medium / High
export const PRIORITIES = Object.freeze(['Low', 'Medium', 'High']);
export const PRIORITY_LABEL = Object.freeze({ LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' });
export const PRIORITY_RANK = Object.freeze({ High: 0, Medium: 1, Low: 2 }); // sorting: the most urgent first
export const DEFAULT_PRIORITY = 'Medium';

// tags: every board keeps its own (Board.tags); a new tag is typed after the fixed '#'
export const TAG_PREFIX = '#';
export const MAX_TAG_LENGTH = 32;      // '#' included, the same limit as the backend (BoardTag.MAX_NAME_LENGTH)
export const MAX_TAGS_PER_TASK = 10;

// the background of a card; null = the normal background
export const TASK_COLORS = Object.freeze([
    { value: '#ef4444', label: 'Red' },
    { value: '#f97316', label: 'Orange' },
    { value: '#eab308', label: 'Yellow' },
    { value: '#22c55e', label: 'Green' },
    { value: '#14b8a6', label: 'Teal' },
    { value: '#3b82f6', label: 'Blue' },
    { value: '#a855f7', label: 'Purple' },
    { value: '#ec4899', label: 'Pink' },
    { value: '#64748b', label: 'Gray' },
]);
export const CUSTOM_COLOR_START = '#3b82f6'; // what the "custom color" picker shows first

export const DESCRIPTION_PREVIEW_LENGTH = 30; // a card shows this many characters of the description ...
export const ELLIPSIS = '...';                // ... and then this
export const MAX_TITLE_LENGTH = 255;
export const MAX_BOARD_NAME_LENGTH = 100;     // the backend refuses longer board names
export const MAX_COMMENT_LENGTH = 4000;
export const FLASH_MS = 1200;                 // how long a card that has just moved (or changed) stays highlighted
export const DRAG_MIME = 'application/x-kanban-task';

// an empty card form: the "new card" form starts from it
export const EMPTY_TASK_FORM = Object.freeze({
    name: '',
    description: '',
    priority: DEFAULT_PRIORITY,
    tags: Object.freeze([]),
    date: '',
    assigneeId: null,
    color: null,
});

// ---- sorting the cards of the columns ----
export const SORT_FIELD = Object.freeze({
    MANUAL: 'manual',     // the order the cards were dragged into
    DUE_DATE: 'dueDate',
    PRIORITY: 'priority',
    ASSIGNEE: 'assignee',
});
export const SORT_LABELS = Object.freeze({
    [SORT_FIELD.MANUAL]: 'Manual order',
    [SORT_FIELD.DUE_DATE]: 'Due date',
    [SORT_FIELD.PRIORITY]: 'Priority',
    [SORT_FIELD.ASSIGNEE]: 'Assignee',
});
export const SORT_DIR = Object.freeze({ ASC: 'asc', DESC: 'desc' });
// what each direction means, for the button that turns it around ("asc" is the natural order of each field)
export const SORT_DIR_LABELS = Object.freeze({
    [SORT_FIELD.DUE_DATE]: { asc: 'Soonest first', desc: 'Latest first' },
    [SORT_FIELD.PRIORITY]: { asc: 'Highest first', desc: 'Lowest first' },
    [SORT_FIELD.ASSIGNEE]: { asc: 'A → Z', desc: 'Z → A' },
});
// sorting by assignee can bring one person's cards to the top: sort.assigneeId is that person's id,
// ASSIGNEE_NONE for the cards without an assignee, null for nobody in particular (everyone by name)
export const ASSIGNEE_NONE = 'none';
export const DEFAULT_SORT = Object.freeze({ field: SORT_FIELD.MANUAL, dir: SORT_DIR.ASC, assigneeId: null });

// ---- access to a board ----
// what the backend says about the current user on the open board (BoardDto.access)
export const ACCESS = Object.freeze({
    NONE: 'NONE',
    VIEW: 'VIEW',
    EDIT: 'EDIT',
    MANAGE: 'MANAGE',
});

// the role of a person on a board; OWNER is the creator, the rest are given in the Share dialog
export const ROLE = Object.freeze({
    OWNER: 'OWNER',
    ADMIN: 'ADMIN',
    MEMBER: 'MEMBER',
    VIEWER: 'VIEWER',
});

// roles that can be given to somebody, with what they allow (the Share dialog shows these texts)
export const ROLE_LABELS = Object.freeze({
    [ROLE.VIEWER]: 'Viewer (read only)',
    [ROLE.MEMBER]: 'Editor (works on cards)',
    [ROLE.ADMIN]: 'Admin (manages members)',
});
export const DEFAULT_GRANT_ROLE = ROLE.MEMBER;

// ---- Share dialog ----
export const SEARCH_DELAY_MS = 300;
export const MIN_SEARCH_LENGTH = 2;

// ---- live updates (Server-Sent Events) ----
export const LINK = Object.freeze({
    CONNECTING: 'connecting',
    LIVE: 'live',
    RECONNECTING: 'reconnecting',
});
export const LINK_LABEL = Object.freeze({
    [LINK.CONNECTING]: 'Connecting…',
    [LINK.LIVE]: 'Live',
    [LINK.RECONNECTING]: 'Reconnecting…',
});
export const EVENT_CHANGE = 'change';    // the name of the event the backend sends
// what changed (BoardChange.kind on the backend)
export const CHANGE_KIND = Object.freeze({
    TASK: 'task',    // one card: read that card
    MOVE: 'move',    // a card moved, the places of the cards around it changed: read the board
    BOARD: 'board',  // columns, name, members or tags: read the board and the list of boards
});

export const NOTICE_LIFETIME_MS = 4000;  // how long a message about another user stays on the screen
export const NOTICES_KEPT = 3;           // older messages are dropped when a new one comes

// ---- texts the logic shows (not the labels of the markup) ----
export const MESSAGES = Object.freeze({
    SERVER_UNREACHABLE: 'The server is not reachable. Is the backend running?',
    NO_BOARDS: 'You have no boards yet. Create one with “+” next to “My boards”.',
    BOARD_UNAVAILABLE: 'This board is no longer available to you',
    BOARD_NOT_FOUND: 'This board does not exist or is not shared with you',
    LOADING_BOARD: 'Loading the board…',
});
