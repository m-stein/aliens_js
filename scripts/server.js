/* global ttac, requestGameHighscore, logGameEnd, logScore, logGameStart */
import { createEnum } from 'jet/enum.js';

const TTAC_SCORE_LIMIT = 1000;

/** @param {number} points */
function toTtacScore(points) {
    if (points <= 0 || Number.isNaN(points)) {
        return 0;
    }

    // Slow the growth across the waves, then steepen it above the Wave 4 reference score.
    const wavePoints = Math.min(points, 8000);
    const exponent =
        wavePoints / (2225 + wavePoints / 7.5) + (points - wavePoints) / 1400;
    // Floating-point rounding can reach the limit even though the curve cannot.
    return Math.min(
        TTAC_SCORE_LIMIT - 1,
        Math.floor(-TTAC_SCORE_LIMIT * Math.expm1(-exponent))
    );
}

export class Server {
    static Type = createEnum({
        LiveServer: 0,
        Ttac: 1,
    });

    /**
     * @param {number} type
     */
    constructor(type) {
        this._type = type;
    }

    /** @param {number} points */
    ttacScoreFor(points) {
        return this._type === Server.Type.Ttac
            ? toTtacScore(points)
            : undefined;
    }

    logGameEnd() {
        switch (this._type) {
            case Server.Type.LiveServer:
                console.log('Server log: The player finished a game');
                break;
            case Server.Type.Ttac:
                logGameEnd(ttac.userHash, ttac.gameId);
                break;
        }
    }

    /**
     * @param {number} points
     */
    logPlayerScoreChanged(points) {
        switch (this._type) {
            case Server.Type.LiveServer:
                console.log(
                    'Server log: The player´s score is ' + points + ' points'
                );
                break;
            case Server.Type.Ttac:
                logScore(ttac.userHash, ttac.gameId, toTtacScore(points));
                break;
        }
    }

    logGameStart() {
        switch (this._type) {
            case Server.Type.LiveServer:
                console.log('Server log: The player started a game');
                break;
            case Server.Type.Ttac:
                logGameStart(ttac.userHash, ttac.gameId);
                break;
        }
    }

    /**
     * @param {(highscore: HighscoreEntry[]) => void} fn
     */
    withHighscore(fn) {
        switch (this._type) {
            case Server.Type.LiveServer:
                fn([]);
                break;
            case Server.Type.Ttac:
                requestGameHighscore(ttac.userHash, ttac.gameId, fn);
                break;
        }
    }
}
