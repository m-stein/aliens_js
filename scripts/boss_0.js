import { GameObject } from 'jet/game_object.js';
import { Vector2 } from 'jet/vector_2.js';
import { Rectangle } from 'jet/rectangle.js';
import { Sprite } from 'jet/sprite.js';
import { AlienBullet } from './alien_bullet.js';
import { OrbBullet } from './orb_bullet.js';
import { LifeBar } from './life_bar.js';
import { Grenade } from './grenade.js';
import { randomInt } from 'jet/math.js';
import {
    DRAW_COLLIDERS,
    DRAW_COLLIDERS_COLOR,
    ORB_BULLET_SPEED,
    ORB_BULLET_TURN_SPEED,
} from './parameters.js';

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
const BOSS_0_PHASE_2_LIFE_PERCENTAGE = (100 * 2) / 3;
const BOSS_0_PHASE_2_WAIT_MS = 4000;
const BOSS_0_PHASE_3_LIFE_PERCENTAGE = 100 / 3;
const BOSS_0_GRENADE_MIN_INTERVAL_MS = 3000;
const BOSS_0_GRENADE_MAX_INTERVAL_MS = 6000;
const BOSS_0_GRENADES_PER_BURST = 3;
const BOSS_0_GRENADE_BURST_INTERVAL_MS = 180;
const BOSS_0_GRENADE_SPREAD_RADIUS = 48;
const BOSS_0_HOMING_FIRE_DELAY_MS = 1000;
const BOSS_0_HOMING_FIRE_INTERVAL_MS = 250;
const BOSS_0_HOMING_SHOTS_PER_BURST = 3;
const BOSS_0_HOMING_TIP_OFFSETS = [new Vector2(27, 67), new Vector2(101, 67)];
const BOSS_0_HOMING_MIN_SPEED = ORB_BULLET_SPEED;
const BOSS_0_HOMING_MAX_SPEED = ORB_BULLET_SPEED * 2;
const BOSS_0_HOMING_MIN_TURN_SPEED = ORB_BULLET_TURN_SPEED * 0.4;
const BOSS_0_HOMING_MAX_TURN_SPEED = ORB_BULLET_TURN_SPEED * 1.2;

export class Boss0 extends GameObject {
    /**
     * @param {{
     *   envRect: Rectangle,
     *   bossImg: import('jet/image_file.js').ImageFile,
     *   bulletImg: import('jet/image_file.js').ImageFile,
     *   orbBulletImg: import('jet/image_file.js').ImageFile,
     *   grenadeExplosionImg: import('jet/image_file.js').ImageFile,
     *   grenadeExplosionSound: import('jet/audio_file.js').AudioFile,
     *   grenadeFallSound: import('jet/audio_file.js').AudioFile,
     *   homingSound: import('jet/audio_file.js').AudioFile,
     *   getTargetPosition: () => Vector2 | null,
     *   laserSound: import('jet/audio_file.js').AudioFile,
     *   explosionSound: import('jet/audio_file.js').AudioFile,
     *   initialLifePercentage?: number,
     * }} args
     */
    constructor(args) {
        super(new Vector2(0, 0), 'Boss0');
        this._envRect = args.envRect;
        this._bulletImg = args.bulletImg;
        this._orbBulletImg = args.orbBulletImg;
        this._grenadeExplosionImg = args.grenadeExplosionImg;
        this._grenadeExplosionSound = args.grenadeExplosionSound;
        this._grenadeFallSound = args.grenadeFallSound;
        this._homingSound = /** @type {HTMLAudioElement} */ (
            args.homingSound.htmlElement.cloneNode(true)
        );
        this._homingSound.volume = args.homingSound.htmlElement.volume;
        this._homingSound.muted = args.homingSound.htmlElement.muted;
        this._homingSound.loop = true;
        this._homingSoundPlaying = false;
        this._getTargetPosition = args.getTargetPosition;
        this._laserSound = args.laserSound;
        this._explosionSound = args.explosionSound;
        /** @type {AlienBullet[]} */
        this._bullets = [];
        /** @type {Grenade[]} */
        this._grenades = [];
        this._fireRemainingMs = BOSS_0_FIRE_INTERVAL_MS;
        this._hitRemainingMs = 0;
        this._lifePercentage = args.initialLifePercentage ?? 100;
        this._phase2 = false;
        this._phase3 = false;
        this._grenadeFireRemainingMs = 0;
        this._grenadeShotsRemaining = 0;
        this._homingShotsRemaining = 0;
        this._homingFireRemainingMs = 0;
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
        this._updatePhases();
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
                const waitMs = Math.min(
                    elapsedMs,
                    this._waitRemainingMs,
                    this._homingShotsRemaining > 0
                        ? this._homingFireRemainingMs
                        : Infinity
                );
                this._waitRemainingMs -= waitMs;
                elapsedMs -= waitMs;
                this._updateHoverPosition(waitMs);
                if (this._homingShotsRemaining > 0) {
                    this._homingFireRemainingMs -= waitMs;
                    if (this._homingFireRemainingMs === 0) {
                        this._fireHomingBullets(elapsedMs);
                        this._homingShotsRemaining--;
                        this._homingFireRemainingMs =
                            BOSS_0_HOMING_FIRE_INTERVAL_MS;
                    }
                }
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
                if (this._phase2) {
                    this._homingShotsRemaining = BOSS_0_HOMING_SHOTS_PER_BURST;
                    this._homingFireRemainingMs = BOSS_0_HOMING_FIRE_DELAY_MS;
                }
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
     * @param {number} elapsedSinceFiredMs
     */
    _fireHomingBullets(elapsedSinceFiredMs) {
        const targetPosition = this._getTargetPosition();
        if (!targetPosition) {
            return;
        }
        for (const offset of BOSS_0_HOMING_TIP_OFFSETS) {
            const position = this.position.copy().add(offset);
            const bullet = new OrbBullet({
                position,
                envRect: this._envRect,
                image: this._orbBulletImg,
                speed:
                    BOSS_0_HOMING_MIN_SPEED +
                    Math.random() *
                        (BOSS_0_HOMING_MAX_SPEED - BOSS_0_HOMING_MIN_SPEED),
                turnSpeed:
                    BOSS_0_HOMING_MIN_TURN_SPEED +
                    Math.random() *
                        (BOSS_0_HOMING_MAX_TURN_SPEED -
                            BOSS_0_HOMING_MIN_TURN_SPEED),
                targetPosition,
                getTargetPosition: this._getTargetPosition,
            });
            bullet.update(elapsedSinceFiredMs);
            this._bullets.push(bullet);
        }
        this._updateHomingSound();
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
            this._updateHomingSound();
        }
    }

    _updateHomingSound() {
        const hasHomingBullet = this._bullets.some(
            (bullet) => bullet instanceof OrbBullet
        );
        if (hasHomingBullet === this._homingSoundPlaying) {
            return;
        }
        if (hasHomingBullet) {
            this._homingSoundPlaying = true;
            // Removing the last bullet can interrupt a pending play request.
            this._homingSound.play().catch(() => {});
        } else {
            this.stopSounds();
        }
    }

    stopSounds() {
        this._homingSound.pause();
        this._homingSound.currentTime = 0;
        this._homingSoundPlaying = false;
    }

    /**
     * @returns {number}
     */
    _newGrenadeInterval() {
        return randomInt(
            BOSS_0_GRENADE_MIN_INTERVAL_MS,
            BOSS_0_GRENADE_MAX_INTERVAL_MS + 1
        );
    }

    /**
     * @param {(grenade: Grenade) => void} actionFn
     */
    forEachGrenade(actionFn) {
        for (let idx = this._grenades.length - 1; idx >= 0; idx--) {
            actionFn(this._grenades[idx]);
        }
    }

    /**
     * @param {number} elapsedMs
     */
    _updateGrenades(elapsedMs) {
        for (let idx = this._grenades.length - 1; idx >= 0; idx--) {
            const grenade = this._grenades[idx];
            grenade.update(elapsedMs);
            if (grenade.finished()) {
                this._grenades.splice(idx, 1);
            }
        }
        if (!this._phase3) {
            return;
        }
        this._grenadeFireRemainingMs -= elapsedMs;
        while (this._grenadeFireRemainingMs <= 0) {
            if (this._grenadeShotsRemaining === 0) {
                this._grenadeShotsRemaining = BOSS_0_GRENADES_PER_BURST;
            }
            const targetPosition = this._getTargetPosition();
            if (targetPosition) {
                const angle = Math.random() * 2 * Math.PI;
                const radius =
                    Math.sqrt(Math.random()) * BOSS_0_GRENADE_SPREAD_RADIUS;
                const grenadePosition = targetPosition
                    .copy()
                    .add(
                        new Vector2(
                            Math.cos(angle) * radius,
                            Math.sin(angle) * radius
                        )
                    );
                const grenade = new Grenade(
                    grenadePosition,
                    this._grenadeExplosionImg,
                    this._grenadeExplosionSound,
                    this._grenadeFallSound
                );
                grenade.update(-this._grenadeFireRemainingMs);
                if (!grenade.finished()) {
                    this._grenades.push(grenade);
                }
            }
            this._grenadeShotsRemaining--;
            this._grenadeFireRemainingMs +=
                this._grenadeShotsRemaining > 0
                    ? BOSS_0_GRENADE_BURST_INTERVAL_MS
                    : this._newGrenadeInterval();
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

    _updatePhases() {
        if (
            !this._phase2 &&
            this._lifePercentage <= BOSS_0_PHASE_2_LIFE_PERCENTAGE
        ) {
            this._phase2 = true;
            if (this._waitRemainingMs > 0) {
                const waitedMs = this._waitDurationMs - this._waitRemainingMs;
                this._waitRemainingMs = BOSS_0_PHASE_2_WAIT_MS - waitedMs;
                this._homingShotsRemaining = BOSS_0_HOMING_SHOTS_PER_BURST;
                this._homingFireRemainingMs = Math.max(
                    0,
                    BOSS_0_HOMING_FIRE_DELAY_MS - waitedMs
                );
            }
            this._waitDurationMs = BOSS_0_PHASE_2_WAIT_MS;
        }
        if (
            !this._phase3 &&
            this._lifePercentage <= BOSS_0_PHASE_3_LIFE_PERCENTAGE
        ) {
            this._phase3 = true;
            this._grenadeFireRemainingMs = this._newGrenadeInterval();
        }
    }

    hit() {
        this._lifePercentage = Math.max(
            0,
            this._lifePercentage - BOSS_0_DAMAGE_PER_HIT
        );
        this._updatePhases();
        this._hitRemainingMs = BOSS_0_HIT_DURATION_MS;
        this._bossSprite.goToFrame(1);
        const sound = this._explosionSound.htmlElement;
        sound.pause();
        sound.currentTime = 0;
        sound.play();
    }

    defeated() {
        return this._lifePercentage === 0;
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
        this._updateGrenades(elapsedMs);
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
        // Grenades stay at their world positions while the boss moves.
        this.forEachGrenade((grenade) => grenade.draw(drawingContext));
    }
}
