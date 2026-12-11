import { GameObject } from 'jet/game_object.js';
import { Vector2 } from 'jet/vector_2.js';

export class Sequence extends GameObject {
    /**
     * Entries run in order. delayMs is the delay after the previous entry
     * (or after the sequence starts for the first entry).
     * A when entry runs once its condition is true. Time spent waiting for
     * that condition does not shorten subsequent delays.
     * @param {(
     *   { delayMs: number, when?: never, fn: () => void } |
     *   { when: () => boolean, delayMs?: never, fn: () => void }
     * )[]} entries
     */
    constructor(entries = []) {
        super(new Vector2(0, 0), 'Sequence');

        for (const entry of entries) {
            const hasDelay = 'delayMs' in entry;
            const hasCondition = 'when' in entry;
            if (hasDelay === hasCondition) {
                throw new TypeError(
                    'Sequence entries must specify exactly one of delayMs or when'
                );
            }
        }

        this._entries = [...entries];
        this._elapsedMs = 0;
        this._nextEntryIdx = 0;
    }

    /**
     * @param {number} elapsedMs
     */
    update(elapsedMs) {
        this._elapsedMs += elapsedMs;

        while (this._nextEntryIdx < this._entries.length) {
            const entry = this._entries[this._nextEntryIdx];
            if (entry.delayMs !== undefined) {
                if (entry.delayMs > this._elapsedMs) {
                    return;
                }
                this._elapsedMs -= entry.delayMs;
            } else if (!entry.when()) {
                this._elapsedMs = 0;
                return;
            }
            this._nextEntryIdx++;
            entry.fn();
        }
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} _drawingContext
     */
    draw(_drawingContext) {}
}
