import { GameObject } from 'jet/game_object.js';

export class StaticBgObject extends GameObject {
    /**
     * @param {import('jet/sprite.js').Sprite} sprite
     * @param {number} speed Speed in pixels per millisecond.
     * @param {import('jet/vector_2.js').Vector2} position
     */
    constructor(sprite, speed, position) {
        super(position.copy(), 'StaticBgObject');
        this._sprite = sprite;
        this._speed = speed;
        this.addChild(sprite);
    }

    /**
     * @param {number} elapsedMs
     */
    update(elapsedMs) {
        this.position.y += this._speed * elapsedMs;
        this.updateChildren(elapsedMs);
    }

    /**
     * @param {import('jet/rectangle.js').Rectangle} dstRect
     * @returns {boolean}
     */
    outOfSight(dstRect) {
        // Keep objects spawning above the screen until they leave at the bottom.
        return this.position.y + this._sprite.position.y >= dstRect.bottom;
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        this.drawChildren(drawingContext);
    }
}
