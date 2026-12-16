import { Rectangle } from 'jet/rectangle.js';
import { Vector2 } from 'jet/vector_2.js';

const BACKGROUND_PADDING = 6;
const SCORE_GAP = 16;
const SCORE_LINE_GAP = 4;

export class EndScreenText {
    /**
     * @param {Rectangle} rect
     * @param {import('jet/sprite_font.js').SpriteFont} titleFont
     * @param {string} title
     * @param {import('jet/sprite_font.js').SpriteFont} scoreFont
     * @param {number} score
     * @param {number} [ttacScore]
     */
    constructor(rect, titleFont, title, scoreFont, score, ttacScore) {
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
        this._scoreBlock = this._createScoreBlock(score, ttacScore);
    }

    /**
     * @param {number} score
     * @param {number} [ttacScore]
     */
    updateScore(score, ttacScore) {
        this._scoreBlock = this._createScoreBlock(score, ttacScore);
    }

    /**
     * @param {number} score
     * @param {number} [ttacScore]
     */
    _createScoreBlock(score, ttacScore) {
        const texts = [`Score: ${score}`];
        if (ttacScore !== undefined) {
            texts.push(`TTAC Score: ${ttacScore}`);
        }
        const lineHeight = this._scoreFont.lineHeight();
        const lineSpacing = lineHeight + SCORE_LINE_GAP;
        const scoreY =
            this._titlePosition.y + this._titleFont.lineHeight() + SCORE_GAP;
        const backgroundY = this._titlePosition.y - BACKGROUND_PADDING;
        const lastLineY = scoreY + (texts.length - 1) * lineSpacing;

        return {
            lines: texts.map((text, index) => ({
                text,
                position: new Vector2(
                    this._centeredX(text, this._scoreFont),
                    scoreY + index * lineSpacing
                ),
            })),
            background: new Rectangle(
                new Vector2(this._rect.left, backgroundY),
                this._rect.width,
                lastLineY + lineHeight + BACKGROUND_PADDING - backgroundY
            ),
        };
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
        const { background, lines } = this._scoreBlock;
        drawingContext.drawRect(background, 'rgba(0, 0, 0, 0.5)');
        this._titleFont.drawString(
            drawingContext,
            this._titlePosition,
            this._title
        );
        for (const { position, text } of lines) {
            this._scoreFont.drawString(drawingContext, position, text);
        }
    }
}
