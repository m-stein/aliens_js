import { AlienWave } from './alien_wave.js';
import { AsteroidWave } from './asteroid_wave.js';
import { TurretWave } from './turret_wave.js';
import { OrbWave } from './orb_wave.js';
import { Boss0 } from './boss_0.js';
import { StaticBgObject } from './static_bg_object.js';
import { Sequence } from './sequence.js';
import { TextBox } from './text_box.js';
import { assertNotNull } from 'jet/assertions.js';
import { GameObject } from 'jet/game_object.js';
import { Sprite } from 'jet/sprite.js';
import { Vector2 } from 'jet/vector_2.js';
import {
    SCORE_BONUS_INCR_PER_ALIEN,
    SCORE_BONUS_INCR_PER_ORB,
    SCORE_BONUS_INCR_PER_TURRET,
    SCORE_PER_ALIEN,
    SCORE_PER_BOSS_0,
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
     *   turretBulletImg: import('jet/image_file.js').ImageFile
     *   turretImg: import('jet/image_file.js').ImageFile
     *   bossImg: import('jet/image_file.js').ImageFile
     *   bossExplosionImg: import('jet/image_file.js').ImageFile
     *   orbImg: import('jet/image_file.js').ImageFile
     *   planet0Img: import('jet/image_file.js').ImageFile
     *   font: import('jet/sprite_font.js').SpriteFont
     *   playerImg: import('jet/image_file.js').ImageFile
     *   pressedKeys: Set<string>
     *   getPlayerCenter: () => Vector2 | null,
     *   onScoreBonus: (points: number) => void,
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
        /** @type {AlienWave | null} */
        this._alienWave = null;
        /** @type {AsteroidWave | null} */
        this._asteroidWave = null;
        /** @type {TurretWave | null} */
        this._turretWave = null;
        /** @type {OrbWave | null} */
        this._orbWave = null;

        // Delays are relative to the preceding entry. Each wave type has at most
        // one wave at a time, kept until wind-down finishes.
        this._sequence = new Sequence([
            // Wave 1: Moderate Aliens only
            {
                delayMs: 2000,
                fn: () => {
                    this._textBox = new TextBox(
                        'OBC: I am picking up an incoming interceptor squadron of the alien forces!',
                        3,
                        7000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            {
                when: () => this._textBox?.finished() === true,
                fn: () => {
                    if (this._textBox) {
                        this.removeChild(this._textBox);
                        this._textBox = null;
                    }

                    this._alienWave = new AlienWave({
                        dstRect: args.dstRect,
                        alienExplosionSfx: args.alienExplosionSfx,
                        alienLaserSfx: args.alienLaserSfx,
                        alienBulletImg: args.alienBulletImg,
                        alienImg: args.alienImg,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 5000,
                        maxSpawnTimeoutMs: 7000,
                        minFireTimeoutMs: 2200,
                        maxFireTimeoutMs: 4200,
                        burstCount: 5,
                        burstIntervalMs: 500,
                        onAlienSpawned: this._onAlienSpawned,
                    });
                    this.addChild(this._alienWave);
                },
            },
            {
                delayMs: 25000,
                fn: () => {
                    this._alienWave?.windDown();
                },
            },
            {
                when: () => this._alienWave?.windDownFinished() === true,
                fn: () => {
                    assertNotNull(this._alienWave);
                    this.removeChild(this._alienWave);
                    this._alienWave = null;
                },
            },

            // Wave 2: Asteroids. then also moderate Turrets, then also moderate Aliens
            {
                delayMs: 0,
                fn: () => {
                    this._asteroidWave = new AsteroidWave({
                        dstRect: args.dstRect,
                        asteroidParams: args.asteroidParams,
                        minSpawnTimeoutMs: 3500,
                        maxSpawnTimeoutMs: 5500,
                    });
                    this.addChild(this._asteroidWave);

                    this._textBox = new TextBox(
                        'OBC: We are approaching uncharted asteroid fields!',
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
                delayMs: 15000,
                fn: () => {
                    assertNotNull(this._textBox);
                    this.removeChild(this._textBox);
                    this._textBox = new TextBox(
                        'OBC: Watch out! I am detecting some kind of defense machinery nearby!',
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
                when: () => this._textBox?.finished() === true,
                fn: () => {
                    assertNotNull(this._textBox);
                    this.removeChild(this._textBox);
                    this._textBox = null;

                    this._turretWave = new TurretWave({
                        dstRect: args.dstRect,
                        bulletImg: args.turretBulletImg,
                        turretImg: args.turretImg,
                        explosionSound: args.alienExplosionSfx,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 10000,
                        maxSpawnTimeoutMs: 14000,
                        fireIntervalMs: 400,
                    });
                    this.addChild(this._turretWave);
                },
            },
            {
                delayMs: 30000,
                fn: () => {
                    this._alienWave = new AlienWave({
                        dstRect: args.dstRect,
                        alienExplosionSfx: args.alienExplosionSfx,
                        alienLaserSfx: args.alienLaserSfx,
                        alienBulletImg: args.alienBulletImg,
                        alienImg: args.alienImg,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 6500,
                        maxSpawnTimeoutMs: 9000,
                        minFireTimeoutMs: 2500,
                        maxFireTimeoutMs: 4500,
                        burstCount: 3,
                        burstIntervalMs: 300,
                        onAlienSpawned: this._onAlienSpawned,
                    });
                    this.addChild(this._alienWave);
                },
            },
            {
                delayMs: 26000,
                fn: () => {
                    this._alienWave?.windDown();
                    this._asteroidWave?.windDown();
                    this._turretWave?.windDown();
                },
            },
            {
                when: () =>
                    this._alienWave?.windDownFinished() === true &&
                    this._asteroidWave?.windDownFinished() === true &&
                    this._turretWave?.windDownFinished() === true,
                fn: () => {
                    assertNotNull(this._alienWave);
                    assertNotNull(this._asteroidWave);
                    assertNotNull(this._turretWave);

                    this.removeChild(this._alienWave);
                    this._alienWave = null;
                    this.removeChild(this._asteroidWave);
                    this._asteroidWave = null;
                    this.removeChild(this._turretWave);
                    this._turretWave = null;
                },
            },

            // Wave 3: Orbs and then Aliens
            {
                delayMs: 0,
                fn: () => {
                    this._textBox = new TextBox(
                        'OBC: Good job! But no time to lean back: Another wave is approaching... And they have strong shields.',
                        3,
                        7000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            {
                when: () => this._textBox?.finished() === true,
                fn: () => {
                    assertNotNull(this._textBox);
                    this.removeChild(this._textBox);
                    this._textBox = null;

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
                        minSpawnTimeoutMs: 4500,
                        maxSpawnTimeoutMs: 6500,
                        minFireTimeoutMs: 2000,
                        maxFireTimeoutMs: 4000,
                    });
                    this.addChild(this._orbWave);
                },
            },
            {
                delayMs: 20000,
                fn: () => {
                    this._alienWave = new AlienWave({
                        dstRect: args.dstRect,
                        alienExplosionSfx: args.alienExplosionSfx,
                        alienLaserSfx: args.alienLaserSfx,
                        alienBulletImg: args.alienBulletImg,
                        alienImg: args.alienImg,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 5000,
                        maxSpawnTimeoutMs: 7000,
                        minFireTimeoutMs: 2200,
                        maxFireTimeoutMs: 4200,
                        burstCount: 5,
                        burstIntervalMs: 300,
                        onAlienSpawned: this._onAlienSpawned,
                    });
                    this.addChild(this._alienWave);
                },
            },
            {
                delayMs: 26000,
                fn: () => {
                    this._alienWave?.windDown();
                    this._orbWave?.windDown();
                },
            },
            {
                when: () =>
                    this._alienWave?.windDownFinished() === true &&
                    this._orbWave?.windDownFinished() === true,
                fn: () => {
                    assertNotNull(this._alienWave);
                    assertNotNull(this._orbWave);

                    this.removeChild(this._alienWave);
                    this._alienWave = null;
                    this.removeChild(this._orbWave);
                    this._orbWave = null;
                },
            },

            // Wave 4: Asteroids first, then Orbs, Turrets and Aliens
            {
                delayMs: 0,
                fn: () => {
                    this._textBox = new TextBox(
                        'OBC: Heavily guarded asteroid belt ahead!',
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
                when: () => this._textBox?.finished() === true,
                fn: () => {
                    if (this._textBox) {
                        this.removeChild(this._textBox);
                        this._textBox = null;
                    }

                    this._asteroidWave = new AsteroidWave({
                        dstRect: args.dstRect,
                        asteroidParams: args.asteroidParams,
                        minSpawnTimeoutMs: 6000,
                        maxSpawnTimeoutMs: 8000,
                    });
                    this.addChild(this._asteroidWave);
                },
            },
            {
                delayMs: 7000,
                fn: () => {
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
                        minSpawnTimeoutMs: 7000,
                        maxSpawnTimeoutMs: 7000,
                        minFireTimeoutMs: 2500,
                        maxFireTimeoutMs: 2500,
                    });
                    this.addChild(this._orbWave);
                },
            },
            {
                delayMs: 5000,
                fn: () => {
                    this._turretWave = new TurretWave({
                        dstRect: args.dstRect,
                        bulletImg: args.turretBulletImg,
                        turretImg: args.turretImg,
                        explosionSound: args.alienExplosionSfx,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 29000,
                        maxSpawnTimeoutMs: 20000,
                        fireIntervalMs: 400,
                    });
                    this.addChild(this._turretWave);
                },
            },
            {
                delayMs: 5000,
                fn: () => {
                    this._alienWave = new AlienWave({
                        dstRect: args.dstRect,
                        alienExplosionSfx: args.alienExplosionSfx,
                        alienLaserSfx: args.alienLaserSfx,
                        alienBulletImg: args.alienBulletImg,
                        alienImg: args.alienImg,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 7000,
                        maxSpawnTimeoutMs: 7000,
                        minFireTimeoutMs: 2000,
                        maxFireTimeoutMs: 3000,
                        burstCount: 5,
                        burstIntervalMs: 200,
                        onAlienSpawned: this._onAlienSpawned,
                    });
                    this.addChild(this._alienWave);
                },
            },
            {
                delayMs: 22000,
                fn: () => {
                    this._alienWave?.windDown();
                    this._orbWave?.windDown();
                    this._turretWave?.windDown();
                },
            },
            {
                when: () =>
                    this._alienWave?.windDownFinished() === true &&
                    this._orbWave?.windDownFinished() === true &&
                    this._turretWave?.windDownFinished() === true,
                fn: () => {
                    assertNotNull(this._alienWave);
                    assertNotNull(this._orbWave);
                    assertNotNull(this._turretWave);

                    this.removeChild(this._alienWave);
                    this._alienWave = null;
                    this.removeChild(this._orbWave);
                    this._orbWave = null;
                    this.removeChild(this._turretWave);
                    this._turretWave = null;

                    // The asteroid field drains during the warning before the boss.
                    this._asteroidWave?.windDown();
                },
            },

            /*
            // Wave 5: The final stand before the endboss
            {
                delayMs: 0,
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
                when: () =>
                    this._textBox?.finished() === true &&
                    this._asteroidWave?.windDownFinished() === true,
                fn: () => {
                    assertNotNull(this._asteroidWave);
                    this.removeChild(this._asteroidWave);
                    this._asteroidWave = null;

                    assertNotNull(this._textBox);
                    this.removeChild(this._textBox);
                    this._textBox = null;

                    this._turretWave = new TurretWave({
                        dstRect: args.dstRect,
                        bulletImg: args.turretBulletImg,
                        turretImg: args.turretImg,
                        explosionSound: args.alienExplosionSfx,
                        explosionImg: args.explosionImg,
                        minSpawnTimeoutMs: 4500,
                        maxSpawnTimeoutMs: 6500,
                        fireIntervalMs: 250,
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
                        minSpawnTimeoutMs: 3500,
                        maxSpawnTimeoutMs: 5000,
                        minFireTimeoutMs: 900,
                        maxFireTimeoutMs: 1500,
                    });
                    this.addChild(this._orbWave);

                    this._alienWave = new AlienWave({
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
                    this.addChild(this._alienWave);
                },
            },
            {
                delayMs: 32000,
                fn: () => {
                    this._alienWave?.windDown();
                    this._turretWave?.windDown();
                    this._orbWave?.windDown();
                },
            },

            {
                when: () =>
                    this._alienWave?.windDownFinished() === true &&
                    this._turretWave?.windDownFinished() === true &&
                    this._orbWave?.windDownFinished() === true,
                fn: () => {
                    assertNotNull(this._alienWave);
                    assertNotNull(this._turretWave);
                    assertNotNull(this._orbWave);

                    this.removeChild(this._alienWave);
                    this._alienWave = null;
                    this.removeChild(this._turretWave);
                    this._turretWave = null;
                    this.removeChild(this._orbWave);
                    this._orbWave = null;
                },
            },
*/
            {
                delayMs: 0,
                fn: () => {
                    this._textBox = new TextBox(
                        'OBC: I am picking up something big and fast beyond these asteroids... But my sensor readings are erratic...',
                        3,
                        7000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            {
                when: () =>
                    this._textBox?.finished() === true &&
                    this._asteroidWave?.windDownFinished() === true,
                fn: () => {
                    if (this._textBox) {
                        this.removeChild(this._textBox);
                        this._textBox = null;
                    }
                    this._textBox = new TextBox(
                        'OBC: Alert! Heavily armed ship incoming!',
                        2,
                        3000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            {
                when: () => this._textBox?.finished() === true,
                fn: () => {
                    if (this._textBox) {
                        this.removeChild(this._textBox);
                        this._textBox = null;
                    }
                    this._boss0 = new Boss0({
                        envRect: args.dstRect,
                        bossImg: args.bossImg,
                        bossExplosionImg: args.bossExplosionImg,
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
                when: () => this._boss0?.defeated() === true,
                fn: () => {
                    assertNotNull(this._boss0);
                    args.onScoreBonus(SCORE_PER_BOSS_0);
                    this._boss0.stopSounds();
                    this.removeChild(this._boss0);
                    this._boss0 = null;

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
                        'HQ: Is this you major...',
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
                when: () => this._textBox?.finished() === true,
                fn: () => {
                    if (this._textBox) {
                        this.removeChild(this._textBox);
                        this._textBox = null;
                    }
                },
            },
            {
                delayMs: 5000,
                fn: () => {
                    this._textBox = new TextBox(
                        'HQ: It is incredible! The enemy forces seem to have lost contact to their mother ship and are falling back...',
                        3,
                        7000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            {
                when: () => this._textBox?.finished() === true,
                fn: () => {
                    if (this._textBox) {
                        this.removeChild(this._textBox);
                        this._textBox = null;
                    }
                },
            },
            {
                delayMs: 5000,
                fn: () => {
                    this._textBox = new TextBox(
                        // eslint-disable-next-line quotes
                        "HQ: You arrived just in time! We couldn't have held them back much longer. What a grand day for humanity!",
                        3,
                        7000,
                        args.font,
                        args.textBoxTickSfx,
                        args.textBoxOpenSfx
                    );
                    this.addChild(this._textBox);
                },
            },
            {
                when: () => this._textBox?.finished() === true,
                fn: () => {
                    if (this._textBox) {
                        this.removeChild(this._textBox);
                        this._textBox = null;
                    }
                },
            },
            {
                delayMs: 2500,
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

    *clonedSounds() {
        if (this._orbWave) {
            yield this._orbWave.bulletSound();
        }
        if (this._boss0) {
            yield* this._boss0.clonedSounds();
        }
    }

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
        alienWave?.forEachAlien((alien) => {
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
        if (hit) {
            return;
        }
        const turretWave = this._turretWave;
        turretWave?.forEachTurret((turret) => {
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
        if (hit) {
            return;
        }
        const orbWave = this._orbWave;
        orbWave?.forEachOrb((orb) => {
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
        if (hit) {
            return;
        }
        const boss0 = this._boss0;
        if (
            boss0?.vulnerable() &&
            bullet.collider().intersectsWith(boss0.hitbox())
        ) {
            boss0.hit();
            onHit();
            return;
        }
        this._asteroidWave?.forEachAsteroid((asteroid) => {
            if (hit) {
                return;
            }
            if (bullet.collider().intersectsWith(asteroid.collider())) {
                onHit();
                hit = true;
            }
        });
    }

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerCollision
     */
    handleTurretInteractions(player = undefined, onPlayerCollision = () => {}) {
        const turretWave = this._turretWave;
        turretWave?.forEachTurret((turret) => {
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
            boss0?.vulnerable() &&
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
        turretWave?.forEachBullet((bullet) => {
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

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerCollision
     */
    handleAlienShipInteractions(
        player = undefined,
        onPlayerCollision = () => {}
    ) {
        const alienWave = this._alienWave;
        alienWave?.forEachAlien((alien) => {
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

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerCollision
     */
    handleAsteroidInteractions(
        player = undefined,
        onPlayerCollision = () => {}
    ) {
        const asteroidWave = this._asteroidWave;
        asteroidWave?.forEachAsteroid((asteroid) => {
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

    /**
     * @param {import('./player.js').Player | undefined} player
     * @param {() => void} onPlayerHit
     */
    handleAlienBulletInteractions(player = undefined, onPlayerHit = () => {}) {
        const alienWave = this._alienWave;
        alienWave?.forEachAlienBullet((bullet) => {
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

    /**
     * @param {number} elapsedMs
     */
    update(elapsedMs) {
        this.updateChildren(elapsedMs);
        if (this._boss0?.defeated()) {
            // The sequence was checked before the boss advanced its fade.
            this._sequence.update(0);
        }
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        this.drawChildren(drawingContext);
    }
}
