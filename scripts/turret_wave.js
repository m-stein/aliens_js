import { GameObject } from 'jet/game_object.js';
import { randomInt } from 'jet/math.js';
import { Timeout } from 'jet/timeout.js';
import { Vector2 } from 'jet/vector_2.js';
import { Turret } from './turret.js';

export class TurretWave extends GameObject {
    /**
     * @param {{
     *   dstRect: import('jet/rectangle.js').Rectangle,
     *   bulletImg: import('jet/image_file.js').ImageFile,
     *   turretImg: import('jet/image_file.js').ImageFile,
     *   explosionSound: import('jet/audio_file.js').AudioFile,
     *   explosionImg: import('jet/image_file.js').ImageFile,
     *   minSpawnTimeoutMs: number,
     *   maxSpawnTimeoutMs: number,
     *   fireIntervalMs: number
     * }} args
     */
    constructor(args) {
        super(new Vector2(0, 0), 'TurretWave');
        this._dstRect = args.dstRect;
        this._bulletImg = args.bulletImg;
        this._turretImg = args.turretImg;
        this._explosionSound = args.explosionSound;
        this._explosionImg = args.explosionImg;
        this._minSpawnTimeoutMs = args.minSpawnTimeoutMs;
        this._maxSpawnTimeoutMs = args.maxSpawnTimeoutMs;
        this._fireIntervalMs = args.fireIntervalMs;

        /** @type {Turret[]} */
        this._turrets = [];
        /** @type {import('./alien_bullet.js').AlienBullet[]} */
        this._bullets = [];
        this._windingDown = false;

        this._spawnTimeout = new Timeout(0, this._spawnTurret);
        this.addChild(this._spawnTimeout);
        this._spawnTurret();
    }

    /**
     * @param {(turret: Turret) => void} actionFn
     */
    forEachTurret(actionFn) {
        for (let idx = this._turrets.length - 1; idx >= 0; idx--) {
            actionFn(this._turrets[idx]);
        }
    }

    /**
     * @param {(bullet: import('./alien_bullet.js').AlienBullet) => void} actionFn
     */
    forEachBullet(actionFn) {
        for (let idx = this._bullets.length - 1; idx >= 0; idx--) {
            actionFn(this._bullets[idx]);
        }
    }

    /**
     * @param {Turret} turret
     */
    removeTurret = (turret) => {
        const idx = this._turrets.indexOf(turret);
        if (idx !== -1) {
            this._turrets.splice(idx, 1);
        }
        this.removeChild(turret);
    };

    /**
     * @param {import('./alien_bullet.js').AlienBullet} bullet
     */
    removeBullet(bullet) {
        const idx = this._bullets.indexOf(bullet);
        if (idx !== -1) {
            this._bullets.splice(idx, 1);
        }
        this.removeChild(bullet);
    }

    /**
     * @param {import('./alien_bullet.js').AlienBullet} bullet
     * @returns {boolean}
     */
    bulletOutOfSight(bullet) {
        const collider = bullet.collider();
        return (
            collider.right < this._dstRect.left ||
            collider.left > this._dstRect.right ||
            collider.bottom < this._dstRect.top ||
            collider.top > this._dstRect.bottom
        );
    }

    /**
     * @param {number} minSpawnTimeoutMs
     * @param {number} maxSpawnTimeoutMs
     */
    changeConfig(minSpawnTimeoutMs, maxSpawnTimeoutMs) {
        this._minSpawnTimeoutMs = minSpawnTimeoutMs;
        this._maxSpawnTimeoutMs = maxSpawnTimeoutMs;
    }

    windDown() {
        this._windingDown = true;
        this.removeChild(this._spawnTimeout);
    }

    windDownFinished() {
        return (
            this._windingDown &&
            this._turrets.length === 0 &&
            this._bullets.length === 0
        );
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

    _spawnTurret = () => {
        const turretSize = 32;
        const turret = new Turret({
            envRect: this._dstRect,
            position: new Vector2(
                randomInt(
                    this._dstRect.left,
                    this._dstRect.right - 2 * turretSize
                ),
                this._dstRect.top - turretSize
            ),
            addBulletFn: (bullet) => {
                this._bullets.push(bullet);
                this.addChild(bullet);
            },
            bulletImg: this._bulletImg,
            turretImg: this._turretImg,
            explosionSound: this._explosionSound,
            explosionImg: this._explosionImg,
            fireIntervalMs: this._fireIntervalMs,
        });
        this._turrets.push(turret);
        this.addChild(turret);
        this._spawnTimeout.set(this._newSpawnTimeoutMs());
    };

    /**
     * @returns {number}
     */
    _newSpawnTimeoutMs() {
        return randomInt(this._minSpawnTimeoutMs, this._maxSpawnTimeoutMs);
    }
}
