import { GameObject } from 'jet/game_object.js';
import { Rectangle } from 'jet/rectangle.js';
import { Vector2 } from 'jet/vector_2.js';
import { FONT_LINE_HEIGHT } from './parameters.js';
import {
    STATUS_BAR_PADDING,
    STATUS_BAR_BORDER_SIZE,
    STATUS_BAR_BORDER_COLOR_1,
    STATUS_BAR_BORDER_COLOR_2,
    STATUS_BAR_FILL_COLOR,
} from './status_bar.js';

const TEXT_BOX_WIDTH = 360;
const CHAR_REVEAL_INTERVAL_MS = 50;

export class TextBox extends GameObject {
    /**
     * @param {string} text
     * @param {number} numLines Fixed number of lines per page.
     * @param {number} pageTimeoutMs Duration of each page, including the last.
     * @param {import('jet/sprite_font.js').SpriteFont} font Statusbar font.
     * @param {import('jet/audio_file.js').AudioFile} textBoxTickSfx
     */
    constructor(text, numLines, pageTimeoutMs, font, textBoxTickSfx) {
        super(new Vector2(0, 0), 'TextBox');

        if (!Number.isInteger(numLines) || numLines < 1) {
            throw new RangeError('numLines must be a positive integer');
        }
        if (!Number.isFinite(pageTimeoutMs) || pageTimeoutMs <= 0) {
            throw new RangeError('pageTimeoutMs must be positive and finite');
        }

        this._font = font;
        this._textBoxTickSound = textBoxTickSfx.htmlElement;
        this._numLines = numLines;
        this._pageTimeoutMs = pageTimeoutMs;
        this._pageIdx = 0;
        this._elapsedMs = 0;
        this._visibleChars = 0;

        const position = new Vector2(20, 20);
        const height =
            numLines * FONT_LINE_HEIGHT +
            2 * STATUS_BAR_BORDER_SIZE +
            2 * STATUS_BAR_PADDING.y;
        this._borderRect1 = new Rectangle(
            position.copy(),
            TEXT_BOX_WIDTH,
            height / 2
        );
        this._borderRect2 = new Rectangle(
            this._borderRect1.bottomLeft(),
            TEXT_BOX_WIDTH,
            height / 2
        );
        this._fillRect = new Rectangle(
            position
                .copy()
                .add(
                    new Vector2(STATUS_BAR_BORDER_SIZE, STATUS_BAR_BORDER_SIZE)
                ),
            TEXT_BOX_WIDTH - 2 * STATUS_BAR_BORDER_SIZE,
            height - 2 * STATUS_BAR_BORDER_SIZE
        );
        this._textPosition = this._fillRect.position
            .copy()
            .add(STATUS_BAR_PADDING);

        const charsPerLine = Math.floor(
            (this._fillRect.width - 2 * STATUS_BAR_PADDING.x) / font.charWidth()
        );
        if (!Number.isFinite(charsPerLine) || charsPerLine < 1) {
            throw new RangeError(
                'font must fit at least one character per line'
            );
        }
        this._lines = this._wrapText(text, charsPerLine);
    }

    /**
     * @param {string} text
     * @param {number} charsPerLine
     * @returns {string[]}
     */
    _wrapText(text, charsPerLine) {
        const lines = [];
        for (const paragraph of text.split(/\r\n?|\n/)) {
            let line = '';
            for (let word of paragraph.trim().split(/\s+/)) {
                if (line && line.length + 1 + word.length > charsPerLine) {
                    lines.push(line);
                    line = '';
                }
                while (word.length > charsPerLine) {
                    lines.push(word.slice(0, charsPerLine));
                    word = word.slice(charsPerLine);
                }
                if (word) {
                    line = line ? `${line} ${word}` : word;
                }
            }
            lines.push(line);
        }
        return lines;
    }

    /** @returns {boolean} */
    finished() {
        return this._pageIdx * this._numLines >= this._lines.length;
    }

    stopSounds() {
        this._textBoxTickSound.pause();
        this._textBoxTickSound.currentTime = 0;
    }

    /** @param {number} elapsedMs */
    update(elapsedMs) {
        this.updateChildren(elapsedMs);
        if (this.finished()) {
            return;
        }
        const previousPageIdx = this._pageIdx;
        this._elapsedMs += elapsedMs;
        this._pageIdx += Math.floor(this._elapsedMs / this._pageTimeoutMs);
        this._elapsedMs %= this._pageTimeoutMs;
        if (this._pageIdx !== previousPageIdx) {
            this._visibleChars = 0;
            this.stopSounds();
        }
        if (this.finished()) {
            return;
        }

        const firstLineIdx = this._pageIdx * this._numLines;
        const pageCharCount = this._lines
            .slice(firstLineIdx, firstLineIdx + this._numLines)
            .reduce((count, line) => count + line.length, 0);
        const visibleChars = Math.min(
            pageCharCount,
            Math.floor(this._elapsedMs / CHAR_REVEAL_INTERVAL_MS)
        );
        while (this._visibleChars < visibleChars) {
            this._visibleChars++;
            this.stopSounds();
            this._textBoxTickSound.play().catch(() => {});
        }
    }

    /** @param {import('jet/drawing_context.js').DrawingContext} drawingContext */
    draw(drawingContext) {
        if (this.finished()) {
            return;
        }
        this.drawChildren(drawingContext);
        drawingContext.drawRect(this._borderRect1, STATUS_BAR_BORDER_COLOR_1);
        drawingContext.drawRect(this._borderRect2, STATUS_BAR_BORDER_COLOR_2);
        drawingContext.drawRect(this._fillRect, STATUS_BAR_FILL_COLOR);

        const firstLineIdx = this._pageIdx * this._numLines;
        const page = this._lines.slice(
            firstLineIdx,
            firstLineIdx + this._numLines
        );
        let visibleChars = this._visibleChars;
        for (let idx = 0; idx < page.length && visibleChars > 0; idx++) {
            this._font.drawString(
                drawingContext,
                new Vector2(
                    this._textPosition.x,
                    this._textPosition.y + idx * FONT_LINE_HEIGHT
                ),
                page[idx].slice(0, visibleChars)
            );
            visibleChars -= page[idx].length;
        }
    }
}
