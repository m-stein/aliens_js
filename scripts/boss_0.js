import { GameObject } from 'jet/game_object.js';
import { Vector2 } from 'jet/vector_2.js';
import { Rectangle } from 'jet/rectangle.js';
import { Sprite } from 'jet/sprite.js';
import { AlienBullet } from './alien_bullet.js';
import { LifeBar } from './life_bar.js';
import { DRAW_COLLIDERS, DRAW_COLLIDERS_COLOR } from './parameters.js';

const BOSS_0_CENTER_X = 64;
const BOSS_0_CENTER_Y = 48;
const BOSS_0_TARGET_OFFSET_X = 17;
const BOSS_0_TARGET_OFFSET_Y = 7;
const BOSS_0_HOVER_AMPLITUDE = 12;
const BOSS_0_HOVER_PERIOD_MS = 2000;
const BOSS_0_FIRE_INTERVAL_MS = 250;
const BOSS_0_HIT_DURATION_MS = 600;
const BOSS_0_HIT_FRAME_MS = 1000 / 10;
const BOSS_0_DAMAGE_PER_HIT = 2;
const BOSS_0_RIFLE_TIP_OFFSETS = [new Vector2(27, 84), new Vector2(101, 84)];

export class Boss0 extends GameObject {
    /**
     * @param {{
     *   envRect: Rectangle,
     *   bossImg: import('jet/image_file.js').ImageFile,
     *   bulletImg: import('jet/image_file.js').ImageFile,
     *   laserSound: import('jet/audio_file.js').AudioFile,
     *   explosionSound: import('jet/audio_file.js').AudioFile,
     * }} args
     */
    constructor(args) {
        super(new Vector2(0, 0), 'Boss0');
        this._envRect = args.envRect;
        this._bulletImg = args.bulletImg;
        this._laserSound = args.laserSound;
        this._explosionSound = args.explosionSound;
        /** @type {AlienBullet[]} */
        this._bullets = [];
        this._fireRemainingMs = BOSS_0_FIRE_INTERVAL_MS;
        this._hitRemainingMs = 0;
        this._lifePercentage = 100;
        this._speed = 100 / 1000;
        this._waitDurationMs = 2000;
        this._waitRemainingMs = 0;
        this._targetRect = new Rectangle(
            new Vector2(
                args.envRect.left + BOSS_0_TARGET_OFFSET_X,
                args.envRect.top + BOSS_0_TARGET_OFFSET_Y
            ),
            args.envRect.width - BOSS_0_TARGET_OFFSET_X,
            args.envRect.height / 2 - BOSS_0_TARGET_OFFSET_Y
        );
        this._bossSprite = new Sprite(args.bossImg, new Vector2(128, 96), 2, 1);
        this._lifeBar = new LifeBar(args.envRect, () => this._lifePercentage);
        this.addChild(this._lifeBar);
        this.addChild(this._bossSprite);

        // Movement uses the center; position is the sprite's top-left corner.
        this._basePosition = this._randomPosition();
        this._basePosition.y =
            args.envRect.top - this._bossSprite.frameHeight() + BOSS_0_CENTER_Y;
        this._hoverElapsedMs = 0;
        this._updateHoverPosition(0);
        this._moveTarget = this._randomPosition(this._basePosition);
    }

    /**
     * @param {Vector2 | null} previousTarget
     */
    _randomPosition(previousTarget = null) {
        const target = new Vector2(
            this._targetRect.left + Math.random() * this._targetRect.width,
            this._targetRect.top + Math.random() * this._targetRect.height
        );
        if (previousTarget) {
            const minDistanceX = this._targetRect.width / 2;
            let deltaX = target.x - previousTarget.x;
            if (Math.abs(deltaX) < minDistanceX) {
                deltaX = deltaX < 0 ? -minDistanceX : minDistanceX;
            }
            target.x = previousTarget.x + deltaX;
            if (
                target.x < this._targetRect.left ||
                target.x > this._targetRect.right
            ) {
                target.x = previousTarget.x - deltaX;
            }
        }
        return target;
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
                    this._moveTarget = this._randomPosition(this._moveTarget);
                }
                continue;
            }

            const direction = this._moveTarget
                .copy()
                .subtract(this._basePosition);
            const distance = direction.length();
            const travelMs = distance / this._speed;
            const moveMs = Math.min(elapsedMs, travelMs, this._fireRemainingMs);
            if (travelMs <= moveMs) {
                this._basePosition = this._moveTarget.copy();
            } else {
                this._basePosition.add(
                    direction.scale((this._speed * moveMs) / distance)
                );
            }
            this._updateHoverPosition(moveMs);
            elapsedMs -= moveMs;
            this._fireRemainingMs -= moveMs;
            if (this._fireRemainingMs === 0) {
                this._fireBullets(elapsedMs);
                this._fireRemainingMs = BOSS_0_FIRE_INTERVAL_MS;
            }
            if (travelMs <= moveMs) {
                this._waitRemainingMs = this._waitDurationMs;
                this._fireRemainingMs = BOSS_0_FIRE_INTERVAL_MS;
            }
        }
    }

    /**
     * @param {number} elapsedSinceFiredMs
     */
    _fireBullets(elapsedSinceFiredMs) {
        for (const offset of BOSS_0_RIFLE_TIP_OFFSETS) {
            const bullet = new AlienBullet(
                this.position.copy().add(offset),
                this._envRect.bottom,
                this._bulletImg
            );
            // New bullets only advance by the time left after firing.
            bullet.update(elapsedSinceFiredMs);
            this._bullets.push(bullet);
        }
        const sound = this._laserSound.htmlElement;
        sound.pause();
        sound.currentTime = 0;
        sound.play();
    }

    /**
     * @param {(bullet: AlienBullet) => void} actionFn
     */
    forEachBullet(actionFn) {
        for (let idx = this._bullets.length - 1; idx >= 0; idx--) {
            actionFn(this._bullets[idx]);
        }
    }

    /**
     * @param {AlienBullet} bullet
     */
    removeBullet(bullet) {
        const idx = this._bullets.indexOf(bullet);
        if (idx !== -1) {
            this._bullets.splice(idx, 1);
        }
    }

    /**
     * @returns {Rectangle}
     */
    collider() {
        return new Rectangle(
            this.position.copy().add(new Vector2(14, 31)),
            100,
            33
        );
    }

    /**
     * @returns {Rectangle}
     */
    hitbox() {
        return new Rectangle(
            this.position.copy().add(new Vector2(56, 52)),
            14,
            14
        );
    }

    hit() {
        this._lifePercentage = Math.max(
            0,
            this._lifePercentage - BOSS_0_DAMAGE_PER_HIT
        );
        this._hitRemainingMs = BOSS_0_HIT_DURATION_MS;
        this._bossSprite.goToFrame(1);
        const sound = this._explosionSound.htmlElement;
        sound.pause();
        sound.currentTime = 0;
        sound.play();
    }

    /**
     * @param {number} elapsedMs
     */
    _updateHitAnimation(elapsedMs) {
        if (this._hitRemainingMs === 0) {
            return;
        }
        this._hitRemainingMs = Math.max(0, this._hitRemainingMs - elapsedMs);
        const hitElapsedMs = BOSS_0_HIT_DURATION_MS - this._hitRemainingMs;
        const frameIdx =
            this._hitRemainingMs > 0
                ? 1 - (Math.floor(hitElapsedMs / BOSS_0_HIT_FRAME_MS) % 2)
                : 0;
        this._bossSprite.goToFrame(frameIdx);
    }

    /**
     * @param {number} elapsedMs
     */
    _updateHoverPosition(elapsedMs) {
        this._hoverElapsedMs =
            (this._hoverElapsedMs + elapsedMs) % BOSS_0_HOVER_PERIOD_MS;
        this.position = new Vector2(
            this._basePosition.x - BOSS_0_CENTER_X,
            this._basePosition.y -
                BOSS_0_CENTER_Y +
                Math.sin(
                    (this._hoverElapsedMs / BOSS_0_HOVER_PERIOD_MS) *
                        2 *
                        Math.PI
                ) *
                    BOSS_0_HOVER_AMPLITUDE
        );
    }

    /**
     * @param {number} elapsedMs
     */
    update(elapsedMs) {
        this.updateChildren(elapsedMs);
        this._updateHitAnimation(elapsedMs);
        this.forEachBullet((bullet) => bullet.update(elapsedMs));
        this._updatePosition(elapsedMs);
        this.forEachBullet((bullet) => {
            if (bullet.outOfSight()) {
                this.removeBullet(bullet);
            }
        });
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        this.drawChildren(drawingContext);
        if (DRAW_COLLIDERS) {
            drawingContext.drawRect(this.collider(), DRAW_COLLIDERS_COLOR);
            drawingContext.drawRect(this.hitbox(), DRAW_COLLIDERS_COLOR);
        }
        // Bullets use world positions, independent of the moving boss sprite.
        this.forEachBullet((bullet) => bullet.draw(drawingContext));
    }
}
