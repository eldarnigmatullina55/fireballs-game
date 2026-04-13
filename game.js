(function(){
    "use strict";

    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const p1HeartsDiv = document.getElementById('p1Hearts');
    const p2HeartsDiv = document.getElementById('p2Hearts');
    const resetBtn = document.getElementById('resetButton');

    // ---------- НАСТРОЙКИ ----------
    const WIN_SCORE = 5;
    const GRAVITY = 0.4;          // уменьшена для более высокого прыжка
    const JUMP_FORCE = -9.5;      // увеличен импульс
    const PLAYER_SPEED = 3.8;
    const PLAYER_WIDTH = 24;
    const PLAYER_HEIGHT = 30;
    const FIREBALL_SIZE = 16;
    const FIREBALL_SPEED = 7.5;
    const COOLDOWN_MAX = 18;

    // Платформы
    const platforms = [
        { x: 0, y: canvas.height - 20, w: canvas.width, h: 20 }, // пол
        { x: 150, y: 360, w: 100, h: 16 },
        { x: 400, y: 280, w: 120, h: 16 },
        { x: 650, y: 360, w: 100, h: 16 },
        { x: 250, y: 200, w: 80, h: 16 },
        { x: 550, y: 180, w: 80, h: 16 },
    ];

    // ---------- СОСТОЯНИЕ ИГРЫ ----------
    let gameActive = true;
    let winnerMessage = '';

    let p1 = {
        x: 100, y: 300,
        vx: 0, vy: 0,
        hp: WIN_SCORE,
        cooldown: 0,
        facing: 1,
        onGround: false,
        w: PLAYER_WIDTH,
        h: PLAYER_HEIGHT
    };

    let p2 = {
        x: 750, y: 300,
        vx: 0, vy: 0,
        hp: WIN_SCORE,
        cooldown: 0,
        facing: -1,
        onGround: false,
        w: PLAYER_WIDTH,
        h: PLAYER_HEIGHT
    };

    let fireballs = [];

    const keyState = {
        KeyA: false, KeyD: false, KeyW: false, KeyF: false,
        ArrowLeft: false, ArrowRight: false, ArrowUp: false, Period: false
    };

    // ---------- ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ----------
    function updateHeartsDisplay() {
        p1HeartsDiv.innerHTML = '';
        for (let i = 0; i < WIN_SCORE; i++) {
            const heart = document.createElement('span');
            heart.className = 'heart' + (i >= p1.hp ? ' empty' : '');
            heart.textContent = '❤️';
            p1HeartsDiv.appendChild(heart);
        }
        p2HeartsDiv.innerHTML = '';
        for (let i = 0; i < WIN_SCORE; i++) {
            const heart = document.createElement('span');
            heart.className = 'heart' + (i >= p2.hp ? ' empty' : '');
            heart.textContent = '❤️';
            p2HeartsDiv.appendChild(heart);
        }
    }

    function resetGame() {
        gameActive = true;
        winnerMessage = '';
        p1 = {
            x: 100, y: 300, vx: 0, vy: 0,
            hp: WIN_SCORE, cooldown: 0, facing: 1, onGround: false,
            w: PLAYER_WIDTH, h: PLAYER_HEIGHT
        };
        p2 = {
            x: 750, y: 300, vx: 0, vy: 0,
            hp: WIN_SCORE, cooldown: 0, facing: -1, onGround: false,
            w: PLAYER_WIDTH, h: PLAYER_HEIGHT
        };
        fireballs = [];
        updateHeartsDisplay();
    }

    function checkGameOver() {
        if (!gameActive) return true;
        if (p1.hp <= 0) {
            gameActive = false;
            winnerMessage = '🔥 ПОБЕДИЛ КРАСНЫЙ МАГ 🔥';
            return true;
        } else if (p2.hp <= 0) {
            gameActive = false;
            winnerMessage = '💧 ПОБЕДИЛ СИНИЙ МАГ 💧';
            return true;
        }
        return false;
    }

    function damagePlayer(player, amount = 1) {
        if (!gameActive) return;
        if (player.hp <= 0) return;
        player.hp = Math.max(0, player.hp - amount);
        updateHeartsDisplay();
        checkGameOver();
    }

    function rectCollide(r1, r2) {
        return !(r2.x >= r1.x + r1.w || r2.x + r2.w <= r1.x ||
                 r2.y >= r1.y + r1.h || r2.y + r2.h <= r1.y);
    }

    function handlePlatformCollision(player) {
        player.onGround = false;
        for (let pl of platforms) {
            const playerRect = { x: player.x, y: player.y, w: player.w, h: player.h };
            const platRect = { x: pl.x, y: pl.y, w: pl.w, h: pl.h };
            
            if (!rectCollide(playerRect, platRect)) continue;

            const dx = (player.x + player.w/2) - (pl.x + pl.w/2);
            const dy = (player.y + player.h/2) - (pl.y + pl.h/2);
            const overlapX = (player.w/2 + pl.w/2) - Math.abs(dx);
            const overlapY = (player.h/2 + pl.h/2) - Math.abs(dy);

            if (overlapX < overlapY) {
                if (dx > 0) player.x = pl.x + pl.w;
                else player.x = pl.x - player.w;
                player.vx = 0;
            } else {
                if (dy > 0) {
                    player.y = pl.y + pl.h;
                    player.vy = 0;
                } else {
                    player.y = pl.y - player.h;
                    player.vy = 0;
                    player.onGround = true;
                }
            }
        }
    }

    function spawnFireball(shooter) {
        if (!gameActive) return;
        const startX = shooter.x + shooter.w/2;
        const startY = shooter.y + shooter.h/2 - 4;
        
        fireballs.push({
            x: startX - FIREBALL_SIZE/2,
            y: startY - FIREBALL_SIZE/2,
            vx: shooter.facing * FIREBALL_SPEED,
            vy: 0,
            owner: shooter,
            size: FIREBALL_SIZE,
            color: shooter === p1 ? '#3a86ff' : '#ff4d4d',
            glow: shooter === p1 ? '#aaccff' : '#ffb0b0'
        });
    }

    // ---------- УПРАВЛЕНИЕ ----------
    function handleKeyDown(e) {
        const code = e.code;
        if ([ "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
              "KeyW", "KeyA", "KeyS", "KeyD", "KeyF", "Period" ].includes(code)) {
            e.preventDefault();
        }

        if (code in keyState) {
            keyState[code] = true;
        }

        if (code === 'KeyA') p1.facing = -1;
        if (code === 'KeyD') p1.facing = 1;
        if (code === 'ArrowLeft') p2.facing = -1;
        if (code === 'ArrowRight') p2.facing = 1;
    }

    function handleKeyUp(e) {
        const code = e.code;
        if ([ "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
              "KeyW", "KeyA", "KeyS", "KeyD", "KeyF", "Period" ].includes(code)) {
            e.preventDefault();
        }

        if (code in keyState) {
            keyState[code] = false;
        }
    }

    // ---------- ОБНОВЛЕНИЕ ----------
    function update() {
        if (!gameActive) return;

        // Игрок 1
        p1.vx = 0;
        if (keyState.KeyA) p1.vx = -PLAYER_SPEED;
        if (keyState.KeyD) p1.vx = PLAYER_SPEED;
        
        p1.vy += GRAVITY;
        p1.x += p1.vx;
        p1.y += p1.vy;

        if (keyState.KeyW && p1.onGround) {
            p1.vy = JUMP_FORCE;
            p1.onGround = false;
        }

        handlePlatformCollision(p1);
        p1.x = Math.max(0, Math.min(canvas.width - p1.w, p1.x));
        if (p1.y + p1.h > canvas.height) {
            p1.y = canvas.height - p1.h;
            p1.vy = 0;
            p1.onGround = true;
        }

        // Игрок 2
        p2.vx = 0;
        if (keyState.ArrowLeft) p2.vx = -PLAYER_SPEED;
        if (keyState.ArrowRight) p2.vx = PLAYER_SPEED;
        
        p2.vy += GRAVITY;
        p2.x += p2.vx;
        p2.y += p2.vy;

        if (keyState.ArrowUp && p2.onGround) {
            p2.vy = JUMP_FORCE;
            p2.onGround = false;
        }

        handlePlatformCollision(p2);
        p2.x = Math.max(0, Math.min(canvas.width - p2.w, p2.x));
        if (p2.y + p2.h > canvas.height) {
            p2.y = canvas.height - p2.h;
            p2.vy = 0;
            p2.onGround = true;
        }

        if (p1.cooldown > 0) p1.cooldown--;
        if (p2.cooldown > 0) p2.cooldown--;

        if (keyState.KeyF && p1.cooldown === 0) {
            spawnFireball(p1);
            p1.cooldown = COOLDOWN_MAX;
        }
        if (keyState.Period && p2.cooldown === 0) {
            spawnFireball(p2);
            p2.cooldown = COOLDOWN_MAX;
        }

        // Файерболы
        for (let i = fireballs.length - 1; i >= 0; i--) {
            const fb = fireballs[i];
            fb.x += fb.vx;
            fb.y += fb.vy;

            if (fb.x + fb.size < 0 || fb.x > canvas.width || fb.y + fb.size < 0 || fb.y > canvas.height) {
                fireballs.splice(i, 1);
                continue;
            }

            let hitPlatform = false;
            for (let pl of platforms) {
                if (fb.x < pl.x + pl.w && fb.x + fb.size > pl.x &&
                    fb.y < pl.y + pl.h && fb.y + fb.size > pl.y) {
                    hitPlatform = true;
                    break;
                }
            }
            if (hitPlatform) {
                fireballs.splice(i, 1);
                continue;
            }

            const enemy = (fb.owner === p1) ? p2 : p1;
            if (fb.x < enemy.x + enemy.w && fb.x + fb.size > enemy.x &&
                fb.y < enemy.y + enemy.h && fb.y + fb.size > enemy.y) {
                damagePlayer(enemy, 1);
                fireballs.splice(i, 1);
            }
        }

        checkGameOver();
    }

    // ---------- ОТРИСОВКА ----------
    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        ctx.fillStyle = '#1e243b';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#2f3a5c';
        ctx.lineWidth = 1;
        for (let i = 0; i < canvas.width; i += 40) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, canvas.height);
            ctx.stroke();
        }
        for (let i = 0; i < canvas.height; i += 40) {
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(canvas.width, i);
            ctx.stroke();
        }

        ctx.fillStyle = '#5a4a3a';
        ctx.shadowColor = '#1a130c';
        ctx.shadowOffsetY = 3;
        for (let pl of platforms) {
            ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
            ctx.fillStyle = '#7a6a5a';
            ctx.fillRect(pl.x, pl.y, pl.w, 4);
            ctx.fillStyle = '#4a3a2a';
            ctx.fillRect(pl.x, pl.y + pl.h - 4, pl.w, 4);
            ctx.fillStyle = '#5a4a3a';
        }
        ctx.shadowOffsetY = 0;

        for (let fb of fireballs) {
            ctx.fillStyle = fb.glow;
            ctx.globalAlpha = 0.5;
            ctx.fillRect(fb.x-2, fb.y-2, fb.size+4, fb.size+4);
            ctx.globalAlpha = 1.0;
            ctx.fillStyle = fb.color;
            ctx.fillRect(fb.x, fb.y, fb.size, fb.size);
            ctx.fillStyle = '#fff9e0';
            ctx.fillRect(fb.x+3, fb.y+3, 4, 4);
        }

        drawPlayer(p1, '#3a7bd5', '#1e3a66', '#aaccff');
        drawPlayer(p2, '#c53b3b', '#7a2020', '#ffb0b0');

        if (!gameActive && winnerMessage) {
            ctx.font = 'bold 28px "Courier New", Courier, monospace';
            ctx.fillStyle = '#FFD966';
            ctx.shadowColor = '#aa0000';
            ctx.shadowBlur = 10;
            ctx.textAlign = 'center';
            ctx.fillText(winnerMessage, canvas.width/2, 70);
            ctx.shadowBlur = 0;
            ctx.textAlign = 'left';
        }
    }

    function drawPlayer(p, mainColor, darkColor, lightColor) {
        const x = p.x, y = p.y;
        ctx.fillStyle = '#0a0e18';
        ctx.fillRect(x+3, y+3, p.w, p.h);
        ctx.fillStyle = mainColor;
        ctx.fillRect(x, y, p.w, p.h);
        ctx.fillStyle = darkColor;
        ctx.fillRect(x+2, y-2, p.w-4, 4);
        ctx.fillRect(x-2, y+4, 4, p.h-8);
        ctx.fillRect(x+p.w-2, y+4, 4, p.h-8);
        ctx.fillStyle = '#FFF';
        ctx.fillRect(x+5, y+8, 5, 5);
        ctx.fillRect(x+14, y+8, 5, 5);
        ctx.fillStyle = '#1a1a2c';
        if (p.facing === 1) {
            ctx.fillRect(x+7, y+10, 2, 2);
            ctx.fillRect(x+16, y+10, 2, 2);
        } else {
            ctx.fillRect(x+5, y+10, 2, 2);
            ctx.fillRect(x+14, y+10, 2, 2);
        }
        ctx.fillStyle = '#8B5E3C';
        if (p.facing === 1) {
            ctx.fillRect(x+p.w-3, y+4, 5, 16);
            ctx.fillStyle = '#F4D03F';
            ctx.beginPath();
            ctx.arc(x+p.w+2, y+4, 5, 0, Math.PI*2);
            ctx.fill();
        } else {
            ctx.fillRect(x-2, y+4, 5, 16);
            ctx.fillStyle = '#F4D03F';
            ctx.beginPath();
            ctx.arc(x-3, y+4, 5, 0, Math.PI*2);
            ctx.fill();
        }
        if (p.cooldown > 0) {
            ctx.fillStyle = '#222a44';
            ctx.fillRect(x+4, y+p.h-6, p.w-8, 4);
            ctx.fillStyle = '#f1c40f';
            const percent = (COOLDOWN_MAX - p.cooldown) / COOLDOWN_MAX;
            ctx.fillRect(x+4, y+p.h-6, (p.w-8) * percent, 4);
        }
    }

    // ---------- ЗАПУСК ----------
    function gameLoop() {
        update();
        draw();
        requestAnimationFrame(gameLoop);
    }

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    resetBtn.addEventListener('click', resetGame);

    resetGame();
    gameLoop();
    window.focus();
})();