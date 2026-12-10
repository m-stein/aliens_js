import { GameObject } from 'jet/game_object.js';
import { Vector2 } from 'jet/vector_2.js';
import { Rectangle } from 'jet/rectangle.js';
import { Sprite } from 'jet/sprite.js';
import { TimedValue } from 'jet/timed_value.js';
import { createEnum } from 'jet/enum.js';
import { randomInt } from 'jet/math.js';
import {
    DRAW_COLLIDERS,
    DRAW_COLLIDERS_COLOR,
    HIT_FLASH_DURATION_MS,
    HIT_FLASH_FRAME_MS,
    ORB_BULLET_SPEED,
    ORB_BULLET_TURN_SPEED,
} from './parameters.js';
import { OrbBullet } from './orb_bullet.js';

const ORB_HOVER_AMPLITUDE = 4;
const ORB_HOVER_PERIOD_MS = 2000;
const ORB_HITS_TO_DESTROY = 5;

export class Orb extends GameObject {
    static State = createEnum({
        Alive: 0,
        Exploding: 1,
        Destroyed: 2,
    });

    /**
     * @param {{
     *   envRect: Rectangle,
     *   orbImg: import('jet/image_file.js').ImageFile,
     *   bulletImg: import('jet/image_file.js').ImageFile,
     *   laserSound: import('jet/audio_file.js').AudioFile,
     *   getTargetPosition: () => Vector2 | null,
     *   addBulletFn: (bullet: OrbBullet, elapsedSinceFiredMs: number) => void,
     *   explosionSound: import('jet/audio_file.js').AudioFile,
     *   explosionImg: import('jet/image_file.js').ImageFile,
     *   minFireTimeoutMs: number,
     *   maxFireTimeoutMs: number,
     *   onExplosionStarted?: () => void
     * }} args
     */
    constructor(args) {
        super(new Vector2(0, 0), 'Orb');
        if (
            !Number.isFinite(args.minFireTimeoutMs) ||
            !Number.isFinite(args.maxFireTimeoutMs) ||
            args.minFireTimeoutMs < 1 ||
            args.maxFireTimeoutMs < args.minFireTimeoutMs
        ) {
            throw new RangeError(
                'Fire timeouts must be finite, at least 1 ms and ordered'
            );
        }
        this._envRect = args.envRect;
        this._state = Orb.State.Alive;
        this._numHits = 0;
        this._hitRemainingMs = 0;
        this._speed = 100 / 1000;
        this._waitDurationMs = 2000;
        this._waitRemainingMs = 0;
        this._minFireTimeoutMs = args.minFireTimeoutMs;
        this._maxFireTimeoutMs = args.maxFireTimeoutMs;
        this._fireRemainingMs = this._newFireTimeout();
        /** @type {((orb: Orb) => void) | null} */
        this._onRetreated = null;
        this._bulletImg = args.bulletImg;
        this._laserSound = args.laserSound;
        this._getTargetPosition = args.getTargetPosition;
        this._addBulletFn = args.addBulletFn;
        this._orbSprite = new Sprite(args.orbImg, new Vector2(32, 32), 8, 1);
        this._hitSprite = new Sprite(args.orbImg, new Vector2(32, 32), 8, 1, 7);
        this._orbFrameIdx = new TimedValue([
            { ms: 1000, value: 0 },
            { ms: 1000, value: 1 },
            { ms: 1000, value: 2 },
            { ms: 1000, value: 3 },
            { ms: 1000, value: 4 },
            { ms: 1000, value: 5 },
            { ms: 1000, value: 6 },
        ]);
        this.addChild(this._orbFrameIdx);
        this.addChild(this._orbSprite);

        this.position = this._randomPosition();
        this.position.y = this._envRect.top - this._orbSprite.frameHeight();
        this._basePosition = this.position.copy();
        this._hoverElapsedMs = 0;
        this._moveTarget = this._randomPosition();

        this._explosionSound = args.explosionSound;
        this._onExplosionStarted = args.onExplosionStarted;
        this._explosionSprite = new Sprite(
            args.explosionImg,
            new Vector2(32, 32),
            21,
            1
        );
        this._explosionElapsedMs = 0;
        /** @type {(orb: Orb) => void} */
        this._explosionFinishedFn = (_orb) => {};
    }

    _randomPosition() {
        return new Vector2(
            this._envRect.left +
                Math.random() *
                    (this._envRect.width - this._orbSprite.frameWidth()),
            this._envRect.top +
                Math.random() *
                    (this._envRect.height - this._orbSprite.frameHeight())
        );
    }

    /**
     * @param {number} elapsedMs
     */
    _updatePosition(elapsedMs) {
        while (elapsedMs > 0) {
            if (this._waitRemainingMs > 0) {
                const waitMs = Math.min(elapsedMs, this._waitRemainingMs);
                this._waitRemainingMs -= waitMs;
                elapsedMs -= waitMs;
                this._updateHoverPosition(waitMs);
                if (this._waitRemainingMs === 0) {
                    this._moveTarget = this._randomPosition();
                }
                continue;
            }

            const direction = this._moveTarget
                .copy()
                .subtract(this._basePosition);
            const distance = direction.length();
            const travelMs = distance / this._speed;
            if (travelMs <= elapsedMs) {
                this._basePosition = this._moveTarget.copy();
                this._updateHoverPosition(travelMs);
                elapsedMs -= travelMs;
                this._waitRemainingMs = this._waitDurationMs;
            } else {
                this._basePosition.add(
                    direction.scale((this._speed * elapsedMs) / distance)
                );
                this._updateHoverPosition(elapsedMs);
                elapsedMs = 0;
            }
        }
    }

    /**
     * @param {number} elapsedMs
     */
    _updateHoverPosition(elapsedMs) {
        this._hoverElapsedMs =
            (this._hoverElapsedMs + elapsedMs) % ORB_HOVER_PERIOD_MS;
        this.position = this._basePosition.copy();
        this.position.y +=
            Math.sin(
                (this._hoverElapsedMs / ORB_HOVER_PERIOD_MS) * 2 * Math.PI
            ) * ORB_HOVER_AMPLITUDE;
    }

    _newFireTimeout() {
        return randomInt(this._minFireTimeoutMs, this._maxFireTimeoutMs);
    }

    /**
     * @param {number} minFireTimeoutMs
     * @param {number} maxFireTimeoutMs
     */
    changeFireConfig(minFireTimeoutMs, maxFireTimeoutMs) {
        this._minFireTimeoutMs = minFireTimeoutMs;
        this._maxFireTimeoutMs = maxFireTimeoutMs;
        this._fireRemainingMs = Math.min(
            this._fireRemainingMs,
            this._newFireTimeout()
        );
    }

    /** @param {(orb: Orb) => void} onRetreated */
    retreat(onRetreated) {
        if (this.vulnerable()) {
            this._onRetreated = onRetreated;
        }
    }

    /**
     * @param {number} elapsedSinceFiredMs
     */
    _fireBullet(elapsedSinceFiredMs) {
        const targetPosition = this._getTargetPosition();
        if (!targetPosition) {
            return;
        }
        this._addBulletFn(
            new OrbBullet({
                position: new Vector2(
                    this.position.x + this._orbSprite.frameWidth() / 2,
                    this.position.y + this._orbSprite.frameHeight() / 2
                ),
                envRect: this._envRect,
                image: this._bulletImg,
                speed: ORB_BULLET_SPEED,
                turnSpeed: ORB_BULLET_TURN_SPEED,
                targetPosition,
                getTargetPosition: this._getTargetPosition,
            }),
            elapsedSinceFiredMs
        );
        const sound = this._laserSound.htmlElement;
        sound.pause();
        sound.currentTime = 0;
        sound.play();
    }

    /**
     * @param {number} elapsedMs
     */
    update(elapsedMs) {
        this.updateChildren(elapsedMs);
        this._updateHitAnimation(elapsedMs);
        if (this._state === Orb.State.Alive) {
            this._orbSprite.goToFrame(this._orbFrameIdx.value());
            if (this._onRetreated) {
                this.position.y -= this._speed * elapsedMs;
                if (
                    this.position.y + this._orbSprite.frameHeight() <
                    this._envRect.top
                ) {
                    this._onRetreated(this);
                }
                return;
            }
            // Advance to each shot so its origin and remaining bullet time match.
            while (elapsedMs >= this._fireRemainingMs) {
                this._updatePosition(this._fireRemainingMs);
                elapsedMs -= this._fireRemainingMs;
                this._fireBullet(elapsedMs);
                this._fireRemainingMs = this._newFireTimeout();
            }
            this._updatePosition(elapsedMs);
            this._fireRemainingMs -= elapsedMs;
        } else if (this._state === Orb.State.Exploding) {
            this._explosionElapsedMs += elapsedMs;
            const frame = Math.min(
                20,
                Math.floor(this._explosionElapsedMs / 30)
            );
            this._explosionSprite.goToFrame(frame);
            if (frame >= 10 && this._children.includes(this._orbSprite)) {
                this.removeChild(this._orbSprite);
                this.removeChild(this._orbFrameIdx);
            }
            if (frame >= 20) {
                this.removeChild(this._explosionSprite);
                this._state = Orb.State.Destroyed;
                this._explosionFinishedFn(this);
            }
        }
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        this.drawChildren(drawingContext);
        if (DRAW_COLLIDERS) {
            drawingContext.drawRect(this.collider(), DRAW_COLLIDERS_COLOR);
        }
    }

    collider() {
        if (!this.vulnerable()) {
            return new Rectangle(new Vector2(0, 0), 0, 0);
        }
        return new Rectangle(
            new Vector2(this.position.x + 5, this.position.y + 5),
            22,
            22
        );
    }

    /**
     * @param {(orb: Orb) => void} finishedFn
     * @returns {boolean} Whether this hit destroyed the orb.
     */
    hit(finishedFn) {
        if (!this.vulnerable()) {
            return false;
        }
        this._numHits++;
        this._hitRemainingMs = HIT_FLASH_DURATION_MS;
        this._updateHitAnimation(0);
        if (this._numHits < ORB_HITS_TO_DESTROY) {
            return false;
        }
        this.startExplosion(finishedFn);
        return true;
    }

    /** @param {number} elapsedMs */
    _updateHitAnimation(elapsedMs) {
        this._hitRemainingMs = Math.max(0, this._hitRemainingMs - elapsedMs);
        const hitElapsedMs = HIT_FLASH_DURATION_MS - this._hitRemainingMs;
        const showOverlay =
            this._hitRemainingMs > 0 &&
            Math.floor(hitElapsedMs / HIT_FLASH_FRAME_MS) % 2 === 0;
        const hasOverlay = this._orbSprite._children.includes(this._hitSprite);
        if (showOverlay && !hasOverlay) {
            this._orbSprite.addChild(this._hitSprite);
        } else if (!showOverlay && hasOverlay) {
            this._orbSprite.removeChild(this._hitSprite);
        }
    }

    /**
     * @param {(orb: Orb) => void} finishedFn
     */
    startExplosion(finishedFn) {
        if (!this.vulnerable()) {
            return;
        }
        this._explosionFinishedFn = finishedFn;
        this._state = Orb.State.Exploding;
        this._explosionElapsedMs = 0;
        this.addChild(this._explosionSprite);
        this._onExplosionStarted?.();

        const sound = this._explosionSound.htmlElement;
        sound.pause();
        sound.currentTime = 0;
        sound.play();
    }

    vulnerable() {
        return this._state === Orb.State.Alive;
    }
}
