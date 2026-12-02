import { GameObject } from 'jet/game_object.js';
import { Rectangle } from 'jet/rectangle.js';

export class LifeBar extends GameObject {
    /**
     * @param {Rectangle} envRect
     * @param {() => number} getLifePercentage
     */
    constructor(envRect, getLifePercentage) {
        super(envRect.position.copy(), 'LifeBar');
        this._maxWidth = envRect.width;
        this._rect = new Rectangle(this.position, this._maxWidth, 1);
        this._getLifePercentage = getLifePercentage;
    }

    /**
     * @param {number} _elapsedMs
     */
    update(_elapsedMs) {}

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        this._rect.width = Math.round(
            (this._maxWidth * this._getLifePercentage()) / 100
        );
        if (this._rect.width > 0) {
            // drawRect uses screen coordinates, independent of the moving boss.
            drawingContext.drawRect(this._rect, 'rgb(255,0,0)');
        }
    }
}
