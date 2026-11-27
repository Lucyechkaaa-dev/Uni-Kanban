import { CUSTOM_COLOR_START, TASK_COLORS } from '../../constants';

/** The background of a card: none, one of the prepared colors, or any color from the browser's picker. */
export default function ColorPicker({ value, onChange, labelId }) {
    const custom = Boolean(value) && !TASK_COLORS.some((c) => c.value === value);

    return (
        <div className="color-picker" role="radiogroup" aria-labelledby={labelId}>
            <button
                type="button"
                role="radio"
                aria-checked={!value}
                className={`color-swatch color-none ${!value ? 'selected' : ''}`}
                title="No color"
                aria-label="No color"
                onClick={() => onChange(null)}
            />
            {TASK_COLORS.map((c) => (
                <button
                    key={c.value}
                    type="button"
                    role="radio"
                    aria-checked={value === c.value}
                    className={`color-swatch ${value === c.value ? 'selected' : ''}`}
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                    aria-label={c.label}
                    onClick={() => onChange(c.value)}
                />
            ))}
            <label
                className={`color-swatch color-custom ${custom ? 'selected' : ''}`}
                style={custom ? { backgroundColor: value } : undefined}
                title="Any color"
            >
                <input
                    type="color"
                    aria-label="Any color"
                    value={custom ? value : CUSTOM_COLOR_START}
                    onChange={(e) => onChange(e.target.value.toLowerCase())}
                />
            </label>
        </div>
    );
}
