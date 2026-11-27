import { useCallback, useState } from 'react';
import { readSort, saveSort } from '../storage';

/** How the cards of the columns are sorted ({ field, dir }); the browser remembers the choice. */
export function useSortPreference() {
    const [sort, setSortState] = useState(readSort);

    const setSort = useCallback((next) => {
        setSortState(next);
        saveSort(next);
    }, []);

    return [sort, setSort];
}
