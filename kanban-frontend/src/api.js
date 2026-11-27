// The only file that talks to the backend. Components and hooks call api.something() and never see fetch or URLs.
// The browser asks its own address (/api/...); Vite forwards that to the backend (see vite.config.js).
//
// The login is a cookie (KANBAN_SESSION): the backend sets it after login, the browser sends it back by itself
// with every request. The cookie is HttpOnly, so this code cannot even read it. That is why there is
// no token to keep or to attach here (and nothing in localStorage that a stolen script could copy).
//
// The structures of the data (User, Task, Column, Board ...) are classes in ./models; they also translate
// the names of the backend (title, number ...) into the names the screen uses (name, code ...).

import { API_BASE, CLIENT_ID_HEADER, HTTP, MESSAGES } from './constants';
import { Board, BoardSummary, Comment, Member, Task, User } from './models';
import { makeId } from './utils';

export class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

/**
 * A random id of this browser tab. Every request carries it, and every live event says which tab caused it:
 * this tab already shows its own changes, so it skips their echo instead of reading them again (useBoardEvents).
 * crypto.randomUUID exists only on https and localhost; the fallback is just as good for telling tabs apart.
 */
export const CLIENT_ID = globalThis.crypto?.randomUUID?.() ?? makeId().replace(/[^A-Za-z0-9-]/g, '');

// App.jsx sets this: called when the backend says "401" in the middle of the work
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (handler) => {
    onUnauthorized = handler;
};

// Reads (GET) of the same address that are under way share one request. React runs the effects of a page twice
// in development (StrictMode), and several parts of the page may ask for the same thing at the same moment:
// without this, the dev tools show every request twice. A change (POST, PUT, DELETE) ends the sharing,
// so a read that starts after a change always gets a fresh answer.
const pendingReads = new Map(); // path -> Promise of the answer

function request(method, path, body) {
    if (method !== 'GET') {
        pendingReads.clear();
        return send(method, path, body);
    }
    let pending = pendingReads.get(path);
    if (!pending) {
        pending = send(method, path).finally(() => {
            if (pendingReads.get(path) === pending) pendingReads.delete(path);
        });
        pendingReads.set(path, pending);
    }
    return pending;
}

async function send(method, path, body) {
    const headers = { [CLIENT_ID_HEADER]: CLIENT_ID };
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let response;
    try {
        response = await fetch(`${API_BASE}${path}`, {
            method,
            headers,
            credentials: 'same-origin', // send the session cookie (the default, written out on purpose)
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
    } catch {
        throw new ApiError(0, MESSAGES.SERVER_UNREACHABLE);
    }

    if (response.status === HTTP.NO_CONTENT) return null;

    const data = await response.json().catch(() => null);
    if (!response.ok) {
        // 401 outside /auth/ means "the login is gone": back to the login page.
        // /auth/* is excluded: a wrong password is also 401
        if (response.status === HTTP.UNAUTHORIZED && !path.startsWith('/auth/')) {
            onUnauthorized();
        }
        throw new ApiError(response.status, (data && data.error) || `Request failed (${response.status})`);
    }
    return data;
}

export const api = {
    // register and login answer with the user and set the login cookie
    register: async (username, email, password) =>
        User.fromApi(await request('POST', '/auth/register', { username, email, password })),

    login: async (email, password) => User.fromApi(await request('POST', '/auth/login', { email, password })),

    logout: () => request('POST', '/auth/logout'),

    // who am I: resolves with the user if the browser has a valid session, rejects with 401 if not
    me: async () => User.fromApi(await request('GET', '/auth/me')),

    // the boards the user owns, then the boards shared with the user (role = VIEWER, MEMBER or ADMIN)
    async boardList() {
        const [mine, shared] = await Promise.all([request('GET', '/boards'), request('GET', '/boards/shared')]);
        return [...mine.map(BoardSummary.fromOwned), ...shared.map(BoardSummary.fromShared)];
    },

    // a new board of the user, with the default columns
    createBoard: async (name) => BoardSummary.fromOwned(await request('POST', '/boards', { name })),

    async board(id) {
        return Board.fromApi(await request('GET', `/boards/${id}`));
    },

    renameBoard: (id, name) => request('PUT', `/boards/${id}`, { name }),

    // a tag off the board and off all its cards
    deleteTag: (boardId, name) => request('DELETE', `/boards/${boardId}/tags?name=${encodeURIComponent(name)}`),

    // one card as the server stores it now (for live updates)
    card: async (id) => Task.fromApi(await request('GET', `/tasks/${id}`)),

    // live updates: a stream that says "change" whenever the board changed (see BoardEventsController)
    eventsUrl: (id) => `${API_BASE}/boards/${id}/events`,

    // sharing: who has access to a board, and who can be added
    async members(boardId) {
        return (await request('GET', `/boards/${boardId}/members`)).map(Member.fromApi);
    },

    addMember: (boardId, userId, role) => request('POST', `/boards/${boardId}/members`, { userId, role }),

    changeMemberRole: (boardId, userId, role) => request('PUT', `/boards/${boardId}/members/${userId}`, { role }),

    removeMember: (boardId, userId) => request('DELETE', `/boards/${boardId}/members/${userId}`),

    async searchUsers(query) {
        return (await request('GET', `/users/search?q=${encodeURIComponent(query)}`)).map(User.fromApi);
    },

    // the number (TASK-5) and the id are given by the server, so a new card is shown from the answer
    createTask: async (columnId, form) =>
        Task.fromApi(await request('POST', `/columns/${columnId}/tasks`, Task.toRequest(form))),

    // the answer is the card as stored (tags in the spelling of the board, the name of the assignee ...)
    updateTask: async (id, form) => Task.fromApi(await request('PUT', `/tasks/${id}`, Task.toRequest(form))),

    // position: the place in the column (0 = on top, counted without the card), null = at the end
    moveTask: (id, columnId, position) => request('PUT', `/tasks/${id}/move`, { columnId, position }),

    deleteTask: (id) => request('DELETE', `/tasks/${id}`),

    // comments under a card, oldest first
    async comments(taskId) {
        return (await request('GET', `/tasks/${taskId}/comments`)).map(Comment.fromApi);
    },

    addComment: async (taskId, text) => Comment.fromApi(await request('POST', `/tasks/${taskId}/comments`, { text })),

    deleteComment: (id) => request('DELETE', `/comments/${id}`),
};
