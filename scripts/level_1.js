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

        // Delays are relative to the preceding entry. Each wave type has at most
        // one wave at a time, kept in its list until wind-down finishes.
        this._sequence = new Sequence([
            {
                ms: 2000,
                fn: () => {
                    this._textBox = new TextBox(
                        'Alert: Squadron incoming!',
                        2,
                        5000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            {
                ms: 0,
                until: () => this._textBox === null,
                fn: () => {
                    const alienWave = new AlienWave({
                        dstRect: args.dstRect,
                        alienExplosionSfx: args.alienExplosionSfx,
                        alienLaserSfx: args.alienLaserSfx,
                        alienBulletImg: args.alienBulletImg,
                        alienImg: args.alienImg,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 6500,
                        maxSpawnTimeoutMs: 9000,
                        minFireTimeoutMs: 2200,
                        maxFireTimeoutMs: 4500,
                        burstCount: 5,
                        burstIntervalMs: 350,
                        onAlienSpawned: this._onAlienSpawned,
                    });
                    this._alienWaves.push(alienWave);
                    this.addChild(alienWave);
                },
            },
            {
                ms: 22000,
                fn: () => {
                    const [alienWave] = this._alienWaves;
                    alienWave?.windDown(() => {
                        this.removeChild(alienWave);
                        this._alienWaves.pop();
                    });
                },
            },

            {
                ms: 0,
                until: () =>
                    this._alienWaves.length === 0 &&
                    this._turretWaves.length === 0 &&
                    this._orbWaves.length === 0,
                fn: () => {
                    this._textBox = new TextBox(
                        'Approaching guarded asteroid fields!',
                        2,
                        5000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            {
                ms: 0,
                until: () => this._textBox === null,
                fn: () => {
                    const turretWave = new TurretWave({
                        dstRect: args.dstRect,
                        bulletImg: args.alienBulletImg,
                        turretImg: args.turretImg,
                        explosionSound: args.alienExplosionSfx,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 10000,
                        maxSpawnTimeoutMs: 14000,
                        fireIntervalMs: 400,
                    });
                    this._turretWaves.push(turretWave);
                    this.addChild(turretWave);

                    const asteroidWave = new AsteroidWave({
                        dstRect: args.dstRect,
                        asteroidParams: args.asteroidParams,
                        minSpawnTimeoutMs: 3500,
                        maxSpawnTimeoutMs: 5500,
                    });
                    this._asteroidWaves.push(asteroidWave);
                    this.addChild(asteroidWave);
                },
            },
            {
                ms: 24000,
                fn: () => {
                    const alienWave = new AlienWave({
                        dstRect: args.dstRect,
                        alienExplosionSfx: args.alienExplosionSfx,
                        alienLaserSfx: args.alienLaserSfx,
                        alienBulletImg: args.alienBulletImg,
                        alienImg: args.alienImg,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 6500,
                        maxSpawnTimeoutMs: 9000,
                        minFireTimeoutMs: 2200,
                        maxFireTimeoutMs: 4500,
                        burstCount: 5,
                        burstIntervalMs: 350,
                        onAlienSpawned: this._onAlienSpawned,
                    });
                    this._alienWaves.push(alienWave);
                    this.addChild(alienWave);
                },
            },
            {
                ms: 26000,
                fn: () => {
                    const [alienWave] = this._alienWaves;
                    alienWave?.windDown(() => {
                        this.removeChild(alienWave);
                        this._alienWaves.pop();
                    });

                    const [asteroidWave] = this._asteroidWaves;
                    asteroidWave?.windDown(() => {
                        this.removeChild(asteroidWave);
                        this._asteroidWaves.pop();
                    });

                    const [turretWave] = this._turretWaves;
                    turretWave?.windDown(() => {
                        this.removeChild(turretWave);
                        this._turretWaves.pop();
                    });
                },
            },

            {
                ms: 0,
                until: () =>
                    this._alienWaves.length === 0 &&
                    this._turretWaves.length === 0 &&
                    this._orbWaves.length === 0 &&
                    this._asteroidWaves.length === 0,
                fn: () => {
                    this._textBox = new TextBox(
                        'New weapon type detected by short range sensors!',
                        2,
                        5000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            {
                ms: 0,
                until: () => this._textBox === null,
                fn: () => {
                    const orbWave = new OrbWave({
                        dstRect: args.dstRect,
                        orbImg: args.orbImg,
                        laserSound: args.alienLaserSfx,
                        maxOrbs: 2,
                        bulletImg: args.orbBulletImg,
                        bulletSound: args.orbBulletHummingSfx,
                        getTargetPosition: args.getPlayerCenter,
                        explosionSound: args.alienExplosionSfx,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 5500,
                        maxSpawnTimeoutMs: 7500,
                        minFireTimeoutMs: 2500,
                        maxFireTimeoutMs: 4000,
                    });
                    this._orbWaves.push(orbWave);
                    this.addChild(orbWave);
                },
            },
            {
                ms: 20000,
                fn: () => {
                    const alienWave = new AlienWave({
                        dstRect: args.dstRect,
                        alienExplosionSfx: args.alienExplosionSfx,
                        alienLaserSfx: args.alienLaserSfx,
                        alienBulletImg: args.alienBulletImg,
                        alienImg: args.alienImg,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 3000,
                        maxSpawnTimeoutMs: 4500,
                        minFireTimeoutMs: 1500,
                        maxFireTimeoutMs: 3200,
                        burstCount: 5,
                        burstIntervalMs: 250,
                        onAlienSpawned: this._onAlienSpawned,
                    });
                    this._alienWaves.push(alienWave);
                    this.addChild(alienWave);
                },
            },
            {
                ms: 26000,
                fn: () => {
                    const [alienWave] = this._alienWaves;
                    alienWave?.windDown(() => {
                        this.removeChild(alienWave);
                        this._alienWaves.pop();
                    });

                    const [orbWave] = this._orbWaves;
                    orbWave?.windDown(() => {
                        this.removeChild(orbWave);
                        this._orbWaves.pop();
                    });
                },
            },

            {
                ms: 0,
                until: () =>
                    this._alienWaves.length === 0 &&
                    this._turretWaves.length === 0 &&
                    this._orbWaves.length === 0,
                fn: () => {
                    this._textBox = new TextBox(
                        'Heavily guarded Asteroid belt ahead!',
                        2,
                        5000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            {
                ms: 0,
                until: () => this._textBox === null,
                fn: () => {
                    const asteroidWave = new AsteroidWave({
                        dstRect: args.dstRect,
                        asteroidParams: args.asteroidParams,
                        minSpawnTimeoutMs: 3500,
                        maxSpawnTimeoutMs: 5500,
                    });
                    this._asteroidWaves.push(asteroidWave);
                    this.addChild(asteroidWave);

                    const orbWave = new OrbWave({
                        dstRect: args.dstRect,
                        orbImg: args.orbImg,
                        laserSound: args.alienLaserSfx,
                        maxOrbs: 2,
                        bulletImg: args.orbBulletImg,
                        bulletSound: args.orbBulletHummingSfx,
                        getTargetPosition: args.getPlayerCenter,
                        explosionSound: args.alienExplosionSfx,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 5500,
                        maxSpawnTimeoutMs: 7500,
                        minFireTimeoutMs: 1200,
                        maxFireTimeoutMs: 2000,
                    });
                    this._orbWaves.push(orbWave);
                    this.addChild(orbWave);
                },
            },
            {
                ms: 24000,
                fn: () => {
                    const alienWave = new AlienWave({
                        dstRect: args.dstRect,
                        alienExplosionSfx: args.alienExplosionSfx,
                        alienLaserSfx: args.alienLaserSfx,
                        alienBulletImg: args.alienBulletImg,
                        alienImg: args.alienImg,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 3000,
                        maxSpawnTimeoutMs: 4500,
                        minFireTimeoutMs: 1500,
                        maxFireTimeoutMs: 3200,
                        burstCount: 5,
                        burstIntervalMs: 250,
                        onAlienSpawned: this._onAlienSpawned,
                    });
                    this._alienWaves.push(alienWave);
                    this.addChild(alienWave);
                },
            },
            {
                ms: 28000,
                fn: () => {
                    const [alienWave] = this._alienWaves;
                    alienWave?.windDown(() => {
                        this.removeChild(alienWave);
                        this._alienWaves.pop();
                    });

                    const [asteroidWave] = this._asteroidWaves;
                    asteroidWave?.windDown(() => {
                        this.removeChild(asteroidWave);
                        this._asteroidWaves.pop();
                    });

                    const [orbWave] = this._orbWaves;
                    orbWave?.windDown(() => {
                        this.removeChild(orbWave);
                        this._orbWaves.pop();
                    });
                },
            },

            {
                ms: 0,
                until: () =>
                    this._alienWaves.length === 0 &&
                    this._turretWaves.length === 0 &&
                    this._orbWaves.length === 0 &&
                    this._asteroidWaves.length === 0,
                fn: () => {
                    this._textBox = new TextBox(
                        'Approaching the enemies main attack wave!',
                        2,
                        5000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            {
                ms: 0,
                until: () => this._textBox === null,
                fn: () => {
                    const turretWave = new TurretWave({
                        dstRect: args.dstRect,
                        bulletImg: args.alienBulletImg,
                        turretImg: args.turretImg,
                        explosionSound: args.alienExplosionSfx,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 4500,
                        maxSpawnTimeoutMs: 6500,
                        fireIntervalMs: 250,
                    });
                    this._turretWaves.push(turretWave);
                    this.addChild(turretWave);

                    const orbWave = new OrbWave({
                        dstRect: args.dstRect,
                        orbImg: args.orbImg,
                        laserSound: args.alienLaserSfx,
                        maxOrbs: 3,
                        bulletImg: args.orbBulletImg,
                        bulletSound: args.orbBulletHummingSfx,
                        getTargetPosition: args.getPlayerCenter,
                        explosionSound: args.alienExplosionSfx,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 3500,
                        maxSpawnTimeoutMs: 5000,
                        minFireTimeoutMs: 900,
                        maxFireTimeoutMs: 1500,
                    });
                    this._orbWaves.push(orbWave);
                    this.addChild(orbWave);

                    const alienWave = new AlienWave({
                        dstRect: args.dstRect,
                        alienExplosionSfx: args.alienExplosionSfx,
                        alienLaserSfx: args.alienLaserSfx,
                        alienBulletImg: args.alienBulletImg,
                        alienImg: args.alienImg,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 10000,
                        maxSpawnTimeoutMs: 14000,
                        minFireTimeoutMs: 700,
                        maxFireTimeoutMs: 1600,
                        burstCount: 8,
                        burstIntervalMs: 150,
                        onAlienSpawned: this._onAlienSpawned,
                    });
                    this._alienWaves.push(alienWave);
                    this.addChild(alienWave);
                },
            },
            {
                ms: 32000,
                fn: () => {
                    const [alienWave] = this._alienWaves;
                    alienWave?.windDown(() => {
                        this.removeChild(alienWave);
                        this._alienWaves.pop();
                    });

                    const [turretWave] = this._turretWaves;
                    turretWave?.windDown(() => {
                        this.removeChild(turretWave);
                        this._turretWaves.pop();
                    });

                    const [orbWave] = this._orbWaves;
                    orbWave?.windDown(() => {
                        this.removeChild(orbWave);
                        this._orbWaves.pop();
                    });
                },
            },

            {
                ms: 0,
                until: () =>
                    this._alienWaves.length === 0 &&
                    this._turretWaves.length === 0 &&
                    this._orbWaves.length === 0 &&
                    this._asteroidWaves.length === 0,
                fn: () => {
                    this._textBox = new TextBox(
                        'The sensor readings are inconclusive...\fAlert: Heavily armed ship incoming!',
                        2,
                        5000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            {
                ms: 0,
                until: () => this._textBox === null,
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

                    this._textBox = new TextBox(
                        'HQ: The enemy forces seem to have lost contact to their mother ship and are falling back...',
                        2,
                        5000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            { ms: 0, until: () => this._textBox === null, fn: () => {} },
            {
                ms: 2500,
                fn: () => {
                    this._textBox = new TextBox(
                        // eslint-disable-next-line quotes
                        "HQ: You arrived just in time! We couldn't have held them back much longer. What a grand day for humanity!",
                        2,
                        5000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            { ms: 0, until: () => this._textBox === null, fn: () => {} },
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
