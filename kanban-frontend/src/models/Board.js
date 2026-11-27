import { ACCESS, ROLE } from '../constants';
import { sameTag } from '../utils';
import { Column } from './Column';
import { Member } from './Member';

const byName = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' });

/** A board with its columns and cards, its tags and the people with access. Backend: BoardDto. */
export class Board {
    /**
     * @param {{
     *   id: string,
     *   name: string,
     *   description: string,
     *   access: 'NONE' | 'VIEW' | 'EDIT' | 'MANAGE',
     *   owner: boolean,
     *   columns: Column[],
     *   tags: string[],
     *   members: Member[]
     * }} fields
     */
    constructor({ id, name, description, access, owner, columns, tags, members }) {
        this.id = id;                   // UUID as text
        this.name = name;
        this.description = description; // "" if none
        this.access = access;           // what this user may do here
        this.owner = owner;             // true if this user created the board
        this.columns = columns;         // Column[]
        this.tags = tags;               // the tags the board offers: ["#API", "#Bug"]
        this.members = members;         // Member[], the owner first
    }

    static fromApi(dto) {
        return new Board({
            id: dto.id,
            name: dto.name,
            description: dto.description || '',
            access: dto.access,
            owner: dto.owner,
            columns: dto.columns.map(Column.fromApi),
            tags: dto.tags || [],
            members: (dto.members || []).map(Member.fromApi),
        });
    }

    /** A copy with some fields changed. */
    with(changes) {
        return new Board({ ...this, ...changes });
    }

    withColumns(columns) {
        return this.with({ columns });
    }

    /** Rename, share and manage members are for those with the MANAGE access. */
    get canManage() {
        return this.access === ACCESS.MANAGE;
    }

    /** Everybody except the read-only viewers works on cards: creates, edits, moves, comments. */
    get canEdit() {
        return this.access === ACCESS.EDIT || this.access === ACCESS.MANAGE;
    }

    /** The people a card can be given to: everybody with access except the viewers (the server checks the same). */
    get assignees() {
        return this.members.filter((m) => m.role !== ROLE.VIEWER);
    }

    /**
     * The people to choose from when sorting by assignee, with how many cards each one has here:
     * everybody a card can be given to, and those who still have cards although they lost the access.
     * The current user comes first, the rest by name. unassigned = the number of cards without an assignee.
     */
    assigneeSummary(currentUserId) {
        const names = new Map(this.assignees.map((m) => [m.userId, m.username]));
        const counts = new Map();
        let unassigned = 0;
        for (const col of this.columns) {
            for (const task of col.tasks) {
                if (!task.assigneeId) {
                    unassigned += 1;
                    continue;
                }
                counts.set(task.assigneeId, (counts.get(task.assigneeId) ?? 0) + 1);
                if (!names.has(task.assigneeId)) names.set(task.assigneeId, task.assigneeName ?? '?');
            }
        }
        const people = [...names]
            .map(([id, name]) => ({ id, name, count: counts.get(id) ?? 0, me: id === currentUserId }))
            .sort((a, b) => (a.me !== b.me ? (a.me ? -1 : 1) : byName(a.name, b.name)));
        return { people, unassigned };
    }

    hasColumn(columnId) {
        return this.columns.some((col) => col.id === columnId);
    }

    findTask(taskId) {
        for (const col of this.columns) {
            const task = col.tasks.find((t) => t.id === taskId);
            if (task) return task;
        }
        return null;
    }

    /** One card changed by a function (task -> new task); the rest of the board stays as it is. */
    withTask(taskId, change) {
        return this.withColumns(this.columns.map((col) => (col.tasks.some((t) => t.id === taskId)
            ? col.withTasks(col.tasks.map((t) => (t.id === taskId ? change(t) : t)))
            : col)));
    }

    /**
     * Puts one card where the server says it is. A card that stays in its column keeps its place on the screen;
     * a new card, or one in another column, goes in by the position of the server. card === null removes the card.
     */
    withCardPlaced(taskId, card) {
        const current = this.findTask(taskId);
        if (card && current && current.columnId === card.columnId) {
            return this.withTask(taskId, () => card);
        }
        const stripped = this.columns.map((col) => (col.tasks.some((t) => t.id === taskId)
            ? col.withTasks(col.tasks.filter((t) => t.id !== taskId))
            : col));
        if (!card) return this.withColumns(stripped);
        return this.withColumns(stripped.map((col) => (col.id !== card.columnId ? col : col.withTasks(
            [...col.tasks, card].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        ))));
    }

    /**
     * The card at a new place: index in the target column counted without the card itself, null = at the end.
     * The cards of the target column are numbered 0, 1, 2 ... again, exactly as the server does it.
     */
    withCardMoved(taskId, columnId, index) {
        const card = this.findTask(taskId);
        if (!card || !this.hasColumn(columnId)) return this;
        const moved = card.with({ columnId });
        return this.withColumns(this.columns.map((col) => {
            const rest = col.tasks.filter((t) => t.id !== taskId);
            if (col.id !== columnId) return rest.length === col.tasks.length ? col : col.withTasks(rest);
            const place = index === null || index < 0 || index > rest.length ? rest.length : index;
            const ordered = [...rest.slice(0, place), moved, ...rest.slice(place)];
            return col.withTasks(ordered.map((t, i) => (t.position === i ? t : t.with({ position: i }))));
        }));
    }

    /** The board with these tags among its tags (the server adds them when a card with new tags is saved). */
    withTagsAdded(names) {
        const missing = names.filter((name) => !this.tags.some((tag) => sameTag(tag, name)));
        return missing.length === 0 ? this : this.with({ tags: [...this.tags, ...missing].sort(byName) });
    }

    /** The board without the tag, on the board and on every card (as the server deletes it). */
    withoutTag(name) {
        const keep = (tag) => !sameTag(tag, name);
        return this.with({
            tags: this.tags.filter(keep),
            columns: this.columns.map((col) => (col.tasks.some((t) => !t.tags.every(keep))
                ? col.withTasks(col.tasks.map((t) => (t.tags.every(keep) ? t : t.with({ tags: t.tags.filter(keep) }))))
                : col)),
        });
    }
}
