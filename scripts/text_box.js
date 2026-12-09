import { GameObject } from 'jet/game_object.js';
import { Rectangle } from 'jet/rectangle.js';
import { Vector2 } from 'jet/vector_2.js';
import { FONT_LINE_HEIGHT } from './parameters.js';
import {
    STATUS_BAR_BORDER_SIZE,
    STATUS_BAR_BORDER_COLOR_1,
    STATUS_BAR_BORDER_COLOR_2,
    STATUS_BAR_FILL_COLOR,
} from './status_bar.js';

const TEXT_BOX_WIDTH = 360;
const TEXT_BOX_POSITION = new Vector2(20, 20);
const TEXT_BOX_PADDING = new Vector2(8, 6);
const TEXT_BOX_LINE_SPACING = 3;
const CHAR_REVEAL_INTERVAL_MS = 50;
const ANIMATION_MS_PER_LINE = 150;
const MIN_BOX_HEIGHT = 2 + 2 * STATUS_BAR_BORDER_SIZE;

export class TextBox extends GameObject {
    /**
     * @param {string} text
     * @param {number} numLines Fixed number of lines per page.
     * @param {number} pageTimeoutMs Duration of each page, excluding animations.
     * @param {import('jet/sprite_font.js').SpriteFont} font Statusbar font.
     * @param {import('jet/audio_file.js').AudioFile} textBoxTickSfx
     * @param {import('jet/audio_file.js').AudioFile} textBoxOpenSfx
     */
    constructor(
        text,
        numLines,
        pageTimeoutMs,
        font,
        textBoxTickSfx,
        textBoxOpenSfx
    ) {
        super(new Vector2(0, 0), 'TextBox');

        if (!Number.isInteger(numLines) || numLines < 1) {
            throw new RangeError('numLines must be a positive integer');
        }
        if (!Number.isFinite(pageTimeoutMs) || pageTimeoutMs <= 0) {
            throw new RangeError('pageTimeoutMs must be positive and finite');
        }

        this._font = font;
        this._textBoxTickSound = textBoxTickSfx.htmlElement;
        this._textBoxOpenSound = textBoxOpenSfx.htmlElement;
        this._numLines = numLines;
        this._animationDurationMs = numLines * ANIMATION_MS_PER_LINE;
        this._pageTimeoutMs = pageTimeoutMs;
        this._pageIdx = 0;
        this._elapsedMs = 0;
        this._visibleChars = 0;
        this._ageMs = 0;

        this._fullHeight =
            numLines * FONT_LINE_HEIGHT +
            (numLines - 1) * TEXT_BOX_LINE_SPACING +
            2 * STATUS_BAR_BORDER_SIZE +
            2 * TEXT_BOX_PADDING.y;
        this._rectangles = this._createRectangles(MIN_BOX_HEIGHT);
        this._textPosition = TEXT_BOX_POSITION.copy().add(
            new Vector2(
                STATUS_BAR_BORDER_SIZE + TEXT_BOX_PADDING.x,
                STATUS_BAR_BORDER_SIZE + TEXT_BOX_PADDING.y
            )
        );

        const charsPerLine = Math.floor(
            (this._rectangles.fill.width - 2 * TEXT_BOX_PADDING.x) /
                font.charWidth()
        );
        if (!Number.isFinite(charsPerLine) || charsPerLine < 1) {
            throw new RangeError(
                'font must fit at least one character per line'
            );
        }
        this._lines = this._wrapText(text, charsPerLine);
        this._closingAtMs =
            this._animationDurationMs +
            Math.ceil(this._lines.length / numLines) * pageTimeoutMs;
        this._finishedAtMs = this._closingAtMs + this._animationDurationMs;
        this._playSound(this._textBoxOpenSound);
    }

    /** @param {number} height */
    _createRectangles(height) {
        height = Math.round(height);
        const position = TEXT_BOX_POSITION.copy().add(
            new Vector2(0, (this._fullHeight - height) / 2)
        );
        const topHalfHeight = Math.ceil(height / 2);
        const border1 = new Rectangle(
            position.copy(),
            TEXT_BOX_WIDTH,
            topHalfHeight
        );
        const border2 = new Rectangle(
            border1.bottomLeft(),
            TEXT_BOX_WIDTH,
            height - topHalfHeight
        );
        const fill = new Rectangle(
            position
                .copy()
                .add(
                    new Vector2(STATUS_BAR_BORDER_SIZE, STATUS_BAR_BORDER_SIZE)
                ),
            TEXT_BOX_WIDTH - 2 * STATUS_BAR_BORDER_SIZE,
            height - 2 * STATUS_BAR_BORDER_SIZE
        );
        return { border1, border2, fill };
    }

    /**
     * @param {string} text
     * @param {number} charsPerLine
     * @returns {string[]}
     */
    _wrapText(text, charsPerLine) {
        const lines = [];
        for (const [pageIdx, page] of text.split('\f').entries()) {
            if (pageIdx > 0) {
                while (lines.length % this._numLines !== 0) {
                    lines.push('');
                }
            }
            for (const paragraph of page.split(/\r\n?|\n/)) {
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
        }
        return lines;
    }

    /** @returns {boolean} */
    finished() {
        return this._ageMs >= this._finishedAtMs;
    }

    /** @param {HTMLAudioElement} sound */
    _stopSound(sound) {
        sound.pause();
        sound.currentTime = 0;
    }

    /** @param {HTMLAudioElement} sound */
    _playSound(sound) {
        this._stopSound(sound);
        sound.play().catch(() => {});
    }

    stopSounds() {
        this._stopSound(this._textBoxTickSound);
        this._stopSound(this._textBoxOpenSound);
    }

    /** @param {number} elapsedMs */
    update(elapsedMs) {
        this.updateChildren(elapsedMs);
        if (this.finished()) {
            return;
        }
        const previousAgeMs = this._ageMs;
        this._ageMs = Math.min(this._ageMs + elapsedMs, this._finishedAtMs);
        const heightChange = this._fullHeight - MIN_BOX_HEIGHT;

        if (this._ageMs < this._animationDurationMs) {
            this._rectangles = this._createRectangles(
                MIN_BOX_HEIGHT +
                    heightChange * (this._ageMs / this._animationDurationMs)
            );
            return;
        }
        if (this._ageMs >= this._closingAtMs) {
            if (previousAgeMs < this._closingAtMs) {
                this.stopSounds();
                this._playSound(this._textBoxOpenSound);
            }
            this._visibleChars = 0;
            this._rectangles = this._createRectangles(
                this._fullHeight -
                    heightChange *
                        ((this._ageMs - this._closingAtMs) /
                            this._animationDurationMs)
            );
            if (this.finished()) {
                this.stopSounds();
            }
            return;
        }
        if (previousAgeMs < this._animationDurationMs) {
            this._rectangles = this._createRectangles(this._fullHeight);
            this._stopSound(this._textBoxOpenSound);
        }

        const previousPageIdx = this._pageIdx;
        const pageAgeMs = this._ageMs - this._animationDurationMs;
        this._pageIdx = Math.floor(pageAgeMs / this._pageTimeoutMs);
        this._elapsedMs = pageAgeMs % this._pageTimeoutMs;
        if (this._pageIdx !== previousPageIdx) {
            this._visibleChars = 0;
            this._stopSound(this._textBoxTickSound);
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
            this._playSound(this._textBoxTickSound);
        }
    }

    /** @param {import('jet/drawing_context.js').DrawingContext} drawingContext */
    draw(drawingContext) {
        if (this.finished()) {
            return;
        }
        this.drawChildren(drawingContext);
        drawingContext.drawRect(
            this._rectangles.border1,
            STATUS_BAR_BORDER_COLOR_1
        );
        drawingContext.drawRect(
            this._rectangles.border2,
            STATUS_BAR_BORDER_COLOR_2
        );
        drawingContext.drawRect(this._rectangles.fill, STATUS_BAR_FILL_COLOR);

        if (
            this._ageMs < this._animationDurationMs ||
            this._ageMs >= this._closingAtMs
        ) {
            return;
        }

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
                    this._textPosition.y +
                        idx * (FONT_LINE_HEIGHT + TEXT_BOX_LINE_SPACING)
                ),
                page[idx].slice(0, visibleChars)
            );
            visibleChars -= page[idx].length;
        }
    }
}
