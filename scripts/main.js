import { GameEngine } from 'jet/game_engine.js';
import { GameObject } from 'jet/game_object.js';
import { Vector2 } from 'jet/vector_2.js';
import { Rectangle } from 'jet/rectangle.js';
import { SpriteFont, SpriteFontSource } from 'jet/sprite_font.js';
import { charRange } from 'jet/char.js';
import { createEnum } from 'jet/enum.js';
import { AssetManager } from 'jet/asset_manager.js';
import { getHtmlAttr, getHtmlElem } from 'jet/html.js';
import { assertNotNull } from 'jet/assertions.js';
import { Camera } from 'jet/camera.js';

import { Server } from './server.js';
import { Player } from './player.js';
import { Stars } from './stars.js';
import { Settings } from './settings.js';
import { Bullet } from './bullet.js';
import {
    SCORE_BONUS_DECR_PER_MISS,
    SCORE_BONUS_DIV_PER_DEATH,
} from './parameters.js';
import { STATUS_BAR_HEIGHT, StatusBar } from './status_bar.js';
import { MainMenu } from './main_menu.js';
import { GameOver } from './game_over.js';
import { Level1 } from './level_1.js';
import { Victory } from './victory.js';
import { EndScreenText } from './end_screen_text.js';

const MAX_NUM_PLAYER_BULLETS = 3;
const PLAYER_FIRE_REPEAT_INTERVAL_MS = 250;
const AUDIO_ASSETS = [
    { id: 'battle', path: '/music/battle.ogg' },
    { id: 'game_over', path: '/music/game_over.ogg' },
    { id: 'player_laser', path: '/sounds/player_laser.wav' },
    { id: 'player_explosion', path: '/sounds/player_explosion.wav' },
    { id: 'alien_laser', path: '/sounds/alien_laser.wav' },
    { id: 'alien_explosion', path: '/sounds/alien_explosion.wav' },
    { id: 'grenade_explosion', path: '/sounds/grenade_explosion.wav' },
    { id: 'grenade_fall', path: '/sounds/grenade_fall.wav' },
    { id: 'TextBoxTick', path: '/sounds/textbox_tick.ogg' },
    { id: 'TextBoxOpen', path: '/sounds/textbox_open.ogg' },
    { id: 'orb_bullet_humming', path: '/sounds/orb_bullet_humming.wav' },
];

class Main extends GameObject {
    static State = createEnum({
        PressAnyButton: 0,
        MainMenu: 1,
        Level: 2,
        GameOver: 3,
        Victory: 4,
    });

    _tryFirePlayerBullet() {
        if (
            !this._player?.readyToShoot() ||
            this._playerBullets.length >= MAX_NUM_PLAYER_BULLETS
        ) {
            return;
        }
        const bullet = new Bullet(
            this._player.rifleTip(),
            this._assetMgr.imageAsset('bullet')
        );
        this._playerBullets.push(bullet);
        this.addChild(bullet);
        const sound = this._assetMgr.audioAsset('player_laser').htmlElement;
        sound.pause();
        sound.currentTime = 0;
        sound.play();
    }

    /**
     * @param {number} elapsedMs
     */
    _updateHeldFire(elapsedMs) {
        if (this._heldFireElapsedMs === null) {
            return;
        }
        this._heldFireElapsedMs += elapsedMs;
        if (this._heldFireElapsedMs >= PLAYER_FIRE_REPEAT_INTERVAL_MS) {
            this._heldFireElapsedMs %= PLAYER_FIRE_REPEAT_INTERVAL_MS;
            this._tryFirePlayerBullet();
        }
    }

    /**
     * @param {KeyboardEvent} event
     */
    _handleLevelKeyDown(event) {
        if (event.code === this._settings.pauseKey()) {
            this._togglePause();
            return;
        }
        if (this._pause) {
            return;
        }

        switch (event.code) {
            case this._settings.fireKey():
                this._heldFireElapsedMs = 0;
                this._tryFirePlayerBullet();
                break;
            case this._settings.exitKey():
                this._goFromLevelToMainMenu();
                break;
        }
    }

    _togglePause() {
        if (this._pause) {
            const { sounds } = this._pause;
            this._pause = null;
            for (const sound of sounds) {
                sound.play().catch(() => {});
            }
            return;
        }

        assertNotNull(this._score);
        assertNotNull(this._level);
        const sounds = [
            ...AUDIO_ASSETS.map(
                ({ id }) => this._assetMgr.audioAsset(id).htmlElement
            ),
            ...this._level.clonedSounds(),
        ].filter((sound) => !sound.paused && !sound.ended);
        this._pause = {
            text: new EndScreenText(
                this._canvasRect,
                this._bigFont,
                'PAUSED',
                this._smallFont,
                this._score,
                this._server.ttacScoreFor(this._score)
            ),
            sounds,
        };
        for (const sound of sounds) {
            sound.pause();
        }
    }

    /**
     * @param {KeyboardEvent} event
     */
    _handlePressAnyButtonKeyDown(event) {
        switch (event.code) {
            case this._settings.fireKey():
                this._goFromPressAnyButtonToMainMenu();
                break;
        }
    }

    /**
     * @param {KeyboardEvent} event
     */
    _handleMainMenuKeyDown(event) {
        if (this._mainMenu?.acceptsInput()) {
            switch (event.code) {
                case this._settings.fireKey():
                    this._goFromMainMenuToLevel();
                    break;
            }
        }
    }

    /**
     * @param {KeyboardEvent} event
     */
    _handleGameOverKeyDown(event) {
        if (this._gameOver?.acceptsInput()) {
            switch (event.code) {
                case this._settings.fireKey():
                case this._settings.exitKey():
                    this._goFromGameOverToMainMenu();
                    break;
            }
        }
    }

    _tryStartMusic() {
        if (!this._pause && this._music?.paused) {
            this._music.play().catch(() => {});
        }
    }

    _tryStopMusic() {
        if (this._music) {
            this._music.pause();
            this._music.currentTime = 0;
        }
    }

    /**
     * @param {KeyboardEvent} event
     */
    _onKeyDown = (event) => {
        if (!event.repeat && !this._pressedKeys.has(event.code)) {
            switch (this._state) {
                case Main.State.PressAnyButton:
                    this._handlePressAnyButtonKeyDown(event);
                    break;
                case Main.State.MainMenu:
                    this._handleMainMenuKeyDown(event);
                    break;
                case Main.State.Level:
                    this._handleLevelKeyDown(event);
                    break;
                case Main.State.GameOver:
                    this._handleGameOverKeyDown(event);
                    break;
                case Main.State.Victory:
                    if (
                        this._victory?.acceptsInput() &&
                        (event.code === this._settings.fireKey() ||
                            event.code === this._settings.exitKey())
                    ) {
                        this._goFromVictoryToMainMenu();
                    }
                    break;
            }
        }
        this._pressedKeys.add(event.code);
        this._tryStartMusic();
    };

    /**
     * @param {KeyboardEvent} event
     */
    _onKeyUp = (event) => {
        this._pressedKeys.delete(event.code);
        if (event.code === this._settings.fireKey()) {
            this._heldFireElapsedMs = null;
        }
    };

    _onWindowBlur = () => {
        this._pressedKeys.clear();
        this._heldFireElapsedMs = null;
    };

    /**
     *
     * @param {Window} window
     * @param {JSON} jsonParser
     * @param {string} scriptElemId
     */
    constructor(window, jsonParser, scriptElemId) {
        super(new Vector2(0, 0), 'Main');
        this._window = window;
        const scriptElem = getHtmlElem(
            window.document,
            scriptElemId,
            HTMLScriptElement
        );
        this._pressedKeys = new Set();
        /** @type {number | null} */
        this._heldFireElapsedMs = null;
        /** @type {Bullet[]} */
        this._playerBullets = [];
        this._music = null;
        /** @type {{ text: EndScreenText, sounds: HTMLAudioElement[] } | null} */
        this._pause = null;
        this._server = new Server(
            Server.Type.fromString(getHtmlAttr(scriptElem, 'serverType'))
        );
        this._rootPath = getHtmlAttr(scriptElem, 'rootPath');
        this._jsonParser = jsonParser;
        this._canvas = getHtmlElem(
            this._window.document,
            getHtmlAttr(scriptElem, 'canvasId'),
            HTMLCanvasElement
        );
        this._canvasRect = new Rectangle(
            new Vector2(0, 0),
            this._canvas.width,
            this._canvas.height - STATUS_BAR_HEIGHT
        );
        this._settings = new Settings();

        this._window.addEventListener('keydown', this._onKeyDown);
        this._window.addEventListener('keyup', this._onKeyUp);
        this._window.addEventListener('blur', this._onWindowBlur);

        this._cam = new Camera(null, this._canvas.width, this._canvas.height);
        this._gameEngine = new GameEngine(
            this,
            this._cam,
            this._canvas,
            1000 / 60
        );
        this._onAssetsLoaded = () => {
            this.addChild(this._cam);
            this._starLayers = [
                new Stars(
                    0.5,
                    30 / 1000,
                    this._canvasRect,
                    200,
                    this._window.document
                ),
                new Stars(
                    0.3,
                    20 / 1000,
                    this._canvasRect,
                    200,
                    this._window.document
                ),
                new Stars(
                    0.2,
                    10 / 1000,
                    this._canvasRect,
                    200,
                    this._window.document
                ),
            ];
            for (const layer of this._starLayers) {
                this.addChild(layer);
            }
            const fontSrc = this._createFontSource();
            this._smallFont = new SpriteFont(fontSrc, 1);
            this._bigFont = new SpriteFont(fontSrc, 1, 2);
            this._enterPressAnyButton();
            this._switchToMusic(this._assetMgr.audioAsset('battle'));
            this._gameEngine.start();
        };
        this._assetMgr = new AssetManager(
            this._window.document,
            this._rootPath
        );
        this._assetMgr.addImageAssets([
            { id: 'player', path: '/images/player.png' },
            { id: 'turret', path: '/images/turret.png' },
            { id: 'turret_bullet', path: '/images/turret_bullet.png' },
            { id: 'bullet', path: '/images/bullet.png' },
            { id: 'alien', path: '/images/alien.png' },
            { id: 'alien_bullet', path: '/images/alien_bullet.png' },
            { id: 'orb', path: '/images/orb.png' },
            { id: 'boss_0', path: '/images/boss_0.png' },
            { id: 'boss_explosion', path: '/images/boss_explosion.png' },
            { id: 'orb_bullet', path: '/images/orb_bullet.png' },
            { id: 'planet_0', path: '/images/planet_0.png' },
            { id: 'explosion', path: '/images/explosion.png' },
            { id: 'grenade_explosion', path: '/images/grenade_explosion.png' },
            { id: 'asteroid_0', path: '/images/asteroid_0.png' },
            { id: 'asteroid_1', path: '/images/asteroid_1.png' },
            { id: 'asteroid_2', path: '/images/asteroid_2.png' },
            { id: 'asteroid_3', path: '/images/asteroid_3.png' },
            { id: 'asteroid_4', path: '/images/asteroid_4.png' },
            { id: 'asteroid_5', path: '/images/asteroid_5.png' },
            { id: 'live', path: '/images/live.png' },
            { id: 'font', path: '/images/font.png' },
        ]);
        this._assetMgr.addAudioAssets(AUDIO_ASSETS);
        this._assetMgr.loadAssets(this._onAssetsLoaded);
    }

    /**
     * @returns {SpriteFontSource}
     */
    _createFontSource() {
        return new SpriteFontSource(
            this._assetMgr.imageAsset('font'),
            new Vector2(9, 9),
            new Map([
                [new Vector2(32, 0), charRange('A', 'Z')],
                [new Vector2(64, 0), charRange('a', 'z')],
                [new Vector2(15, 0), charRange('0', '9')],
                [new Vector2(25, 0), [':']],
                [new Vector2(12, 0), ['-', '.']],
                [new Vector2(0, 0), ['!']],
                // eslint-disable-next-line quotes
                [new Vector2(6, 0), ["'"]],
            ])
        );
    }

    _enterPressAnyButton() {
        this._state = Main.State.PressAnyButton;
    }

    _enterMainMenu() {
        this._mainMenu = new MainMenu(
            new Rectangle(
                new Vector2(0, 0),
                this._canvas.width,
                this._canvas.height
            ),
            this._bigFont
        );
        this.addChild(this._mainMenu);
        this._state = Main.State.MainMenu;
    }

    _enterGameOver() {
        assertNotNull(this._score);
        this._gameOver = new GameOver(
            this._canvasRect,
            this._bigFont,
            this._smallFont,
            this._score,
            this._server.ttacScoreFor(this._score)
        );
        this.addChild(this._gameOver);
        this._state = Main.State.GameOver;
    }

    /**
     * @param {import('jet/audio_file.js').AudioFile} audioFile
     */
    _switchToMusic(audioFile) {
        this._tryStopMusic();
        this._music = audioFile.htmlElement;
        this._music.loop = true;
        this._tryStartMusic();
    }

    _enterLevel() {
        this._heldFireElapsedMs = null;
        /** @type {Bullet[]} */
        this._playerBullets = [];
        this._player = new Player(
            this._canvasRect,
            this._assetMgr.imageAsset('player'),
            this._pressedKeys
        );
        const asteroidParams = [
            {
                image: this._assetMgr.imageAsset('asteroid_0'),
                collider: new Rectangle(new Vector2(58, 60), 90, 72),
            },
            {
                image: this._assetMgr.imageAsset('asteroid_1'),
                collider: new Rectangle(new Vector2(52, 66), 96, 70),
            },
            {
                image: this._assetMgr.imageAsset('asteroid_2'),
                collider: new Rectangle(new Vector2(60, 82), 134, 88),
            },
            {
                image: this._assetMgr.imageAsset('asteroid_3'),
                collider: new Rectangle(new Vector2(72, 80), 106, 112),
            },
            {
                image: this._assetMgr.imageAsset('asteroid_4'),
                collider: new Rectangle(new Vector2(41, 62), 144, 100),
            },
            {
                image: this._assetMgr.imageAsset('asteroid_5'),
                collider: new Rectangle(new Vector2(42, 66), 142, 85),
            },
        ];
        this._level = new Level1({
            skipMs: 0,
            dstRect: this._canvasRect,
            alienLaserSfx: this._assetMgr.audioAsset('alien_laser'),
            alienExplosionSfx: this._assetMgr.audioAsset('alien_explosion'),
            playerExplosionSfx: this._assetMgr.audioAsset('player_explosion'),
            grenadeExplosionSfx: this._assetMgr.audioAsset('grenade_explosion'),
            grenadeFallSfx: this._assetMgr.audioAsset('grenade_fall'),
            orbBulletHummingSfx:
                this._assetMgr.audioAsset('orb_bullet_humming'),
            textBoxTickSfx: this._assetMgr.audioAsset('TextBoxTick'),
            textBoxOpenSfx: this._assetMgr.audioAsset('TextBoxOpen'),
            alienImg: this._assetMgr.imageAsset('alien'),
            explosionImg: this._assetMgr.imageAsset('explosion'),
            grenadeExplosionImg: this._assetMgr.imageAsset('grenade_explosion'),
            alienBulletImg: this._assetMgr.imageAsset('alien_bullet'),
            orbBulletImg: this._assetMgr.imageAsset('orb_bullet'),
            turretBulletImg: this._assetMgr.imageAsset('turret_bullet'),
            turretImg: this._assetMgr.imageAsset('turret'),
            orbImg: this._assetMgr.imageAsset('orb'),
            bossImg: this._assetMgr.imageAsset('boss_0'),
            bossExplosionImg: this._assetMgr.imageAsset('boss_explosion'),
            planet0Img: this._assetMgr.imageAsset('planet_0'),
            font: this._smallFont,
            asteroidParams: asteroidParams,
            playerImg: this._assetMgr.imageAsset('player'),
            pressedKeys: this._pressedKeys,
            getPlayerCenter: () => this._player?.collider().center ?? null,
            onScoreBonus: (points) => this._awardPoints(points),
        });
        this.addChild(this._level);
        this.addChild(this._player);
        this._score = 0;
        this._bonus = 0;
        this._statusBar = new StatusBar(
            this._canvasRect.bottomLeft(),
            this._canvasRect.width,
            this._smallFont,
            this._score,
            this._bonus,
            this._assetMgr.imageAsset('live')
        );
        this.addChild(this._statusBar);
        this._state = Main.State.Level;
        this._server.logGameStart();
    }

    _goFromPressAnyButtonToMainMenu() {
        this._enterMainMenu();
    }

    _goFromMainMenuToLevel() {
        assertNotNull(this._mainMenu);
        this.removeChild(this._mainMenu);
        this._mainMenu = null;
        this._enterLevel();
    }

    _removeCommonLevelObjects() {
        assertNotNull(this._statusBar);
        this.removeChild(this._statusBar);
        this._statusBar = null;
        this._bonus = null;
        this._score = null;
        assertNotNull(this._level);
        this._level.stopSounds();
        this.removeChild(this._level);
        this._level = null;
        for (const bullet of this._playerBullets) {
            this.removeChild(bullet);
        }
        this._playerBullets = [];
    }

    _onPlayerExplosionEnded = () => {
        this._switchToMusic(this._assetMgr.audioAsset('game_over'));
    };

    _goFromLevelToGameOver() {
        assertNotNull(this._player);
        this.removeChild(this._player);
        this._player = null;
        this._enterGameOver();
        this._tryStopMusic();
        this._music = null;
        this._assetMgr
            .audioAsset('player_explosion')
            .htmlElement.addEventListener(
                'ended',
                this._onPlayerExplosionEnded,
                {
                    once: true,
                }
            );
        this._server.logGameEnd();
    }

    _goFromLevelToMainMenu() {
        this._removeCommonLevelObjects();
        assertNotNull(this._player);
        this.removeChild(this._player);
        this._player = null;
        this._enterMainMenu();
        this._server.logGameEnd();
    }

    _goFromLevelToVictory() {
        assertNotNull(this._player);
        assertNotNull(this._score);
        this.removeChild(this._player);
        this._player = null;
        for (const bullet of this._playerBullets) {
            this.removeChild(bullet);
        }
        this._playerBullets = [];
        this._victory = new Victory(
            this._canvasRect,
            this._bigFont,
            this._smallFont,
            this._score,
            this._server.ttacScoreFor(this._score)
        );
        this.addChild(this._victory);
        this._state = Main.State.Victory;
        this._server.logGameEnd();
    }

    _goFromVictoryToMainMenu() {
        this._removeCommonLevelObjects();
        assertNotNull(this._victory);
        this.removeChild(this._victory);
        this._victory = null;
        this._enterMainMenu();
    }

    _goFromGameOverToMainMenu() {
        this._assetMgr
            .audioAsset('player_explosion')
            .htmlElement.removeEventListener(
                'ended',
                this._onPlayerExplosionEnded
            );
        this._removeCommonLevelObjects();
        assertNotNull(this._gameOver);
        this.removeChild(this._gameOver);
        this._gameOver = null;
        this._enterMainMenu();
        this._switchToMusic(this._assetMgr.audioAsset('battle'));
    }

    /**
     * @param {number} baseScore
     * @param {number} [bonusIncrease]
     */
    _awardPoints(baseScore, bonusIncrease = 0) {
        assertNotNull(this._statusBar);
        assertNotNull(this._score);
        this._score += baseScore + this._bonus;
        this._bonus += bonusIncrease;
        this._statusBar.updateScoreBonusStr(this._score, this._bonus);
        this._gameOver?.updateScore(
            this._score,
            this._server.ttacScoreFor(this._score)
        );
        this._server.logPlayerScoreChanged(this._score);
    }

    _handleInteractionsOfPlayerBullets() {
        assertNotNull(this._statusBar);
        assertNotNull(this._score);
        assertNotNull(this._level);
        for (let idx = this._playerBullets.length - 1; idx >= 0; idx--) {
            const bullet = this._playerBullets[idx];
            if (bullet.outOfSight()) {
                this.removeChild(bullet);
                this._playerBullets.splice(idx, 1);
                if (this._bonus > 0) {
                    this._bonus -= SCORE_BONUS_DECR_PER_MISS;
                    this._statusBar.updateScoreBonusStr(
                        this._score,
                        this._bonus
                    );
                }
            } else {
                this._level.handlePlayerBulletInteractions(
                    bullet,
                    () => {
                        this._playerBullets.splice(idx, 1);
                        this.removeChild(bullet);
                    },
                    (baseScore, bonusIncrease) =>
                        this._awardPoints(baseScore, bonusIncrease)
                );
            }
        }
    }

    _killPlayer = () => {
        assertNotNull(this._statusBar);
        assertNotNull(this._score);
        assertNotNull(this._player);
        const sound = this._assetMgr.audioAsset('player_explosion').htmlElement;
        sound.pause();
        sound.currentTime = 0;
        sound.play();
        this._bonus = Math.floor(this._bonus / SCORE_BONUS_DIV_PER_DEATH);
        this._statusBar.updateScoreBonusStr(this._score, this._bonus);
        this._statusBar.decrNumLives();
        this._player.respawn();
    };

    /**
     * @param {number} elapsedMs
     */
    update(elapsedMs) {
        if (this._pause) {
            return;
        }
        this.updateChildren(elapsedMs);
        switch (this._state) {
            case Main.State.PressAnyButton:
            case Main.State.MainMenu:
            case Main.State.Victory:
                break;
            case Main.State.GameOver:
                assertNotNull(this._level);
                this._handleInteractionsOfPlayerBullets();
                this._level.handleAsteroidInteractions();
                this._level.handleAlienBulletInteractions();
                this._level.handleAlienShipInteractions();
                this._level.handleTurretBulletInteractions();
                this._level.handleTurretInteractions();
                break;
            case Main.State.Level:
                assertNotNull(this._level);
                assertNotNull(this._player);
                assertNotNull(this._statusBar);
                this._handleInteractionsOfPlayerBullets();
                this._level.handleAsteroidInteractions(
                    this._player,
                    this._killPlayer
                );
                this._level.handleAlienBulletInteractions(
                    this._player,
                    this._killPlayer
                );
                this._level.handleAlienShipInteractions(
                    this._player,
                    this._killPlayer
                );
                this._level.handleTurretBulletInteractions(
                    this._player,
                    this._killPlayer
                );
                this._level.handleTurretInteractions(
                    this._player,
                    this._killPlayer
                );
                this._level.handleOrbInteractions(
                    this._player,
                    this._killPlayer
                );
                this._level.handleOrbBulletInteractions(
                    this._player,
                    this._killPlayer
                );
                this._level.handleBoss0Interactions(
                    this._player,
                    this._killPlayer
                );
                this._level.handleBoss0BulletInteractions(
                    this._player,
                    this._killPlayer
                );
                this._level.handleBoss0GrenadeInteractions(
                    this._player,
                    this._killPlayer
                );
                if (this._statusBar.numLives() == 0) {
                    this._goFromLevelToGameOver();
                } else if (this._level.completed()) {
                    this._goFromLevelToVictory();
                } else {
                    this._updateHeldFire(elapsedMs);
                }
                break;
        }
    }

    /**
     * @param {import('jet/drawing_context.js').DrawingContext} drawingContext
     */
    draw(drawingContext) {
        this.drawChildren(drawingContext);
        this._pause?.text.draw(drawingContext);
        if (this._state == Main.State.PressAnyButton) {
            this._smallFont.drawString(
                drawingContext,
                new Vector2(
                    3,
                    this._canvas.height - this._smallFont.lineHeight() - 5
                ),
                'Press any button'
            );
        }
    }
}

new Main(window, JSON, 'mainScript');
