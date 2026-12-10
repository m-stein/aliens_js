import { AlienWave } from './alien_wave.js';
import { AsteroidWave } from './asteroid_wave.js';
import { TurretWave } from './turret_wave.js';
import { OrbWave } from './orb_wave.js';
import { Boss0 } from './boss_0.js';
import { StaticBgObject } from './static_bg_object.js';
import { Sequence } from './sequence.js';
import { TextBox } from './text_box.js';
import { GameObject } from 'jet/game_object.js';
import { Sprite } from 'jet/sprite.js';
import { Vector2 } from 'jet/vector_2.js';
import {
    SCORE_BONUS_INCR_PER_ALIEN,
    SCORE_BONUS_INCR_PER_ORB,
    SCORE_BONUS_INCR_PER_TURRET,
    SCORE_PER_ALIEN,
    SCORE_PER_ORB,
    SCORE_PER_TURRET,
} from './parameters.js';

export class Level1 extends GameObject {
    /**
     * skipMs advances only the sequence, running earlier actions in order.
     * Child movements and animations are not fast-forwarded; waits for text
     * or combat completion still apply.
     * @param {{
     *   skipMs: number,
     *   dstRect: import('jet/rectangle.js').Rectangle,
     *   alienLaserSfx: import('jet/audio_file.js').AudioFile,
     *   alienExplosionSfx: import('jet/audio_file.js').AudioFile,
     *   playerExplosionSfx: import('jet/audio_file.js').AudioFile,
     *   grenadeExplosionSfx: import('jet/audio_file.js').AudioFile,
     *   grenadeFallSfx: import('jet/audio_file.js').AudioFile,
     *   orbBulletHummingSfx: import('jet/audio_file.js').AudioFile,
     *   textBoxTickSfx: import('jet/audio_file.js').AudioFile,
     *   textBoxOpenSfx: import('jet/audio_file.js').AudioFile,
     *   alienImg: import('jet/image_file.js').ImageFile,
     *   explosionImg: import('jet/image_file.js').ImageFile,
     *   grenadeExplosionImg: import('jet/image_file.js').ImageFile,
     *   alienBulletImg: import('jet/image_file.js').ImageFile
     *   orbBulletImg: import('jet/image_file.js').ImageFile
     *   turretImg: import('jet/image_file.js').ImageFile
     *   bossImg: import('jet/image_file.js').ImageFile
     *   orbImg: import('jet/image_file.js').ImageFile
     *   planet0Img: import('jet/image_file.js').ImageFile
     *   font: import('jet/sprite_font.js').SpriteFont
     *   playerImg: import('jet/image_file.js').ImageFile
     *   pressedKeys: Set<string>
     *   getPlayerCenter: () => Vector2 | null,
     *   asteroidParams: {
     *      image: import('jet/image_file.js').ImageFile,
     *      collider: import('jet/rectangle.js').Rectangle,
     *   }[],
     * }} args,
     */
    constructor(args) {
        super(new Vector2(0, 0), 'Level1');

        const skipMs = args.skipMs;
        if (!Number.isFinite(skipMs) || skipMs < 0) {
            throw new RangeError('skipMs must be non-negative and finite');
        }

        /** @type {StaticBgObject | null} */
        this._planet = null;
        /** @type {TextBox | null} */
        this._textBox = null;
        /** @type {import('./alien_wave.js').AlienWave | null} */
        this._alienWave = null;
        /** @type {import('./asteroid_wave.js').AsteroidWave | null} */
        this._asteroidWave = null;
        /** @type {import('./turret_wave.js').TurretWave | null} */
        this._turretWave = null;
        /** @type {import('./orb_wave.js').OrbWave | null} */
        this._orbWave = null;
        /** @type {import('./boss_0.js').Boss0 | null} */
        this._boss0 = null;

        this._completed = false;
        /** @type {AlienWave[]} */
        this._alienWaves = [];
        /** @type {AsteroidWave[]} */
        this._asteroidWaves = [];
        /** @type {TurretWave[]} */
        this._turretWaves = [];
        /** @type {OrbWave[]} */
        this._orbWaves = [];

        // Delays below are relative to the preceding action. Reuse waves within
        // a section so increasing pressure never resets enemies already on screen.
        /** @param {'moderate' | 'many' | 'burst'} intensity */
        const startAliens = (intensity) => {
            const profiles = {
                moderate: {
                    spawn: [6500, 9000],
                    fire: [2200, 4500],
                    count: 5,
                    interval: 350,
                },
                many: {
                    spawn: [3000, 4500],
                    fire: [1500, 3200],
                    count: 5,
                    interval: 250,
                },
                burst: {
                    spawn: [10000, 14000],
                    fire: [700, 1600],
                    count: 8,
                    interval: 150,
                },
            };
            const profile = profiles[intensity];
            this._alienWave = new AlienWave({
                dstRect: args.dstRect,
                alienExplosionSfx: args.alienExplosionSfx,
                alienLaserSfx: args.alienLaserSfx,
                alienBulletImg: args.alienBulletImg,
                alienImg: args.alienImg,
                explosionImg: args.explosionImg,
                minSpawnTimeoutMs: profile.spawn[0],
                maxSpawnTimeoutMs: profile.spawn[1],
                minFireTimeoutMs: profile.fire[0],
                maxFireTimeoutMs: profile.fire[1],
                burstCount: profile.count,
                burstIntervalMs: profile.interval,
                onAlienSpawned: this._onAlienSpawned,
            });
            this._alienWaves.push(this._alienWave);
            this.addChild(this._alienWave);
        };
        const stopAliens = () => {
            this._windDownWave(this._alienWave, this._alienWaves);
            this._alienWave = null;
        };
        /** @param {boolean} many */
        const startTurrets = (many) => {
            this._turretWave = new TurretWave({
                dstRect: args.dstRect,
                bulletImg: args.alienBulletImg,
                turretImg: args.turretImg,
                explosionSound: args.alienExplosionSfx,
                explosionImg: args.explosionImg,
                minSpawnTimeoutMs: many ? 4500 : 10000,
                maxSpawnTimeoutMs: many ? 6500 : 14000,
                fireIntervalMs: many ? 250 : 400,
            });
            this._turretWaves.push(this._turretWave);
            this.addChild(this._turretWave);
        };
        const startAsteroids = () => {
            if (this._asteroidWave) {
                return;
            }
            this._asteroidWave = new AsteroidWave({
                dstRect: args.dstRect,
                asteroidParams: args.asteroidParams,
                minSpawnTimeoutMs: 3500,
                maxSpawnTimeoutMs: 5500,
            });
            this._asteroidWaves.push(this._asteroidWave);
            this.addChild(this._asteroidWave);
        };
        const stopAsteroids = () => {
            this._windDownWave(this._asteroidWave, this._asteroidWaves);
            this._asteroidWave = null;
        };
        /** @param {boolean} keepAsteroids */
        const stopWaves = (keepAsteroids) => {
            stopAliens();
            if (!keepAsteroids) {
                stopAsteroids();
            }
            this._windDownWave(this._turretWave, this._turretWaves);
            this._turretWave = null;
            this._windDownWave(this._orbWave, this._orbWaves);
            this._orbWave = null;
        };
        /** @param {'moderate' | 'fast' | 'heavy'} intensity */
        const startOrbs = (intensity) => {
            const profiles = {
                moderate: { fire: [2500, 4000], spawn: [5500, 7500], max: 2 },
                fast: { fire: [1200, 2000], spawn: [5500, 7500], max: 2 },
                heavy: { fire: [900, 1500], spawn: [3500, 5000], max: 3 },
            };
            const profile = profiles[intensity];
            this._orbWave = new OrbWave({
                dstRect: args.dstRect,
                orbImg: args.orbImg,
                laserSound: args.alienLaserSfx,
                maxOrbs: profile.max,
                bulletImg: args.orbBulletImg,
                bulletSound: args.orbBulletHummingSfx,
                getTargetPosition: args.getPlayerCenter,
                explosionSound: args.alienExplosionSfx,
                explosionImg: args.explosionImg,
                minSpawnTimeoutMs: profile.spawn[0],
                maxSpawnTimeoutMs: profile.spawn[1],
                minFireTimeoutMs: profile.fire[0],
                maxFireTimeoutMs: profile.fire[1],
            });
            this._orbWaves.push(this._orbWave);
            this.addChild(this._orbWave);
        };
        /** @param {string} text */
        const announce = (text) => {
            this._textBox = new TextBox(
                text,
                2,
                5000,
                args.font,
                args.textBoxTickSfx,
                args.textBoxOpenSfx
            );
            this.addChild(this._textBox);
        };
        const textFinished = () => this._textBox === null;
        const enemiesGone = () =>
            this._alienWaves.length === 0 &&
            this._turretWaves.length === 0 &&
            this._orbWaves.length === 0;
        /**
         * @param {number} ms
         * @param {string} text
         * @param {boolean} nextHasAsteroids
         */
        const transition = (ms, text, nextHasAsteroids) => [
            { ms, fn: () => stopWaves(nextHasAsteroids) },
            {
                ms: 0,
                until: () =>
                    enemiesGone() &&
                    (nextHasAsteroids || this._asteroidWaves.length === 0),
                fn: () => announce(text),
            },
        ];

        this._sequence = new Sequence([
            { ms: 2000, fn: () => announce('Alert: Squadron incoming!') },
            { ms: 0, until: textFinished, fn: () => startAliens('moderate') },
            ...transition(22000, 'Approaching guarded asteroid fields!', true),
            {
                ms: 0,
                until: textFinished,
                fn: () => {
                    startTurrets(false);
                    startAsteroids();
                },
            },
            { ms: 24000, fn: () => startAliens('moderate') },
            ...transition(
                26000,
                'New weapon type detected by short range sensors!',
                false
            ),
            { ms: 0, until: textFinished, fn: () => startOrbs('moderate') },
            { ms: 20000, fn: () => startAliens('many') },
            ...transition(26000, 'Heavily guarded Asteroid belt ahead!', true),
            {
                ms: 0,
                until: textFinished,
                fn: () => {
                    startAsteroids();
                    startOrbs('fast');
                },
            },
            { ms: 24000, fn: () => startAliens('many') },
            ...transition(
                28000,
                'Approaching the enemies main attack wave!',
                false
            ),
            {
                ms: 0,
                until: textFinished,
                fn: () => {
                    startTurrets(true);
                    startOrbs('heavy');
                    startAliens('burst');
                },
            },
            ...transition(
                32000,
                'The sensor readings are inconclusive...\fAlert: Heavily armed ship incoming!',
                false
            ),
            {
                ms: 0,
                until: textFinished,
                fn: () => {
                    this._boss0 = new Boss0({
                        envRect: args.dstRect,
                        bossImg: args.bossImg,
                        bulletImg: args.alienBulletImg,
                        orbBulletImg: args.orbBulletImg,
                        grenadeExplosionImg: args.grenadeExplosionImg,
                        grenadeExplosionSound: args.grenadeExplosionSfx,
                        grenadeFallSound: args.grenadeFallSfx,
                        homingSound: args.orbBulletHummingSfx,
                        getTargetPosition: args.getPlayerCenter,
                        laserSound: args.alienLaserSfx,
                        explosionSound: args.alienExplosionSfx,
                    });
                    this.addChild(this._boss0);
                },
            },
            {
                ms: 0,
                until: () => this._boss0 === null,
                fn: () => {
                    const planetSprite = new Sprite(args.planet0Img);
                    this._planet = new StaticBgObject(
                        planetSprite,
                        10 / 2000,
                        new Vector2(
                            args.dstRect.center.x -
                                (2 * planetSprite.frameWidth()) / 3,
                            args.dstRect.top - planetSprite.frameHeight()
                        )
                    );
                    this._children.unshift(this._planet);
                    announce(
                        'HQ: The enemy forces seem to have lost contact to their mother ship and are falling back...'
                    );
                },
            },
            { ms: 0, until: textFinished, fn: () => {} },
            {
                ms: 2500,
                fn: () =>
                    announce(
                        // eslint-disable-next-line quotes
                        "HQ: You arrived just in time! We couldn't have held them back much longer. What a grand day for humanity!"
                    ),
            },
            { ms: 0, until: textFinished, fn: () => {} },
            {
                ms: 2500,
                fn: () => {
                    this._completed = true;
                },
            },
        ]);
        this.addChild(this._sequence);
        // Run earlier actions to initialize the level and retain any remaining delay.
        if (skipMs > 0) {
            this._sequence.update(skipMs);
        }
    }

    /**
     * @param {number} _numAliensSpawned
     */
    _onAlienSpawned = (_numAliensSpawned) => {};

    /**
     * @template {GameObject & { windDown: (onFinished: () => void) => void }} T
     * @param {T | null} wave
     * @param {T[]} waves
     */
    _windDownWave(wave, waves) {
        wave?.windDown(() => {
            this.removeChild(wave);
            const idx = waves.indexOf(wave);
            if (idx !== -1) {
                waves.splice(idx, 1);
            }
        });
    }

    completed() {
        return this._completed;
    }

    stopSounds() {
        this._textBox?.stopSounds();
        this._boss0?.stopSounds();
        for (const wave of this._orbWaves) {
            wave.stopSounds();
        }
    }

    /**
     * @param {import('./bullet.js').Bullet} bullet
     * @param {() => void} onHit
     * @param {(baseScore: number, bonusIncrease: number) => void} onScored
     */
    handlePlayerBulletInteractions(bullet, onHit, onScored) {
        let hit = false;
        for (const alienWave of [...this._alienWaves]) {
            alienWave.forEachAlien((alien) => {
                if (hit || !alien.vulnerable()) {
                    return;
                }
                if (bullet.collider().intersectsWith(alien.collider())) {
                    alien.startExplosion(alienWave.removeAlien);
                    onHit();
                    onScored(SCORE_PER_ALIEN, SCORE_BONUS_INCR_PER_ALIEN);
                    hit = true;
                }
            });
        }
        if (hit) {
            return;
        }
        for (const turretWave of [...this._turretWaves]) {
            turretWave.forEachTurret((turret) => {
                if (hit || !turret.vulnerable()) {
                    return;
                }
                if (bullet.collider().intersectsWith(turret.collider())) {
                    const destroyed = turret.hit(turretWave.removeTurret);
                    onHit();
                    if (destroyed) {
                        onScored(SCORE_PER_TURRET, SCORE_BONUS_INCR_PER_TURRET);
                    }
                    hit = true;
                }
            });
        }
        if (hit) {
            return;
        }
        for (const orbWave of [...this._orbWaves]) {
            orbWave.forEachOrb((orb) => {
                if (hit || !orb.vulnerable()) {
                    return;
                }
                if (bullet.collider().intersectsWith(orb.collider())) {
                    const destroyed = orb.hit(orbWave.removeOrb);
                    onHit();
                    if (destroyed) {
                        onScored(SCORE_PER_ORB, SCORE_BONUS_INCR_PER_ORB);
                    }
                    hit = true;
                }
            });
        }
        if (hit) {
            return;
        }
        const boss0 = this._boss0;
        if (boss0 && bullet.collider().intersectsWith(boss0.hitbox())) {
            boss0.hit();
            if (boss0.defeated()) {
                boss0.stopSounds();
                this.removeChild(boss0);
                this._boss0 = null;
            }
            onHit();
            return;
        }
        for (const asteroidWave of [...this._asteroidWaves]) {
            asteroidWave.forEachAsteroid((asteroid) => {
                if (hit) {
                    return;
                }
                if (bullet.collider().intersectsWith(asteroid.collider())) {
                    onHit();
                    hit = true;
                }
            });
        }
    }

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerCollision
     */
    handleTurretInteractions(player = undefined, onPlayerCollision = () => {}) {
        for (const turretWave of [...this._turretWaves]) {
            turretWave.forEachTurret((turret) => {
                if (turret.finishedManeuver()) {
                    turretWave.removeTurret(turret);
                } else if (
                    player?.vulnerable() &&
                    turret.collider().intersectsWith(player.collider())
                ) {
                    onPlayerCollision();
                }
            });
        }
    }

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerCollision
     */
    handleOrbInteractions(player = undefined, onPlayerCollision = () => {}) {
        for (const orbWave of [...this._orbWaves]) {
            orbWave.forEachOrb((orb) => {
                if (
                    player?.vulnerable() &&
                    orb.vulnerable() &&
                    orb.collider().intersectsWith(player.collider())
                ) {
                    onPlayerCollision();
                }
            });
        }
    }

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerHit
     */
    handleOrbBulletInteractions(player = undefined, onPlayerHit = () => {}) {
        for (const orbWave of [...this._orbWaves]) {
            orbWave.forEachBullet((bullet) => {
                if (
                    player?.vulnerable() &&
                    bullet.collider().intersectsWith(player.collider())
                ) {
                    orbWave.removeBullet(bullet);
                    onPlayerHit();
                }
            });
        }
    }

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerCollision
     */
    handleBoss0Interactions(player = undefined, onPlayerCollision = () => {}) {
        const boss0 = this._boss0;
        if (
            player?.vulnerable() &&
            boss0 &&
            boss0.collider().intersectsWith(player.collider())
        ) {
            onPlayerCollision();
        }
    }

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerHit
     */
    handleBoss0GrenadeInteractions(player = undefined, onPlayerHit = () => {}) {
        this._boss0?.forEachGrenade((grenade) => {
            const collider = grenade.collider();
            if (
                player?.vulnerable() &&
                collider?.intersectsWith(player.collider())
            ) {
                onPlayerHit();
            }
        });
    }

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerHit
     */
    handleBoss0BulletInteractions(player = undefined, onPlayerHit = () => {}) {
        const boss0 = this._boss0;
        boss0?.forEachBullet((bullet) => {
            if (
                player?.vulnerable() &&
                bullet.collider().intersectsWith(player.collider())
            ) {
                boss0.removeBullet(bullet);
                onPlayerHit();
            }
        });
    }

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerHit
     */
    handleTurretBulletInteractions(player = undefined, onPlayerHit = () => {}) {
        for (const turretWave of [...this._turretWaves]) {
            turretWave.forEachBullet((bullet) => {
                if (turretWave.bulletOutOfSight(bullet)) {
                    turretWave.removeBullet(bullet);
                } else if (
                    player?.vulnerable() &&
                    bullet.collider().intersectsWith(player.collider())
                ) {
                    turretWave.removeBullet(bullet);
                    onPlayerHit();
                }
            });
        }
    }

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerCollision
     */
    handleAlienShipInteractions(
        player = undefined,
        onPlayerCollision = () => {}
    ) {
        for (const alienWave of [...this._alienWaves]) {
            alienWave.forEachAlien((alien) => {
                if (alien.finishedManeuver()) {
                    alienWave.removeAlien(alien);
                } else if (player) {
                    if (!player.vulnerable()) {
                        return;
                    }
                    if (alien.collider().intersectsWith(player.collider())) {
                        onPlayerCollision();
                    }
                }
            });
        }
    }

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerCollision
     */
    handleAsteroidInteractions(
        player = undefined,
        onPlayerCollision = () => {}
    ) {
        for (const asteroidWave of [...this._asteroidWaves]) {
            asteroidWave.forEachAsteroid((asteroid) => {
                if (asteroid.finishedManeuver()) {
                    asteroidWave.removeAsteroid(asteroid);
                } else if (player) {
                    if (!player.vulnerable()) {
                        return;
                    }
                    if (asteroid.collider().intersectsWith(player.collider())) {
                        onPlayerCollision();
                    }
                }
            });
        }
    }

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerHit
     */
    handleAlienBulletInteractions(player = undefined, onPlayerHit = () => {}) {
        for (const alienWave of [...this._alienWaves]) {
            alienWave.forEachAlienBullet((bullet) => {
                if (bullet.outOfSight()) {
                    alienWave.removeAlienBullet(bullet);
                } else if (player) {
                    if (!player.vulnerable()) {
                        return;
                    }
                    if (bullet.collider().intersectsWith(player.collider())) {
                        alienWave.removeAlienBullet(bullet);
                        onPlayerHit();
                    }
                }
            });
        }
    }

    /**
     * @param {number} elapsedMs
     */
    update(elapsedMs) {
        this.updateChildren(elapsedMs);
        if (this._textBox?.finished()) {
            this.removeChild(this._textBox);
            this._textBox = null;
        }
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        this.drawChildren(drawingContext);
    }
}
