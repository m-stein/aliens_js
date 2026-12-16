import { MainMenu } from './main_menu.js';
import { EndScreenText } from './end_screen_text.js';

export class Victory extends MainMenu {
    /**
     * @param {import('jet/rectangle.js').Rectangle} rect
     * @param {import('jet/sprite_font.js').SpriteFont} titleFont
     * @param {import('jet/sprite_font.js').SpriteFont} scoreFont
     * @param {number} score
     * @param {number} [ttacScore]
     */
    constructor(rect, titleFont, scoreFont, score, ttacScore) {
        super(rect, titleFont);
        this._text = new EndScreenText(
            rect,
            titleFont,
            'Congratulations!',
            scoreFont,
            score,
            ttacScore
        );
    }

    /** @param {import('jet/drawing_context.js').DrawingContext} drawingContext */
    draw(drawingContext) {
        this.drawChildren(drawingContext);
        this._text.draw(drawingContext);
    }
}
