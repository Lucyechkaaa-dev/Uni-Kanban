import { useEffect } from 'react';
import './Modal.css';

/**
 * A dialog over the page. Escape closes it; a click on the dark background closes it too, unless the dialog
 * holds a form being filled in (closeOnBackdrop = false), where a stray click must not throw the input away.
 */
export default function Modal({ label, onClose, closeOnBackdrop = true, wide = false, children }) {
    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div
            className="modal-overlay"
            // mousedown, not click: selecting text in the dialog and letting go outside must not close it
            onMouseDown={(e) => {
                if (closeOnBackdrop && e.target === e.currentTarget) onClose();
            }}
        >
            <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={label}>
                {children}
            </div>
        </div>
    );
}

/** The top line of a dialog: a title (or anything) on the left and the close button on the right. */
export function ModalHeader({ children, onClose }) {
    return (
        <div className="modal-header">
            <div className="modal-header-text">{children}</div>
            <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>✕</button>
        </div>
    );
}
