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
     * Child movements and animations are not fast-forwarded.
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

        this._dstRect = args.dstRect;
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

        this._sequence = new Sequence([
            {
                ms: 0,
                fn: () => {
                    /*
                    this._alienWave = new AlienWave({
                        dstRect: args.dstRect,
                        alienExplosionSfx: args.alienExplosionSfx,
                        alienLaserSfx: args.alienLaserSfx,
                        alienBulletImg: args.alienBulletImg,
                        alienImg: args.alienImg,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 4000,
                        maxSpawnTimeoutMs: 6000,
                        minFireTimeoutMs: 1000,
                        maxFireTimeoutMs: 5000,
                        onAlienSpawned: this._onAlienSpawned,
                    });
                    this.addChild(this._alienWave);

                    this._turretWave = new TurretWave({
                        dstRect: args.dstRect,
                        bulletImg: args.alienBulletImg,
                        turretImg: args.turretImg,
                        explosionSound: args.alienExplosionSfx,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 20000,
                        maxSpawnTimeoutMs: 40000,
                        fireIntervalMs: 200,
                    });
                    this.addChild(this._turretWave);

                    this._orbWave = new OrbWave({
                        dstRect: args.dstRect,
                        orbImg: args.orbImg,
                        laserSound: args.alienLaserSfx,
                        maxOrbs: 3,
                        bulletImg: args.orbBulletImg,
                        bulletSound: args.orbBulletHummingSfx,
                        getTargetPosition: args.getPlayerCenter,
                        explosionSound: args.alienExplosionSfx,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 4000,
                        maxSpawnTimeoutMs: 6000,
                        minFireTimeoutMs: 1000,
                        maxFireTimeoutMs: 3000,
                    });
                    this.addChild(this._orbWave);
                    */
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
                    this.addChild(this._planet);
                    this._textBox = new TextBox(
                        'Dies ist ein Test der TextBox. Der Test soll auch mehrere Pages abspielen. Nun ist der Test zuende und es geht weiter.',
                        2,
                        5000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            /*
            {
                ms: 10000,
                fn: () => {
                    this._asteroidWave = new AsteroidWave({
                        dstRect: args.dstRect,
                        asteroidParams: args.asteroidParams,
                        minSpawnTimeoutMs: 3000,
                        maxSpawnTimeoutMs: 6000,
                    });
                    this.addChild(this._asteroidWave);
                },
            },
            {
                ms: 10000,
                fn: () => {
                    assertNotNull(this._alienWave);
                    const alienWave = this._alienWave;
                    alienWave.windDown(() => {
                        this.removeChild(alienWave);
                        if (this._alienWave === alienWave) {
                            this._alienWave = null;
                        }
                    });
                },
            },
            {
                ms: 10000,
                fn: () => {
                    assertNotNull(this._asteroidWave);
                    const asteroidWave = this._asteroidWave;
                    asteroidWave.windDown(() => {
                        this.removeChild(asteroidWave);
                        if (this._asteroidWave === asteroidWave) {
                            this._asteroidWave = null;
                        }
                    });
                },
            },
            {
                ms: 5000,
                fn: () => {
                    assertNotNull(this._turretWave);
                    const turretWave = this._turretWave;
                    turretWave.windDown(() => {
                        this.removeChild(turretWave);
                        if (this._turretWave === turretWave) {
                            this._turretWave = null;
                        }
                    });
                },
            },
            */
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

    stopSounds() {
        this._textBox?.stopSounds();
        this._boss0?.stopSounds();
        this._orbWave?.stopSounds();
    }

    /**
     * @param {import('./bullet.js').Bullet} bullet
     * @param {() => void} onHit
     * @param {(baseScore: number, bonusIncrease: number) => void} onScored
     */
    handlePlayerBulletInteractions(bullet, onHit, onScored) {
        let hit = false;
        const alienWave = this._alienWave;
        if (alienWave) {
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
        const turretWave = this._turretWave;
        if (turretWave) {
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
        const orbWave = this._orbWave;
        if (orbWave) {
            orbWave.forEachOrb((orb) => {
                if (hit || !orb.vulnerable()) {
                    return;
                }
                if (bullet.collider().intersectsWith(orb.collider())) {
                    orb.startExplosion(orbWave.removeOrb);
                    onHit();
                    onScored(SCORE_PER_ORB, SCORE_BONUS_INCR_PER_ORB);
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
            onHit();
            return;
        }
        const asteroidWave = this._asteroidWave;
        if (asteroidWave) {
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
        const turretWave = this._turretWave;
        if (turretWave) {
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
        this._orbWave?.forEachOrb((orb) => {
            if (
                player?.vulnerable() &&
                orb.vulnerable() &&
                orb.collider().intersectsWith(player.collider())
            ) {
                onPlayerCollision();
            }
        });
    }

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerHit
     */
    handleOrbBulletInteractions(player = undefined, onPlayerHit = () => {}) {
        const orbWave = this._orbWave;
        orbWave?.forEachBullet((bullet) => {
            if (
                player?.vulnerable() &&
                bullet.collider().intersectsWith(player.collider())
            ) {
                orbWave.removeBullet(bullet);
                onPlayerHit();
            }
        });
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
        const turretWave = this._turretWave;
        if (turretWave) {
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
        const alienWave = this._alienWave;
        if (alienWave) {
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
        const asteroidWave = this._asteroidWave;
        if (asteroidWave) {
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
        const alienWave = this._alienWave;
        if (alienWave) {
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
        if (this._planet?.outOfSight(this._dstRect)) {
            this.removeChild(this._planet);
            this._planet = null;
        }
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        this.drawChildren(drawingContext);
    }
}
