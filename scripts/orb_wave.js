import { GameObject } from 'jet/game_object.js';
import { Vector2 } from 'jet/vector_2.js';
import { Timeout } from 'jet/timeout.js';
import { randomInt } from 'jet/math.js';
import { Orb } from './orb.js';

export class OrbWave extends GameObject {
    /**
     * @param {{
     *   dstRect: import('jet/rectangle.js').Rectangle,
     *   orbImg: import('jet/image_file.js').ImageFile,
     *   explosionSound: import('jet/audio_file.js').AudioFile,
     *   explosionImg: import('jet/image_file.js').ImageFile,
     *   minSpawnTimeoutMs: number,
     *   maxSpawnTimeoutMs: number
     * }} args
     */
    constructor(args) {
        super(new Vector2(0, 0), 'OrbWave');
        this._dstRect = args.dstRect;
        this._orbImg = args.orbImg;
        this._explosionSound = args.explosionSound;
        this._explosionImg = args.explosionImg;
        this._minSpawnTimeoutMs = args.minSpawnTimeoutMs;
        this._maxSpawnTimeoutMs = args.maxSpawnTimeoutMs;
        /** @type {Orb[]} */
        this._orbs = [];
        /** @type {(() => void) | null} */
        this._onWindDownFinished = null;

        this._spawnTimeout = new Timeout(0, this._spawnOrb);
        this.addChild(this._spawnTimeout);
        this._spawnOrb();
    }

    /**
     * @param {(orb: Orb) => void} actionFn
     */
    forEachOrb(actionFn) {
        for (let idx = this._orbs.length - 1; idx >= 0; idx--) {
            actionFn(this._orbs[idx]);
        }
    }

    /**
     * @param {Orb} orb
     */
    removeOrb = (orb) => {
        const idx = this._orbs.indexOf(orb);
        if (idx !== -1) {
            this._orbs.splice(idx, 1);
        }
        this.removeChild(orb);
        this._finishWindDownIfPossible();
    };

    /**
     * @param {number} minSpawnTimeoutMs
     * @param {number} maxSpawnTimeoutMs
     */
    changeConfig(minSpawnTimeoutMs, maxSpawnTimeoutMs) {
        this._minSpawnTimeoutMs = minSpawnTimeoutMs;
        this._maxSpawnTimeoutMs = maxSpawnTimeoutMs;
    }

    /**
     * @param {() => void} onFinished
     */
    windDown(onFinished) {
        this.removeChild(this._spawnTimeout);
        this._onWindDownFinished = onFinished;
        this._finishWindDownIfPossible();
    }

    /**
     * @param {number} elapsedMs
     */
    update(elapsedMs) {
        this.updateChildren(elapsedMs);
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        this.drawChildren(drawingContext);
    }

    _spawnOrb = () => {
        const orb = new Orb({
            envRect: this._dstRect,
            orbImg: this._orbImg,
            explosionSound: this._explosionSound,
            explosionImg: this._explosionImg,
        });
        this._orbs.push(orb);
        this.addChild(orb);
        this._spawnTimeout.set(
            randomInt(this._minSpawnTimeoutMs, this._maxSpawnTimeoutMs)
        );
    };

    _finishWindDownIfPossible() {
        if (this._onWindDownFinished === null || this._orbs.length > 0) {
            return;
        }
        const onFinished = this._onWindDownFinished;
        this._onWindDownFinished = null;
        onFinished();
    }
}
