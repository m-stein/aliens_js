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
     *   bulletImg: import('jet/image_file.js').ImageFile,
     *   bulletSound: import('jet/audio_file.js').AudioFile,
     *   laserSound: import('jet/audio_file.js').AudioFile,
     *   getTargetPosition: () => Vector2 | null,
     *   explosionSound: import('jet/audio_file.js').AudioFile,
     *   explosionImg: import('jet/image_file.js').ImageFile,
     *   minSpawnTimeoutMs: number,
     *   maxSpawnTimeoutMs: number,
     *   minFireTimeoutMs: number,
     *   maxFireTimeoutMs: number,
     *   maxOrbs: number
     * }} args
     */
    constructor(args) {
        super(new Vector2(0, 0), 'OrbWave');
        this._dstRect = args.dstRect;
        this._orbImg = args.orbImg;
        this._bulletImg = args.bulletImg;
        // The wave owns its loop independently of Boss0 and other waves.
        this._bulletSound = /** @type {HTMLAudioElement} */ (
            args.bulletSound.htmlElement.cloneNode(true)
        );
        this._bulletSound.volume = args.bulletSound.htmlElement.volume;
        this._bulletSound.muted = args.bulletSound.htmlElement.muted;
        this._bulletSound.loop = true;
        this._bulletSoundPlaying = false;
        this._laserSound = args.laserSound;
        this._getTargetPosition = args.getTargetPosition;
        this._explosionSound = args.explosionSound;
        this._explosionImg = args.explosionImg;
        this._minSpawnTimeoutMs = args.minSpawnTimeoutMs;
        this._maxSpawnTimeoutMs = args.maxSpawnTimeoutMs;
        this._minFireTimeoutMs = args.minFireTimeoutMs;
        this._maxFireTimeoutMs = args.maxFireTimeoutMs;
        this._maxOrbs = args.maxOrbs;
        this._spawnPending = false;
        this._spawningEnabled = true;
        /** @type {Orb[]} */
        this._orbs = [];
        /** @type {import('./orb_bullet.js').OrbBullet[]} */
        this._bullets = [];
        /** @type {{ bullet: import('./orb_bullet.js').OrbBullet, elapsedMs: number }[]} */
        this._pendingBullets = [];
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
     * @param {(bullet: import('./orb_bullet.js').OrbBullet) => void} actionFn
     */
    forEachBullet(actionFn) {
        for (let idx = this._bullets.length - 1; idx >= 0; idx--) {
            actionFn(this._bullets[idx]);
        }
    }

    /**
     * @param {import('./orb_bullet.js').OrbBullet} bullet
     */
    removeBullet(bullet) {
        const idx = this._bullets.indexOf(bullet);
        if (idx !== -1) {
            this._bullets.splice(idx, 1);
            this._updateBulletSound();
        }
        this.removeChild(bullet);
        this._finishWindDownIfPossible();
    }

    _updateBulletSound() {
        const hasBullets = this._bullets.length > 0;
        if (hasBullets === this._bulletSoundPlaying) {
            return;
        }
        if (hasBullets) {
            this._bulletSoundPlaying = true;
            // Removing the last bullet can interrupt a pending play request.
            this._bulletSound.play().catch(() => {});
        } else {
            this.stopSounds();
        }
    }

    stopSounds() {
        this._bulletSound.pause();
        this._bulletSound.currentTime = 0;
        this._bulletSoundPlaying = false;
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
        this._trySpawnPendingOrb();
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
     * @param {number} minFireTimeoutMs
     * @param {number} maxFireTimeoutMs
     * @param {number} maxOrbs
     */
    changeFireConfig(minFireTimeoutMs, maxFireTimeoutMs, maxOrbs) {
        this._minFireTimeoutMs = minFireTimeoutMs;
        this._maxFireTimeoutMs = maxFireTimeoutMs;
        this._maxOrbs = maxOrbs;
        this.forEachOrb((orb) =>
            orb.changeFireConfig(minFireTimeoutMs, maxFireTimeoutMs)
        );
        this._trySpawnPendingOrb();
    }

    /**
     * @param {() => void} onFinished
     */
    windDown(onFinished) {
        this._spawningEnabled = false;
        this._spawnPending = false;
        this._spawnTimeout.set(0);
        this.removeChild(this._spawnTimeout);
        this._onWindDownFinished = onFinished;
        this.forEachOrb((orb) => orb.retreat(this.removeOrb));
        this._finishWindDownIfPossible();
    }

    /**
     * @param {number} elapsedMs
     */
    update(elapsedMs) {
        this.updateChildren(elapsedMs);
        // New shots only advance by the time left after firing in this update.
        for (const { bullet, elapsedMs } of this._pendingBullets) {
            bullet.update(elapsedMs);
            this._bullets.push(bullet);
            this.addChild(bullet);
        }
        this._pendingBullets = [];
        this.forEachBullet((bullet) => {
            if (bullet.outOfSight()) {
                this.removeBullet(bullet);
            }
        });
        this._updateBulletSound();
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        this.drawChildren(drawingContext);
    }

    _spawnOrb = () => {
        if (!this._spawningEnabled) {
            return;
        }
        const numAliveOrbs = this._orbs.filter((orb) =>
            orb.vulnerable()
        ).length;
        if (numAliveOrbs >= this._maxOrbs) {
            this._spawnPending = true;
            return;
        }
        this._spawnPending = false;
        const orb = new Orb({
            envRect: this._dstRect,
            orbImg: this._orbImg,
            bulletImg: this._bulletImg,
            laserSound: this._laserSound,
            getTargetPosition: this._getTargetPosition,
            addBulletFn: (bullet, elapsedMs) => {
                this._pendingBullets.push({ bullet, elapsedMs });
            },
            explosionSound: this._explosionSound,
            explosionImg: this._explosionImg,
            minFireTimeoutMs: this._minFireTimeoutMs,
            maxFireTimeoutMs: this._maxFireTimeoutMs,
            onExplosionStarted: this._trySpawnPendingOrb,
        });
        this._orbs.push(orb);
        this.addChild(orb);
        this._spawnTimeout.set(
            randomInt(this._minSpawnTimeoutMs, this._maxSpawnTimeoutMs)
        );
    };

    _trySpawnPendingOrb = () => {
        if (this._spawnPending) {
            this._spawnOrb();
        }
    };

    _finishWindDownIfPossible() {
        if (
            this._onWindDownFinished === null ||
            this._orbs.length > 0 ||
            this._bullets.length > 0 ||
            this._pendingBullets.length > 0
        ) {
            return;
        }
        const onFinished = this._onWindDownFinished;
        this._onWindDownFinished = null;
        onFinished();
    }
}
