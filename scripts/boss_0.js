import { GameObject } from 'jet/game_object.js';
import { Vector2 } from 'jet/vector_2.js';
import { Rectangle } from 'jet/rectangle.js';
import { Sprite } from 'jet/sprite.js';

const BOSS_0_CENTER_X = 64;
const BOSS_0_CENTER_Y = 48;
const BOSS_0_TARGET_OFFSET_X = 17;
const BOSS_0_TARGET_OFFSET_Y = 7;
const BOSS_0_HOVER_AMPLITUDE = 12;
const BOSS_0_HOVER_PERIOD_MS = 2000;

export class Boss0 extends GameObject {
    /**
     * @param {{
     *   envRect: Rectangle,
     *   bossImg: import('jet/image_file.js').ImageFile,
     * }} args
     */
    constructor(args) {
        super(new Vector2(0, 0), 'Boss0');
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
        this._bossSprite = new Sprite(args.bossImg, new Vector2(128, 96), 1, 1);
        this.addChild(this._bossSprite);

        // Movement uses the center; position is the sprite's top-left corner.
        this._basePosition = this._randomPosition();
        this._basePosition.y =
            args.envRect.top - this._bossSprite.frameHeight() + BOSS_0_CENTER_Y;
        this._hoverElapsedMs = 0;
        this._updateHoverPosition(0);
        this._moveTarget = this._randomPosition();
    }

    _randomPosition() {
        return new Vector2(
            this._targetRect.left + Math.random() * this._targetRect.width,
            this._targetRect.top + Math.random() * this._targetRect.height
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
        this._updatePosition(elapsedMs);
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        this.drawChildren(drawingContext);
    }
}
