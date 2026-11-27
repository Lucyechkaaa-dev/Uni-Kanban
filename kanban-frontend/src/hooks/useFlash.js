import { useCallback, useState } from 'react';
import { FLASH_MS } from '../constants';

/**
 * Cards highlighted for a moment: the card just dropped somewhere, a card someone else has just changed or moved.
 * flash(taskId) lights it up for FLASH_MS; flashing.has(taskId) tells the card to show it.
 */
export function useFlash() {
    const [flashing, setFlashing] = useState(() => new Map()); // taskId -> a number, so a new flash restarts the time

    const flash = useCallback((taskId) => {
        const token = Math.random();
        setFlashing((current) => new Map(current).set(taskId, token));
        setTimeout(() => {
            setFlashing((current) => {
                if (current.get(taskId) !== token) return current; // flashed again in the meantime
                const rest = new Map(current);
                rest.delete(taskId);
                return rest;
            });
        }, FLASH_MS);
    }, []);

    return { flashing, flash };
}
