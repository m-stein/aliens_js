import { GameObject } from 'jet/game_object.js';
import { Timeout } from 'jet/timeout.js';
import { Vector2 } from 'jet/vector_2.js';
import { EndScreenText } from './end_screen_text.js';

export class GameOver extends GameObject {
    /**
     * @param {import('jet/rectangle.js').Rectangle} rect
     * @param {import('jet/sprite_font.js').SpriteFont} titleFont
     * @param {import('jet/sprite_font.js').SpriteFont} scoreFont
     * @param {number} score
     * @param {number} [ttacScore]
     */
    constructor(rect, titleFont, scoreFont, score, ttacScore) {
        super(new Vector2(0, 0), 'GameOver');

        this._text = new EndScreenText(
            rect,
            titleFont,
            'GAME OVER!',
            scoreFont,
            score,
            ttacScore
        );
        this._acceptsInput = false;
        this._timeout = new Timeout(2000, () => {
            this._acceptsInput = true;
        });
        this.addChild(this._timeout);
    }

    /**
     * @returns {boolean}
     */
    acceptsInput() {
        return this._acceptsInput;
    }

    /**
     * @param {number} score
     * @param {number} [ttacScore]
     */
    updateScore(score, ttacScore) {
        this._text.updateScore(score, ttacScore);
    }

    /**
     * @param {number} deltaMs
     */
    update(deltaMs) {
        this.updateChildren(deltaMs);
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        this.drawChildren(drawingContext);
        this._text.draw(drawingContext);
    }
}
