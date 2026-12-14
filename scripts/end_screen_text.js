import { Rectangle } from 'jet/rectangle.js';
import { Vector2 } from 'jet/vector_2.js';

const BACKGROUND_PADDING = 6;
const SCORE_GAP = 16;

export class EndScreenText {
    /**
     * @param {Rectangle} rect
     * @param {import('jet/sprite_font.js').SpriteFont} titleFont
     * @param {string} title
     * @param {import('jet/sprite_font.js').SpriteFont} scoreFont
     * @param {number} score
     */
    constructor(rect, titleFont, title, scoreFont, score) {
        this._rect = rect;
        this._titleFont = titleFont;
        this._title = title;
        this._scoreFont = scoreFont;

        const titleHeight = titleFont.lineHeight();
        const titleY =
            rect.position.y + Math.floor((rect.height - titleHeight) / 2);
        this._titlePosition = new Vector2(
            this._centeredX(title, titleFont),
            titleY
        );
        this._scorePosition = new Vector2(0, titleY + titleHeight + SCORE_GAP);
        this._background = new Rectangle(
            new Vector2(rect.left, titleY - BACKGROUND_PADDING),
            rect.width,
            titleHeight +
                SCORE_GAP +
                scoreFont.lineHeight() +
                2 * BACKGROUND_PADDING
        );

        this._scoreText = '';
        this.updateScore(score);
    }

    /** @param {number} score */
    updateScore(score) {
        const text = `Score: ${score}`;
        if (text === this._scoreText) {
            return;
        }

        this._scoreText = text;
        this._scorePosition.x = this._centeredX(text, this._scoreFont);
    }

    /**
     * @param {string} text
     * @param {import('jet/sprite_font.js').SpriteFont} font
     */
    _centeredX(text, font) {
        return (
            this._rect.left +
            Math.floor((this._rect.width - text.length * font.charWidth()) / 2)
        );
    }

    /** @param {import('jet/drawing_context.js').DrawingContext} drawingContext */
    draw(drawingContext) {
        drawingContext.drawRect(this._background, 'rgba(0, 0, 0, 0.5)');
        this._titleFont.drawString(
            drawingContext,
            this._titlePosition,
            this._title
        );
        this._scoreFont.drawString(
            drawingContext,
            this._scorePosition,
            this._scoreText
        );
    }
}
