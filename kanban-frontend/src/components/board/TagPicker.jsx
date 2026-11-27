import { useEffect, useRef, useState } from 'react';
import { MAX_TAG_LENGTH, MAX_TAGS_PER_TASK, TAG_PREFIX } from '../../constants';
import { cleanTagInput, sameTag } from '../../utils';

/**
 * The tags of a card: each one with "×", and "+" that opens a small list with the tags of the board and a field
 * for a new one. A card may have no tag at all. A new tag is typed after a fixed "#" that cannot be removed;
 * it becomes a tag of the board when the card is saved (the server adds it). onDeleteTag(name), if given,
 * deletes a tag from the board (and so from every card).
 */
export default function TagPicker({ value, boardTags, onChange, onDeleteTag, labelId }) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState('');
    const boxRef = useRef(null);
    const inputRef = useRef(null);

    // A click anywhere else closes the list. On "click", not "mousedown": the list sits inside the form, and closing it
    // on mousedown would move the button under the pointer (Save, a color) before the click lands on it.
    // composedPath: the clicked option may already be gone from the page when this runs.
    // Escape closes the list too, wherever the focus is, and the dialog stays open (caught on the way down,
    // before the dialog's own Escape handler sees it).
    useEffect(() => {
        if (!open) return undefined;
        const onClick = (e) => {
            if (boxRef.current && !e.composedPath().includes(boxRef.current)) {
                setOpen(false);
                setDraft('');
            }
        };
        const onKey = (e) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            setOpen(false);
            setDraft('');
        };
        document.addEventListener('click', onClick);
        document.addEventListener('keydown', onKey, true);
        return () => {
            document.removeEventListener('click', onClick);
            document.removeEventListener('keydown', onKey, true);
        };
    }, [open]);

    const full = value.length >= MAX_TAGS_PER_TASK;
    const typed = draft ? TAG_PREFIX + draft : '';
    const has = (list, name) => list.some((tag) => sameTag(tag, name));
    const offered = boardTags.filter((tag) => !has(value, tag)
        && (!draft || tag.toLowerCase().includes(draft.toLowerCase())));
    const known = typed && (has(boardTags, typed) || has(value, typed));

    const close = () => {
        setOpen(false);
        setDraft('');
    };

    const add = (name) => {
        setDraft('');
        if (full || has(value, name)) return;
        onChange([...value, name]);
        if (value.length + 1 >= MAX_TAGS_PER_TASK) close();
        else inputRef.current?.focus();
    };

    // the board's spelling wins: "#api" typed on a board that has "#API" adds "#API"
    const addTyped = () => {
        if (!typed) return;
        add(boardTags.find((tag) => sameTag(tag, typed)) ?? typed);
    };

    const remove = (name) => onChange(value.filter((tag) => tag !== name));

    const deleteFromBoard = (name) => {
        if (window.confirm(`Delete the tag ${name} from this board? It is removed from every card that has it.`)) {
            onDeleteTag(name);
        }
    };

    return (
        <div className="tag-picker" ref={boxRef}>
            <div className="tag-chips" role="group" aria-labelledby={labelId}>
                {value.map((tag) => (
                    <span key={tag} className="custom-tag tag-chip">
                        {tag}
                        <button type="button" className="tag-remove" aria-label={`Remove ${tag}`} onClick={() => remove(tag)}>
                            ×
                        </button>
                    </span>
                ))}
                <button
                    type="button"
                    className="tag-add"
                    aria-label="Add a tag"
                    aria-expanded={open}
                    title={full ? `A card can have at most ${MAX_TAGS_PER_TASK} tags` : 'Add a tag'}
                    disabled={full}
                    onClick={() => (open ? close() : setOpen(true))}
                >
                    +
                </button>
                {value.length === 0 && !open && <span className="field-hint">No tags</span>}
            </div>

            {open && (
                <div className="tag-popover">
                    <div className="tag-input">
                        <span className="tag-prefix" aria-hidden="true">{TAG_PREFIX}</span>
                        <input
                            ref={inputRef}
                            className="tag-input-field"
                            aria-label={`New tag, after ${TAG_PREFIX}`}
                            placeholder="new tag"
                            autoFocus
                            maxLength={MAX_TAG_LENGTH - TAG_PREFIX.length}
                            value={draft}
                            onChange={(e) => setDraft(cleanTagInput(e.target.value))}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault(); // add the tag, do not save the whole card
                                    addTyped();
                                }
                            }}
                        />
                    </div>
                    <ul className="tag-options">
                        {draft && !known && (
                            <li>
                                <button type="button" className="tag-option-create" onClick={addTyped}>
                                    + Create <b>{typed}</b>
                                </button>
                            </li>
                        )}
                        {offered.map((tag) => (
                            <li key={tag} className="tag-option">
                                <button type="button" className="tag-option-name" onClick={() => add(tag)}>{tag}</button>
                                {onDeleteTag && (
                                    <button
                                        type="button"
                                        className="tag-option-delete"
                                        title="Delete this tag from the board"
                                        aria-label={`Delete ${tag} from the board`}
                                        onClick={() => deleteFromBoard(tag)}
                                    >
                                        🗑
                                    </button>
                                )}
                            </li>
                        ))}
                        {!draft && offered.length === 0 && (
                            <li className="field-hint tag-options-empty">Type a new tag and press Enter</li>
                        )}
                    </ul>
                </div>
            )}
        </div>
    );
}
