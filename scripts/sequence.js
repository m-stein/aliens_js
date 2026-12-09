import { GameObject } from 'jet/game_object.js';
import { Vector2 } from 'jet/vector_2.js';

export class Sequence extends GameObject {
    /**
     * Entries run in the given order; ms is the delay after the previous entry
     * (or after the sequence starts for the first entry).
     * until optionally holds an entry at its delay until a condition is met.
     * Time spent waiting does not shorten subsequent entries.
     * @param {{ ms: number, fn: () => void, until?: () => boolean }[]} entries
     */
    constructor(entries = []) {
        super(new Vector2(0, 0), 'Sequence');

        this._entries = [...entries];
        this._elapsedMs = 0;
        this._nextEntryIdx = 0;
    }

    /**
     * @param {number} elapsedMs
     */
    update(elapsedMs) {
        this._elapsedMs += elapsedMs;

        while (
            this._nextEntryIdx < this._entries.length &&
            this._entries[this._nextEntryIdx].ms <= this._elapsedMs
        ) {
            const entry = this._entries[this._nextEntryIdx];
            if (entry.until && !entry.until()) {
                this._elapsedMs = entry.ms;
                return;
            }
            this._elapsedMs -= entry.ms;
            this._nextEntryIdx++;
            entry.fn();
        }
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} _drawingContext
     */
    draw(_drawingContext) {}
}
