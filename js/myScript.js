// 停止所有正在跑的計時器與動畫迴圈
function stopGameLoop() {
    if (timerId !== null) {
        clearInterval(timerId);
        timerId = null;
    }
    if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
    }
}

// 每顆新方塊出場時重設自由落體初速（高空慢、越掉越快）
function resetGravityDrop() {
    velocity = 1.2 + (level - 1) * 0.4;
    dropAccumulator = 0;
}

// 啟動遊戲主迴圈（依模式切換等速或重力加速度）
function startGameLoop() {
    stopGameLoop();

    if (gameMode === 'classic') {
        // 經典模式：等速下落
        const speed = Math.max(100, 500 - (level - 1) * 50);
        timerId = setInterval(() => {
            if (!isStarted || isGameOver || isPaused) return;
            if (!collide(0, 1)) {
                piece.y++;
            } else {
                lockPiece();
                spawnPiece();
            }
            draw();
        }, speed);
    } else {
        // 進階重力模式：套用 v = v0 + g * t
        lastFrameTime = 0;

        function gravityLoop(timestamp) {
            if (!isStarted || isGameOver) return;

            if (isPaused) {
                lastFrameTime = 0;
                rafId = requestAnimationFrame(gravityLoop);
                return;
            }

            if (lastFrameTime === 0) lastFrameTime = timestamp;
            // 算出兩幀間隔秒數（上限 0.1 秒，避免切分頁回來瞬間暴衝）
            const dt = Math.min((timestamp - lastFrameTime) / 1000, 0.1);
            lastFrameTime = timestamp;

            // 重力加速度 g（格/秒²），會隨等級變強
            const gravityAcc = 4.5 + (level - 1) * 1.2;
            velocity += gravityAcc * dt;
            dropAccumulator += velocity * dt;

            // 滿 1 格才把 piece.y 加 1，原本所有整數碰撞邏輯完全不用動
            while (dropAccumulator >= 1) {
                dropAccumulator -= 1;
                if (!collide(0, 1)) {
                    piece.y++;
                } else {
                    lockPiece();
                    spawnPiece();
                    break;
                }
            }

            draw();
            rafId = requestAnimationFrame(gravityLoop);
        }

        rafId = requestAnimationFrame(gravityLoop);
    }
}

function startGame(mode) {
    gameMode = mode;
    modeLabel.textContent = mode === 'gravity' ? 'GRAVITY' : 'CLASSIC';
    isStarted = true;

    startScreen.classList.add('d-none');
    gameScreen.classList.remove('d-none');
    restartGame();
}

function backToMenu() {
    stopGameLoop();
    isStarted = false;
    isPaused = false;
    isGameOver = false;

    gameOverOverlay.classList.add('d-none');
    gameScreen.classList.add('d-none');
    startScreen.classList.remove('d-none');
}

classicModeBtn.addEventListener('click', () => { classicModeBtn.blur(); startGame('classic'); });
gravityModeBtn.addEventListener('click', () => { gravityModeBtn.blur(); startGame('gravity'); });
menuBtn.addEventListener('click', () => { menuBtn.blur(); backToMenu(); });
overlayRestartBtn.addEventListener('click', () => { overlayRestartBtn.blur(); restartGame(); });
overlayMenuBtn.addEventListener('click', () => { overlayMenuBtn.blur(); backToMenu(); });


// 把鍵盤代碼轉成好讀的顯示文字（例如 ArrowLeft -> ←、KeyC -> C）
function formatKeyCode(code) {
    const special = {
        ArrowLeft: '←',
        ArrowRight: '→',
        ArrowUp: '↑',
        ArrowDown: '↓',
        Space: 'SPACE',
        ShiftLeft: 'L-SHIFT',
        ShiftRight: 'R-SHIFT'
    };
    if (special[code]) return special[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    return code;
}

// 同步更新 Modal 按鈕與左側 KEYS 提示文字
function updateKeyUI() {
    keyBindBtns.forEach((btn) => {
        const action = btn.dataset.action;
        if (listeningAction === action) {
            btn.textContent = '請按鍵...';
            btn.classList.add('listening');
        } else {
            btn.textContent = formatKeyCode(keyMap[action]);
            btn.classList.remove('listening');
        }
    });

    document.querySelectorAll('.key-hint').forEach((span) => {
        const action = span.dataset.hint;
        span.textContent = formatKeyCode(keyMap[action]);
    });
}

// 綁定 Modal 裡每個按鍵設定按鈕
keyBindBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
        listeningAction = btn.dataset.action;
        updateKeyUI();
        btn.blur();
    });
});

// 恢復預設按鍵
resetKeysBtn.addEventListener('click', () => {
    keyMap = { ...DEFAULT_KEYS };
    listeningAction = null;
    updateKeyUI();
    resetKeysBtn.blur();
});

// 關閉 Modal 時若還在等待按鍵，自動取消
settingsModalElem.addEventListener('hidden.bs.modal', () => {
    listeningAction = null;
    updateKeyUI();
});

// 改寫鍵盤監聽事件（支援自訂按鍵與設定聆聽）
function keydownEvent(e) {
    // 1. 若正在設定新按鍵，直接攔截這次按下的鍵
    if (listeningAction !== null) {
        e.preventDefault();
        if (e.code !== 'Escape') {
            keyMap[listeningAction] = e.code;
        }
        listeningAction = null;
        updateKeyUI();
        return;
    }

    // 2. 還沒點開始或已經結束時，不處理遊戲操作
    if (!isStarted || isGameOver) return;

    // 避免遊戲按鍵觸發網頁捲動
    if (Object.values(keyMap).includes(e.code)) {
        e.preventDefault();
    }

    // 暫停切換
    if (e.code === keyMap.pause && !e.repeat) {
        isPaused = !isPaused;
        draw();
        return;
    }
    if (isPaused) return;

    if (e.code === keyMap.left && !collide(-1, 0)) {
        piece.x--;
    } else if (e.code === keyMap.right && !collide(1, 0)) {
        piece.x++;
    } else if (e.code === keyMap.down && !collide(0, 1)) {
        piece.y++;
    } else if (e.code === keyMap.rotateCW && !e.repeat) {
        rotatePiece(1);
    } else if (e.code === keyMap.rotateCCW && !e.repeat) {
        rotatePiece(-1);
    } else if (e.code === keyMap.hardDrop && !e.repeat) {
        hardDrop();
    } else if (e.code === keyMap.hold && !e.repeat) {
        holdPiece();
    }

    draw();
}

// 網頁載入後先刷新一次按鍵顯示文字
updateKeyUI();