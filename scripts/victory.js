import { MainMenu } from './main_menu.js';
import { Vector2 } from 'jet/vector_2.js';

export class Victory extends MainMenu {
    /**
     * @param {import('jet/rectangle.js').Rectangle} rect
     * @param {import('jet/sprite_font.js').SpriteFont} titleFont
     * @param {import('jet/sprite_font.js').SpriteFont} scoreFont
     * @param {number} score
     */
    constructor(rect, titleFont, scoreFont, score) {
        super(rect, titleFont);
        this._title = 'Congratulations!';
        this._titlePos.x =
            rect.left +
            Math.floor(
                (rect.width - this._title.length * titleFont.charWidth()) / 2
            );
        this._scoreFont = scoreFont;
        this._scoreText = `Score: ${score}`;
        this._scorePosition = new Vector2(
            rect.left +
                Math.floor(
                    (rect.width -
                        this._scoreText.length * scoreFont.charWidth()) /
                        2
                ),
            this._titlePos.y + titleFont.lineHeight() + 16
        );
    }

    /** @param {import('jet/drawing_context.js').DrawingContext} drawingContext */
    draw(drawingContext) {
        super.draw(drawingContext);
        this._scoreFont.drawString(
            drawingContext,
            this._scorePosition,
            this._scoreText
        );
    }
}
