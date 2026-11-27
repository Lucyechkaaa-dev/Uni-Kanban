import { DEFAULT_PRIORITY, PRIORITY_LABEL } from '../constants';

/**
 * A card of the board, in the form the screen uses.
 * The backend calls the same thing TaskDto (title, number, dueDate ...): see fromApi and toRequest.
 * The card form uses the same names as the card (name, description, priority, tags, date, assigneeId, color),
 * so task.with(form) applies a form to a card.
 */
export class Task {
    /**
     * @param {{
     *   id: string,
     *   code: string,
     *   priority: 'Low' | 'Medium' | 'High',
     *   name: string,
     *   description: string,
     *   tags: string[],
     *   color: string | null,
     *   assigneeId: string | null,
     *   assigneeName: string | null,
     *   date: string,
     *   commentsCount: number,
     *   columnId?: string,
     *   position?: number
     * }} fields
     */
    constructor({ id, code, priority, name, description, tags, color, assigneeId, assigneeName, date, commentsCount,
        columnId, position }) {
        this.id = id;                       // UUID as text
        this.code = code;                   // "TASK-5"
        this.priority = priority;           // Low | Medium | High
        this.name = name;                   // the title
        this.description = description;     // "" if none
        this.tags = tags;                   // ["#API", "#Bug"], [] if none
        this.color = color;                 // the background, "#3b82f6", or null
        this.assigneeId = assigneeId;       // who works on it, null if nobody
        this.assigneeName = assigneeName;
        this.date = date;                   // the due date, "2026-11-20" or ""
        this.commentsCount = commentsCount;
        this.columnId = columnId;           // the column the server keeps the card in
        this.position = position;           // the place in the column, the server sorts by it
    }

    /** TaskDto of the backend -> Task. */
    static fromApi(dto) {
        return new Task({
            id: dto.id,
            code: `TASK-${dto.number}`,
            priority: PRIORITY_LABEL[dto.priority] || DEFAULT_PRIORITY,
            name: dto.title,
            description: dto.description || '',
            tags: dto.tags || [],
            color: dto.color || null,
            assigneeId: dto.assigneeId || null,
            assigneeName: dto.assigneeName || null,
            date: dto.dueDate || '',
            commentsCount: dto.commentsCount ?? 0,
            columnId: dto.columnId,
            position: dto.position,
        });
    }

    /** The card form of the screen -> the body the backend expects (empty values go as null, not as ""). */
    static toRequest(form) {
        return {
            title: form.name,
            description: form.description || null,
            priority: (form.priority || DEFAULT_PRIORITY).toUpperCase(),
            tags: form.tags || [],
            dueDate: form.date || null,
            assigneeId: form.assigneeId || null,
            color: form.color || null,
        };
    }

    /** The fields the card form edits, as the edit form starts. */
    toForm() {
        return {
            name: this.name,
            description: this.description,
            priority: this.priority,
            tags: [...this.tags],
            date: this.date,
            assigneeId: this.assigneeId,
            color: this.color,
        };
    }

    /** A copy with some fields changed. The state of React is never changed in place. */
    with(changes) {
        return new Task({ ...this, ...changes });
    }
}
