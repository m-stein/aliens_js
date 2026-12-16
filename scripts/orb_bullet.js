import { clamp } from 'jet/math.js';
import { Rectangle } from 'jet/rectangle.js';
import { Vector2 } from 'jet/vector_2.js';
import { AlienBullet } from './alien_bullet.js';
import { ORB_BULLET_LIFETIME_MS } from './parameters.js';

const EDGE_MARKER_SIZE = 2;
const EDGE_MARKER_MARGIN = 2;

export class OrbBullet extends AlienBullet {
    /**
     * @param {{
     *   position: Vector2,
     *   envRect: Rectangle,
     *   image: import('jet/image_file.js').ImageFile,
     *   speed: number,
     *   turnSpeed: number,
     *   targetPosition: Vector2,
     *   getTargetPosition: () => Vector2 | null
     * }} args
     */
    constructor(args) {
        const heading = Math.atan2(
            args.targetPosition.y - args.position.y,
            args.targetPosition.x - args.position.x
        );
        super(
            args.position,
            args.envRect.height,
            args.image,
            new Vector2(Math.cos(heading), Math.sin(heading)),
            args.speed,
            {
                frameSize: new Vector2(12, 12),
                frameCount: 2,
                frameMs: 250,
                colliderOffset: new Vector2(2, 2),
                colliderSize: new Vector2(8, 8),
            }
        );
        this._label = 'OrbBullet';
        this.position = new Vector2(
            args.position.x - this._width / 2,
            args.position.y - this._height / 2
        );
        this._envRect = args.envRect;
        this._getTargetPosition = args.getTargetPosition;
        this._movementSpeed = args.speed;
        this._turnSpeed = args.turnSpeed;
        this._ageMs = 0;
        this._heading = heading;
    }

    /**
     * @param {number} elapsedMs
     */
    update(elapsedMs) {
        elapsedMs = Math.min(elapsedMs, ORB_BULLET_LIFETIME_MS - this._ageMs);
        this._ageMs += elapsedMs;
        const target = this._getTargetPosition();
        if (target) {
            const dx = target.x - (this.position.x + this._width / 2);
            const dy = target.y - (this.position.y + this._height / 2);
            if (dx !== 0 || dy !== 0) {
                const targetHeading = Math.atan2(dy, dx);
                const angleDifference = Math.atan2(
                    Math.sin(targetHeading - this._heading),
                    Math.cos(targetHeading - this._heading)
                );
                const maxTurn = this._turnSpeed * elapsedMs;
                this._heading += Math.max(
                    -maxTurn,
                    Math.min(maxTurn, angleDifference)
                );
            }
        }
        this._speed = new Vector2(
            Math.cos(this._heading) * this._movementSpeed,
            Math.sin(this._heading) * this._movementSpeed
        );
        super.update(elapsedMs);
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        const { left, right, top, bottom } = this._envRect;
        const x = drawingContext.position.x + this.position.x;
        const y = drawingContext.position.y + this.position.y;
        if (
            x < right &&
            x + this._width > left &&
            y < bottom &&
            y + this._height > top
        ) {
            super.draw(drawingContext);
            return;
        }

        // Project the bullet's center onto the inset border, snapping to pixels.
        const markerX = clamp(
            Math.round(x + (this._width - EDGE_MARKER_SIZE) / 2),
            left + EDGE_MARKER_MARGIN,
            right - EDGE_MARKER_MARGIN - EDGE_MARKER_SIZE
        );
        const markerY = clamp(
            Math.round(y + (this._height - EDGE_MARKER_SIZE) / 2),
            top + EDGE_MARKER_MARGIN,
            bottom - EDGE_MARKER_MARGIN - EDGE_MARKER_SIZE
        );
        drawingContext.drawRect(
            new Rectangle(
                new Vector2(markerX, markerY),
                EDGE_MARKER_SIZE,
                EDGE_MARKER_SIZE
            ),
            'red'
        );
    }

    outOfSight() {
        return this._ageMs >= ORB_BULLET_LIFETIME_MS;
    }
}
