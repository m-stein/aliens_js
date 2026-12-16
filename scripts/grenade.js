import { GameObject } from 'jet/game_object.js';
import { Vector2 } from 'jet/vector_2.js';
import { Sprite } from 'jet/sprite.js';
import { Rectangle } from 'jet/rectangle.js';
import { DRAW_COLLIDERS, DRAW_COLLIDERS_COLOR } from './parameters.js';

const EXPLOSION_FRAME_SIZE = 192;
const EXPLOSION_FRAME_COUNT = 12;
const EXPLOSION_FRAME_MS = 60;
const EXPLOSION_COLLIDER_INSET = 20;
const WARNING_MS = 1000;
const WARNING_START_RADIUS = 32;
const WARNING_END_RADIUS = 4;
const GRENADE_DURATION_MS =
    WARNING_MS + EXPLOSION_FRAME_COUNT * EXPLOSION_FRAME_MS;

export class Grenade extends GameObject {
    /**
     * @param {Vector2} center
     * @param {import('jet/image_file.js').ImageFile} explosionImg
     * @param {import('jet/audio_file.js').AudioFile} explosionSound
     * @param {import('jet/audio_file.js').AudioFile} fallSound
     */
    constructor(center, explosionImg, explosionSound, fallSound) {
        super(
            center
                .copy()
                .subtract(
                    new Vector2(
                        EXPLOSION_FRAME_SIZE / 2,
                        EXPLOSION_FRAME_SIZE / 2
                    )
                ),
            'Grenade'
        );
        this._elapsedMs = 0;
        this._explosionSound = explosionSound;
        // Each grenade needs its own audio so burst sounds can overlap.
        this._fallSound = /** @type {HTMLAudioElement} */ (
            fallSound.htmlElement.cloneNode(true)
        );
        this._fallSound.volume = fallSound.htmlElement.volume;
        this._fallSound.muted = fallSound.htmlElement.muted;
        this._fallSoundStarted = false;
        this._explosionSprite = new Sprite(
            explosionImg,
            new Vector2(EXPLOSION_FRAME_SIZE, EXPLOSION_FRAME_SIZE),
            EXPLOSION_FRAME_COUNT,
            1
        );
        this.addChild(this._explosionSprite);
    }

    fallSound() {
        return this._fallSound;
    }

    /**
     * @param {number} elapsedMs
     */
    update(elapsedMs) {
        const previousElapsedMs = this._elapsedMs;
        this._elapsedMs = Math.min(
            GRENADE_DURATION_MS,
            this._elapsedMs + elapsedMs
        );
        if (this._elapsedMs < WARNING_MS) {
            if (!this._fallSoundStarted) {
                // Account for grenades spawned partway through a frame.
                this._fallSound.currentTime = this._elapsedMs / 1000;
                this._fallSound.play();
                this._fallSoundStarted = true;
            }
        } else if (this._fallSoundStarted) {
            this._fallSound.pause();
            this._fallSoundStarted = false;
        }
        if (this._elapsedMs >= WARNING_MS && !this.finished()) {
            if (previousElapsedMs < WARNING_MS) {
                const sound = this._explosionSound.htmlElement;
                sound.pause();
                sound.currentTime = 0;
                sound.play();
            }
            this._explosionSprite.goToFrame(
                Math.floor((this._elapsedMs - WARNING_MS) / EXPLOSION_FRAME_MS)
            );
        }
    }

    /**
     * @returns {boolean}
     */
    finished() {
        return this._elapsedMs >= GRENADE_DURATION_MS;
    }

    /**
     * @returns {Rectangle | null}
     */
    collider() {
        if (this._elapsedMs < WARNING_MS || this.finished()) {
            return null;
        }
        return new Rectangle(
            this.position
                .copy()
                .add(
                    new Vector2(
                        EXPLOSION_COLLIDER_INSET,
                        EXPLOSION_COLLIDER_INSET
                    )
                ),
            EXPLOSION_FRAME_SIZE - 2 * EXPLOSION_COLLIDER_INSET,
            EXPLOSION_FRAME_SIZE - 2 * EXPLOSION_COLLIDER_INSET
        );
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        if (this.finished()) {
            return;
        }
        if (this._elapsedMs < WARNING_MS) {
            const ctx = drawingContext.canvasContext;
            ctx.save();
            ctx.strokeStyle = 'rgb(255,0,0)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(
                drawingContext.position.x +
                    this.position.x +
                    EXPLOSION_FRAME_SIZE / 2,
                drawingContext.position.y +
                    this.position.y +
                    EXPLOSION_FRAME_SIZE / 2,
                WARNING_START_RADIUS +
                    (WARNING_END_RADIUS - WARNING_START_RADIUS) *
                        (this._elapsedMs / WARNING_MS),
                0,
                2 * Math.PI
            );
            ctx.stroke();
            ctx.restore();
            return;
        }
        this.drawChildren(drawingContext);
        const collider = this.collider();
        if (DRAW_COLLIDERS && collider) {
            drawingContext.drawRect(collider, DRAW_COLLIDERS_COLOR);
        }
    }
}
