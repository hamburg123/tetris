// 畫面與模式控制元素
const startScreen = document.getElementById('startScreen');
const gameScreen = document.getElementById('gameScreen');
const classicModeBtn = document.getElementById('classicModeBtn');
const gravityModeBtn = document.getElementById('gravityModeBtn');
const modeLabel = document.getElementById('modeLabel');
const menuBtn = document.getElementById('menuBtn');

// 開始選單的「操作說明與按鍵設定」按鈕
const openSettingsBtn = document.querySelector('[data-bs-target="#settingsModal"]');

// Game Over 遮罩元素
const gameOverOverlay = document.getElementById('gameOverOverlay');
const finalScoreElem = document.getElementById('finalScore');
const overlayRestartBtn = document.getElementById('overlayRestartBtn');
const overlayMenuBtn = document.getElementById('overlayMenuBtn');

// 按鍵設定 Modal 元素
const settingsModalElem = document.getElementById('settingsModal');
const keyBindBtns = document.querySelectorAll('.key-bind-btn');
const resetKeysBtn = document.getElementById('resetKeysBtn');
// 讀取歷史最高分
const bestScoreElem = document.getElementById('bestScore');
// 音效切換按鈕
const sfxBtn = document.getElementById('sfxBtn');

// 遊戲啟動與模式狀態
let isStarted = false;      // 是否已從開機選單進入遊戲
let gameMode = 'classic';   // 'classic' 經典等速 | 'gravity' 自由落體重力

// 自由落體模式物理變數（單位：格、秒）
let rafId = null;           // requestAnimationFrame 編號
let lastFrameTime = 0;      // 上一幀時間戳
let velocity = 1.2;         // 目前下落速度（格/秒）
let dropAccumulator = 0;    // 累計下落距離（滿 1 格就 piece.y++）

// 預設與目前生效的按鍵設定
const DEFAULT_KEYS = {
    left: 'ArrowLeft',
    right: 'ArrowRight',
    down: 'ArrowDown',
    rotateCW: 'ArrowUp',
    rotateCCW: 'KeyZ',
    hardDrop: 'Space',
    hold: 'KeyC',
    pause: 'KeyP'
};

// 改成會讀取存檔的版本
// let keyMap = { ...DEFAULT_KEYS };
let keyMap = loadKeyMap();
let listeningAction = null; // 正在等待重設的動作名稱


// 抓紀錄下一個方塊形狀的畫布與畫筆
const nextCanvas = document.getElementById('next');
const nextCtx = nextCanvas.getContext('2d');
// 暫時存放下一顆即將上場的方塊
let nextPiece = null;

// 抓紀錄暫時存放區的畫布與畫筆
const holdCanvas = document.getElementById('hold');
const holdCtx = holdCanvas.getContext('2d');

// 暫時存放區的方塊物件
let holdIdx = null; // 記住方塊編號(0~6)，一開始暫時存放區是空的

// 控制「暫時存放區」只能按一次，直到下一顆方塊上場才可以再按
let canHold = true; // 每回合只能換一次 (防止狂按 C 無限拖延時間)


// 重新開始按鈕
const restartBtn = document.getElementById('restartBtn');

// 分數紀錄
const scoreElem = document.getElementById('score');
let score = 0;

// 存歷史最高分紀錄
let highScores = loadHighScores();

// 消除行數紀錄
const linesElem = document.getElementById('lines');
let lines = 0; // 累計消了幾行

// 等級紀錄
const levelElem = document.getElementById('level');
let level = 1; // 遊戲等級，會影響方塊下落速度

// 紀錄遊戲是否結束
let isGameOver = false;

//  是否暫停
let isPaused = false;

// 記住計時器編號，升級更換速度時才能停掉舊的計時器
let timerId = null;

// 形狀抽籤袋子
let bag = [];

// 抓畫布與畫筆
const canvas = document.getElementById('tetris');
const ctx = canvas.getContext('2d');

// 設定格子大小: 宣告三個常數
const BLOCK_SIZE = 25;
const COLS = 10;
const ROWS = 20;

// 宣告一個變數存放目前正在掉落的方塊物件
let piece = null;

// 設定 7 種經典方塊形狀，存成矩陣 
// (已補成正方形，方便第 5 步旋轉，例如，T轉之類的。)

const SHAPES = [
    [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I形狀
    [[1, 1], [1, 1]],  // O
    [[0, 1, 0], [1, 1, 1], [0, 0, 0]],  // T
    [[0, 1, 1], [1, 1, 0], [0, 0, 0]],  // S
    [[1, 1, 0], [0, 1, 1], [0, 0, 0]],  // Z
    [[1, 0, 0], [1, 1, 1], [0, 0, 0]],  // J
    [[0, 0, 1], [1, 1, 1], [0, 0, 0]]   // L
];

// 設定一個變數存對應形狀的顏色矩陣
// const COLORS = ['cyan', 'yellow', 'purple', 'green', 'red', 'blue', 'orange'];

// 順序對應：I(青)、O(黃)、T(紫)、S(綠)、Z(紅)、J(藍)、L(橘)
const COLORS = ['#00bcd4', '#e6b800', '#a020f0', '#00c853', '#e52521', '#1e64f0', '#f57c00'];

// 把產生新方塊拆成「抽卡」和「上場交接」兩個部分
// 以前是每次要用才現場抽；有了預覽區後，改成「候
// 選區的人上場，再抽一顆新的去候選區排隊」:

// 改寫原本的createRandomPiece()
// 原因:
// 如果你把方塊轉到一半、掉到半空中才按暫存，
// 之後換回來時應該要回到最上面正中間、恢復原本方向。
// 只要把原本的 createRandomPiece() 拆成兩個超短的小函式，
// 讓每個方塊順便記住自己的編號 idx 就能輕鬆做到:

// 給一個編號 (0~6)，做出一個全新的初始方塊物件，並回傳出去
function createPiece(idx) {
    const shape = SHAPES[idx];
    const color = COLORS[idx];

    return {
        x: Math.floor((COLS - shape[0].length) / 2),
        y: 0,
        shape: shape,
        color: color,
        idx: idx // 記住自己的編號，方便暫存區換回來時復原
    };
}

// 改用(fisher-yates)洗牌法加上 7-bag (七袋制)，從 0~6 的陣列裡隨機抽出一個編號，並回傳出去
// 說明:
// 以前純隨機有可能連續來 4 顆 S 方塊，或是 20 顆都不來長條 I。
// 洗牌法的規則是把 0～6 裝進袋子洗牌，抽光再補一袋，保證每 7 顆內一定會出現 0～6 各一顆，避免連續出現同一種方塊的情況。
// 7-bag (七袋制) 保證了甚麼?
// 1. 絕對不會出現「連三顆一樣」：因為每袋只有 1 顆，跨袋最多就是「上一袋尾巴 ＋ 下一袋開頭」連 2 顆。
// 2. 最長乾旱期不超過 12 顆：就算運氣最差（第 1 袋第 1 顆拿到長條 I，第 2 袋第 7 顆才又拿到 I），中間最多也只會隔 6 + 6 = 12 顆，不會像純隨機那樣幾十顆都等不到長條。
function refillBag() {
    // 先把 0~6 的陣列洗牌
    bag = [0, 1, 2, 3, 4, 5, 6];
    for (let i = bag.length - 1; i > 0; i--) // 從最後一個索引開始往前掃描 
    {
        const j = Math.floor(Math.random() * (i + 1)); // 產生一個 0~i 的隨機整數
        const temp = bag[i]; // 暫存 bag[i] 的值
        bag[i] = bag[j]; // 把 bag[j] 的值放到 bag[i]
        bag[j] = temp; // 把暫存的值放到 bag[j]

        // 交換 bag[i] 與 bag[j] 的位置(ES6 解構賦值寫法)
        // [bag[i], bag[j]] = [bag[j], bag[i]];
    }
}

// 改寫原本的 createRandomPiece()，從洗牌後的 bag 裡抽出一個編號，並回傳出去
function createRandomPiece() {
    // 如果袋子裡已經沒有方塊了，就補滿一袋
    if (bag.length === 0) {
        refillBag();
    }
    // 從袋子裡抽出最後一個編號，並回傳出去
    const idx = bag.pop();
    return createPiece(idx);
}

// 改寫原本的 spawnPiece()
function spawnPiece() {
    // 如果候選區已經有方塊，就讓他上場；剛開局還沒抽過，就先抽一顆
    if (nextPiece !== null) {
        piece = nextPiece;
    }
    // 馬上幫候選區補進下一顆，並畫到右側預覽畫布
    else {
        piece = createRandomPiece();
    }

    // 馬上幫候選區補進下一顆，並畫到「下一個」預覽畫布
    nextPiece = createRandomPiece();
    drawNext();
    resetGravityDrop();

    // // 一出生就撞到頂部，代表到頂端了
    // if (collide(0, 0)) {
    //     isGameOver = true;
    //     draw();
    //     alert('遊戲結束！你的分數是：' + score);
    // }

    // 改用畫面內的遮罩
    if (collide(0, 0)) {
        isGameOver = true;
        stopGameLoop();
        draw();
        finalScoreElem.textContent = score;
        gameOverOverlay.classList.remove('d-none'); // 顯示遊戲結束遮罩
        Sound.gameOver();
    }
}

// 在畫布上畫出下一顆方塊
// 寫法跟主畫布畫 piece 幾乎一模一樣，
// 只是把畫筆換成 nextCtx，座標直接從 (0, 0) 畫起：
function drawNext() {
    // 清空畫布
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);

    // 計算置中偏移量（預覽框寬高各為 4 格）
    const offsetX = (4 - nextPiece.shape[0].length) / 2;
    const offsetY = (4 - nextPiece.shape.length) / 2;

    // 將下一顆要畫的方塊固定在next的畫布上
    for (let r = 0; r < nextPiece.shape.length; r++) // 口訣: c 就是 x ，r 就是 y 
    {
        for (let c = 0; c < nextPiece.shape[r].length; c++) {
            if (nextPiece.shape[r][c] !== 0) // 只要格子不是 0，就畫出方塊
            {
                drawBlock(c + offsetX, r + offsetY, nextPiece.color, nextCtx);
            }
        }
    }
}

// 畫出暫時存放區的方塊
// 寫法與 drawNext() 幾乎一模一樣，只是畫筆換成 holdCtx，座標直接從 (0, 0) 畫起：
function drawHold() {
    // 清空畫布
    holdCtx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);

    // 如果暫時存放區是空的，就不用畫
    if (holdIdx === null) {
        return;
    }

    // 計算置中偏移量（暫存框寬高各為 4 格）
    const offsetX = (4 - SHAPES[holdIdx][0].length) / 2;
    const offsetY = (4 - SHAPES[holdIdx].length) / 2;

    // 將暫時存放區的方塊固定在hold的畫布上
    for (let r = 0; r < SHAPES[holdIdx].length; r++) {
        for (let c = 0; c < SHAPES[holdIdx][r].length; c++) {
            if (SHAPES[holdIdx][r][c] !== 0) {
                drawBlock(c + offsetX, r + offsetY, COLORS[holdIdx], holdCtx);
            }
        }
    }
}

// 執行暫存與交換
function holdPiece() {
    if (!canHold) return; // 這回合已經換過了，擋下來

    if (holdIdx === null) {
        // 情況 1：暫存區是空的 -> 把目前方塊存進去，叫下一顆上場
        holdIdx = piece.idx;
        spawnPiece();
    } else {
        // 情況 2：暫存區有方塊 -> 交換編號，並用舊暫存編號做出一顆全新的方塊上場
        const tempIdx = holdIdx;
        holdIdx = piece.idx;
        piece = createPiece(tempIdx);
        // 交換出新的編號，之後要補上這句，才不會繼承上一顆的高速降落。
        resetGravityDrop();
    }

    canHold = false; // 鎖住暫存權限，等這顆方塊落地後才解鎖
    Sound.hold();
    drawHold();
}

// 開始畫面選單
function startGame(mode) {
    gameMode = mode;
    modeLabel.textContent = mode === 'gravity' ? 'GRAVITY' : 'CLASSIC';
    isStarted = true;

    startScreen.classList.add('d-none'); // 隱藏開機選單
    gameScreen.classList.remove('d-none'); // 顯示遊戲畫面
    restartGame();
    updateBestScore(); // 切換模式時顯示該模式的最高分
}

// 返回選單
function backToMenu() {
    stopGameLoop();
    isStarted = false;
    isPaused = false;
    isGameOver = false;

    gameOverOverlay.classList.add('d-none'); // 隱藏遊戲結束遮罩
    gameScreen.classList.add('d-none'); // 隱藏遊戲畫面
    startScreen.classList.remove('d-none'); // 顯示開機選單
}

// 按鈕事件
classicModeBtn.addEventListener('click', () => { Sound.click(); classicModeBtn.blur(); startGame('classic'); });
gravityModeBtn.addEventListener('click', () => { Sound.click(); gravityModeBtn.blur(); startGame('gravity'); });
menuBtn.addEventListener('click', () => { Sound.click(); menuBtn.blur(); backToMenu(); });
overlayRestartBtn.addEventListener('click', () => { Sound.click(); overlayRestartBtn.blur(); restartGame(); });
overlayMenuBtn.addEventListener('click', () => { Sound.click(); overlayMenuBtn.blur(); backToMenu(); });

// restartBtn.addEventListener('click', restartGame); // 重新開始按鈕事件
if (openSettingsBtn) {openSettingsBtn.addEventListener('click', () => Sound.click());}
restartBtn.addEventListener('click', () => {Sound.click();restartGame();});


// 重新開始按鈕設定
function restartGame() {
    // 清空主畫面的畫布
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(0))
    score = 0;
    level = 1; // 等級歸零
    lines = 0; // 消除行數歸零

    scoreElem.textContent = score; // 分數歸零
    linesElem.textContent = lines; // 更新畫面上的消除行數
    levelElem.textContent = level; // 更新畫面上的等級

    isGameOver = false;
    isPaused = false; // 遊戲恢復

    nextPiece = null; // 清空下一顆方塊

    holdIdx = null; // 清空暫時存放區
    canHold = true; // 重置暫存權限
    bag = []; // 清空抽籤袋子，避免重開後還有舊的方塊順序

    drawHold(); // 清空暫時存放區畫布
    spawnPiece();  // 產生新方塊
    draw();        // 重新繪製整個畫面 
    // startTimer(); // 重新啟動計時器，讓方塊掉落速度變快
    startGameLoop();
    gameOverOverlay.classList.add('d-none');

    // 重要小細節：
    // 讓按鈕失去焦點，避免等一下按空白鍵快速下降時不小心又觸發「重新開始」 
    restartBtn.blur();
    // 補充: 這裡的 blur() 是 HTMLButtonElement 的方法，會讓按鈕失去焦點。
}


// 落地固定
function lockPiece() {
    for (let r = 0; r < piece.shape.length; r++) {
        for (let c = 0; c < piece.shape[r].length; c++) {
            if (piece.shape[r][c] !== 0) {
                board[piece.y + r][piece.x + c] = piece.color;
            }
        }
    }
    // 等整顆方塊 4 格都寫進盤面後，再統一檢查消行
    clearLines(); // 落地消橫列
    canHold = true; // 落地後才可以再按暫存，避免一直交換。
}

// 消行函式 clearLines()
// 從最底下那一列往上檢查，只要發現「整排裡面沒有 0 」
// (!board[r].includes(0))，就代表這列填滿了，執行三個動作:
//  1. 把這滿的一列刪掉
//  2. 在盤面最頂端補回一條全新的空白橫列
//  3. 加分並更新畫面數字
//  4. 細節補充: 上面的排掉下來補位了，讓 r++ 再檢查一次同一列 (避免連續消兩列時漏掉)

// 檢查並消除填滿的橫列
function clearLines() {

    let cleared = 0; // 【修正 1】宣告變數，記錄這回合消了幾行

    // 從最底下的(ROWS - 1) 往上檢查到最上面 (0)
    for (let r = ROWS - 1; r >= 0; r--) {
        // 如果這一列裡面「不包含 0」，代表整列都被方塊填滿了
        if (!board[r].includes(0)) {
            // .splice 新增或刪除索引中的一個元素，這裡是要刪除元素
            // 1. 把這滿的一列刪掉
            board.splice(r, 1)

            // 2. 在盤面最頂端補回一條全新的空白橫列
            let emptyRow = [];
            for (let c = 0; c < COLS; c++) {
                emptyRow.push(0);
            }
            board.unshift(emptyRow);

            // // 補充: Array 例子
            // // 例子 1：建立 5 個 0
            // let nums = Array(5).fill(0);
            // console.log(nums); // [0, 0, 0, 0, 0]

            // // 例子 2：建立 3 個「空位」字串
            // let seats = Array(3).fill('空位');
            // console.log(seats); // ['空位', '空位', '空位']

            // 簡易寫法
            // board.unshift(Array(COLS).fill(0));

            // 3. 加分並更新畫面數字
            // score += 100;
            // 迴圈裡這行已經用不到了，可以刪掉：
            // scoreElem.textContent = score;

            cleared++; // 【修正 2】改成累加消行數，移掉原本的 score += 100
            // 4. 細節補充: 上面的排掉下來補位了，讓 r++ 再檢查一次同一列 (避免連續消兩列時漏掉)
            r++;
        }
    }

    // 如果這回合有消到行，統一結算分數與等級
    if (cleared > 0) {
        // 一次消 1, 2, 3, 4 行，分數分別是 100, 300, 500, 800
        const linePoints = [0, 100, 300, 500, 800];
        score += linePoints[cleared] * level; // 分數乘上等級
        lines += cleared; // 累計消了幾行
        // 每消 10 行就升級
        const newLevel = Math.floor(lines / 10) + 1;
        if (newLevel > level) {
            level = newLevel;
            Sound.levelUp();
            // startTimer(); // 升級後重新啟動計時器，讓方塊掉落速度變快
            startGameLoop(); // 更換主畫面
        } else {
            Sound.clear(cleared);

        }

        // 更新畫面上的分數、消行數與等級
        scoreElem.textContent = score;
        linesElem.textContent = lines;
        levelElem.textContent = level;

        updateBestScore(); // 更新最高分數紀錄
    }
}

// 建立空白盤面
// 目的: 在記憶體裡建立一張空白表格，全部填滿0，當作遊戲的「盤面紀錄本」

// 圖示:
// 遊戲剛開始（全部都是空的）
// [
//   [0, 0, 0], // 第 0 排（最上面）
//   [0, 0, 0], // 第 1 排
//   [0, 0, 0]  // 第 2 排（最下面）
// ]

// // 當一顆紫色方塊掉到最下面中間後，記帳本就改成這樣：
// [
//   [0, 0, 0],
//   [0, 0, 0],
//   [0, 'purple', 0] // 第 2 排、第 1 格變成紫色
// ]

// 一般寫法
// let board = [];

// for(let r = 0; r < ROWS; r++){
//     // 1. 準備一條空的橫列
//     let row = []; 
//     for(let c = 0; c < COLS; c++){
//         // 2. 重複 10 次，把 0 一個一個塞進去
//         row.push(0); 
//     }
//     //  3. 把做好的這條列放進 board
//     board.push(row);
// }

// 簡化寫法
// let board = [];
// for (let r = 0; r < ROWS; r++) {
//     board.push(Array(COLS).fill(0));
//     // // 步驟 1：開一個長度為 10 的空陣列（只有 10 個空位，裡面什麼都沒裝）
//     // let row = Array(COLS);

//     // // 步驟 2：把這 10 個空位全部填進 0 -> 變成 [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
//     // row.fill(0);

//     // // 步驟 3：把這整條裝滿 0 的陣列，塞進 board 裡當成其中一列
//     // board.push(row);
// }

// 最簡化寫法
let board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
//                     ↑ 零件 1          ↑ 零件 2  ↑ 零件 3

// 補充:
// 零件 1 { length: ROWS }：
// 跟 Array.from 說「幫我建立一個長度為 20 的陣列（代表 20 列）」。

// 零件 2 箭頭函式：
// 告訴它「這 20 個位置，每一格都幫我獨立執行一次後面的動作，把結果放進去」。

// 零件 3 Array(COLS).fill(0)：
// 建立一條長度為 10 的新陣列，並用 .fill(0) 把 10 格全部填成 0。


// 單格畫布
// 單格方塊繪製（預設畫在主畫布 ctx，也可以傳入 nextCtx 或 holdCtx 共用樣式）
function drawBlock(x, y, color, targetCtx = ctx) {

    // 計算畫布上的座標 
    const px = x * BLOCK_SIZE;
    const py = y * BLOCK_SIZE;

    // 方塊主色
    targetCtx.fillStyle = color;
    targetCtx.fillRect(px, py, BLOCK_SIZE, BLOCK_SIZE);

    // 畫出半透明的白色邊框，讓方塊看起來有立體感
    targetCtx.fillStyle = 'rgba(255, 255, 255, 0.35)'; // 半透明白色
    // 畫出上邊框和左邊框，寬度各 4px，內縮 2px
    targetCtx.fillRect(px + 2, py + 2, BLOCK_SIZE - 4, 3);
    targetCtx.fillRect(px + 2, py + 2, 3, BLOCK_SIZE - 4);

    // 3. 右下角深色陰影（讓黃色、淺藍色立刻有立體感）
    targetCtx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    targetCtx.fillRect(px + 2, py + BLOCK_SIZE - 5, BLOCK_SIZE - 4, 3);
    targetCtx.fillRect(px + BLOCK_SIZE - 5, py + 2, 3, BLOCK_SIZE - 4);

    // 設定邊框顏色
    targetCtx.strokeStyle = 'black';
    // 設定邊框寬度
    targetCtx.lineWidth = 2;
    // 畫出方塊邊框
    targetCtx.strokeRect(px, py, BLOCK_SIZE, BLOCK_SIZE);
}

// 重新繪製整個畫面
// 小括弧可以不給參數用上面的drawblock
function draw() {
    // 清空畫布
    ctx.clearRect(0, 0, canvas.width, canvas.height);


    // 畫出盤面格線
    ctx.strokeStyle = '#222'; // 格線顏色
    ctx.lineWidth = 1; // 格線寬度

    // 畫出格線
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            ctx.strokeRect(c * BLOCK_SIZE, r * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
        }
    }

    // 畫出盤面
    // 口訣: c 就是 x ，r 就是 y 
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (board[r][c] !== 0) // 只要格子不是 0，就畫出方塊 
            {
                // 注意順序是先 c 再 r
                drawBlock(c, r, board[r][c]); // 盤面上已經固定的方塊
            }

        }
    }

    // 畫出落點影子(遊戲未結束時才畫)
    if (!isGameOver) {
        const GhostOffsetY = getGhostOffsetY();
        // 畫筆透明度調成20% 
        ctx.globalAlpha = 0.2;
        // 畫出目前方塊
        for (let r = 0; r < piece.shape.length; r++) {
            for (let c = 0; c < piece.shape[r].length; c++) {
                if (piece.shape[r][c] !== 0) {
                    drawBlock(piece.x + c, piece.y + GhostOffsetY + r, piece.color)
                }
            }
        }
        // 畫完立刻調回 100% 不透明，不然真實方塊也會變透明！
        ctx.globalAlpha = 1;
    }

    // 目前正在掉落的方塊
    for (let r = 0; r < piece.shape.length; r++) {
        for (let c = 0; c < piece.shape[r].length; c++) {
            if (piece.shape[r][c] !== 0) {
                drawBlock(piece.x + c, piece.y + r, piece.color);
            }
        }
    }

    // 如果正在暫停，蓋上一層半透明黑色遮罩，並顯示「暫停中」文字
    if (isPaused) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'white';
        ctx.font = '18px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);
    }

}
// 要在draw()第一次呼叫之前先呼叫，不然畫面不會有形狀。
// 一定要在draw();的正上方讓 board 先建立好再產生第一顆方塊，第 6 步做「遊戲結束判定」時才不會找不到 board

// 第12步有主畫面先別啟動
// spawnPiece();
// draw();

// 碰撞偵測
function collide(offsetX, offsetY, testShape = piece.shape) {
    // 1. 用雙重 for 迴圈掃描 testShape (寫法跟 draw 裡畫面目前方塊一模一樣)
    //    要注意: 少加了 .length。數字沒辦法直接跟陣列比大小
    // 2. 如果 testShape[r][c] !== 0，算出「試著移動後」的座標:
    // const nextX = piece.x + c + offsetX;
    // const nextY = piece.y + r + offsetY;
    // 3. 檢查下面 4 個條件，只要達到其中一個條件就立刻 return true (代表撞到了):
    // - nextX 小於 0 (撞到左牆)
    // - nextX 大於等於 COLS (撞到右牆)
    // - nextY 大於等於 ROWS (撞到地板)
    // - nextX 大於等於 0 且 board[nextY][nextX] 不等於 0 (撞到已經固定的方塊)
    // 4. 兩層迴圈都跑完沒撞到，最後 return false;
    for (let r = 0; r < testShape.length; r++) {
        for (let c = 0; c < testShape[r].length; c++) {
            if (testShape[r][c] !== 0) {
                const nextX = piece.x + c + offsetX;
                const nextY = piece.y + r + offsetY;
                // 只要有「任何一格」撞到，就立刻回傳 true 
                // board[nextY][nextX] !== 0 嚴格執行不等於，比較不會被自動轉型坑到。 
                if (nextX < 0 || nextX >= COLS || nextY >= ROWS || (nextY >= 0 && board[nextY][nextX] !== 0)) {
                    return true;
                }
            }
        }
    }
    // 全部格子都檢查完沒撞到，才回傳 false
    return false;
};

// 半透明「落點影子（Ghost Piece）」
// 計算落點影子距離目前方塊還要往下幾格。
function getGhostOffsetY() {
    // 宣告一個暫時變數OffsetY
    // 使用 While 去偵測y軸，如果還有空間，就會一直回傳 y 的落點影子。
    let offsetY = 0;
    while (!collide(0, offsetY + 1)) {
        offsetY++;
    }
    return offsetY;
}

// 空白鍵快速下降 (直接掉到最底並固定)
// 想法很直白：
// 用 while 迴圈一直測試「能不能再往下掉 1 格」，可以就 piece.y++，一撞底就跳出迴圈，馬上鎖定並生出下一顆
function hardDrop() {
    while (!collide(0, 1)) {
        piece.y++;
    }
    Sound.drop();
    lockPiece();
    spawnPiece();
}

// 順逆時針旋轉
// dir = 1 順時針 dir = -1 逆時針

// matrix.map(row => row[c])（抓直行）：從每一橫排拿出第 c 格。
// _：佔位符號，意思是「裡面的數字是什麼我不在乎，我只要後面的編號 c」。
// c：目前正在處理第幾「直行」（0、1、2）。
// 原本的樣子
// [
//   [1, 2, 3], // r = 0
//   [4, 5, 6], // r = 1
//   [7, 8, 9]  // r = 2
// ]
// 順轉:
// c = 0 → 抓出最左邊那一直行 [1, 4, 7]
// c = 1 → 抓出中間那一直行   [2, 5, 8]
// c = 2 → 抓出最右邊那一直行 [3, 6, 9]
// .reverse() (整個倒過來):
// [1, 4, 7] → 變成 [7, 4, 1]
// [2, 5, 8] → 變成 [8, 5, 2]
// [3, 6, 9] → 變成 [9, 6, 3]

// 一般寫法
function rotateMatrix(matrix, dir) {
    // 先宣告空陣列裝要旋轉的矩陣
    const size = matrix.length;
    const newMatrix = [];

    // 如果 dir = 1(順轉)，否則反轉
    if (dir === 1) {
        // 順時針
        // 1. 外層 c 從左往右抓直行(0,1,2)
        for (let c = 0; c < size; c++) {
            // 準備一條新的橫列
            const newRow = [];

            // 2. 內層 r 從下往上讀格子(2,1,0)，塞進新橫排
            for (let r = size - 1; r >= 0; r--) {
                newRow.push(matrix[r][c]);
            }

            // 3. 把做好的這條新橫列，放進newMatrix
            newMatrix.push(newRow)
        }

    } else {
        // 逆時針
        // 1. 外層 c 從右往左抓直行(2,1,0)
        for (let c = size - 1; c >= 0; c--) {
            // 準備一條新的橫列
            const newRow = [];

            // 2. 內層 r 從上往下讀格子(0,1,2)，塞進新橫列
            for (let r = 0; r < size; r++) {
                newRow.push(matrix[r][c]);
            }
            // 3. 把做好的這條新橫列，放進newMatrix
            newMatrix.push(newRow);
        }
    }

    // 4. 最後把轉好的新矩陣回傳出去
    return newMatrix;
}

// 簡化寫法
// function rotateMatrix(matrix, dir) {
//     const size = matrix.length;
//     if (dir === 1) {
//         return matrix[0].map((_, c) => matrix.map(row => row[c]).reverse());
//     } else {
//         return matrix[0].map((_, c) => matrix.map(row => row[size - 1 - c]));
//     }
// }

// 測試能不能轉（踢牆)
// 核心邏輯:
// 原地轉會撞牆時，先別放棄，
// 照著備案清單把方塊往旁邊或下面挪 1～2 格，
// 只要挪完放得下，就順勢把它『踢』進那個位置。
function rotatePiece(dir) {
    // 預演選轉:
    // 先把轉完的樣子存進暫時變數 newShape，還不要直接改掉
    // piece.shape (免得等一下全都撞牆還要復原)。
    const newShape = rotateMatrix(piece.shape, dir);

    // 踢牆測試清單：[左右位移, 上下位移]（正數代表往下踢）
    // 說明:
    // 照順序測試10個備案位置:
    // kicks裡面每一組[dx, dy]代表[水平偏移量、垂直偏移量]。
    // 第一個永遠是[0, 0](代表原地不動)，原地能轉就優先原地轉。
    const kicks = [
        [0, 0],            // 原地
        [-1, 0], [1, 0],   // 左右推 1 格（一般貼牆）
        [-2, 0], [2, 0],   // 左右推 2 格（長條 I 貼牆）
        [0, 1],            // 往下踢 1 格
        [-1, 1], [1, 1],   // 斜下踢（基本 T 轉）
        [-1, 2], [1, 2]    // 往下踢 2 格（進階 T 轉）
    ];

    // for (const [dx, dy] of kicks) 是下面迴圈的簡寫版本
    // 依序嘗試每個踢牆位移，找到能放的位置就立刻結束
    for (let i = 0; i < kicks.length; i++) {
        const dx = kicks[i][0]; //拿出這一組的第 0 個數字 (左右位移)
        const dy = kicks[i][1]; //拿出這一組的第 1 個數字 (上下位移)

        // 試到第一個沒撞到的，立刻成交並收工:
        // !collide(dx, dy, newShape)成立(沒撞到) → 正式換上新形狀，
        // 同時把 piece.x 跟 piece.y 加上位移，最後用 return; 
        // 直接結束函式(後面的備案就不用再試了)。  
        if (!collide(dx, dy, newShape)) {
            piece.shape = newShape;
            piece.x += dx;
            piece.y += dy;
            Sound.rotate();
            return;
        }
    }
    // 那 T 轉（T-Spin）是怎麼觸發的？
    // 當 T 方塊卡在洞口、頭頂被屋簷擋住時，
    // 前面左右推的備案全部會撞到；
    // 迴圈繼續往下跑到 [-1, 1]、[1, 1]
    //（斜下踢 1 格）或 [-1, 2]、[1, 2]（斜下踢 2 格）時，
    // 剛好能把 T 方塊塞進下方的凹槽裡，T 轉就成立了。

}

// 讀取 localStorage 裡面「各模式獨立」的歷史最高分
function loadHighScores() {
    try {
        const saved = JSON.parse(localStorage.getItem('nes_tetris_highscores'));
        return saved ? { classic: saved.classic || 0, gravity: saved.gravity || 0 } : { classic: 0, gravity: 0 };
    } catch {
        return { classic: 0, gravity: 0 };
    }
}

// 最高分數更新
function updateBestScore() {
    if (score > highScores[gameMode]) {
        highScores[gameMode] = score;
        localStorage.setItem('nes_tetris_highscores', JSON.stringify(highScores));
    }
    bestScoreElem.textContent = highScores[gameMode];
}

// 讀取 localStorage 裡面的自訂按鍵 (沒存過就套用預設)
function loadKeyMap() {
    try {
        const saved = JSON.parse(localStorage.getItem('nes_tetris_keys'));
        return saved ? { ...DEFAULT_KEYS, ...saved } : { ...DEFAULT_KEYS };
    } catch {
        return { ...DEFAULT_KEYS };
    }
}

// 更新音效按鈕文字並綁定點擊事件
function updateSfxBtn() {
    sfxBtn.textContent = Sound.isMuted() ? 'SFX: OFF' : 'SFX: ON';
}

// 按鈕事件
sfxBtn.addEventListener('click', () => {
    Sound.toggleMute();
    updateSfxBtn();
    sfxBtn.blur(); // 避免之後按下空白鍵不小心切換到靜音
});

updateSfxBtn();

// 把鍵盤代碼轉成好讀的顯示文字 (例如 ArrowLeft(←)、KeyC(C))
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
    if (special[code]) return special[code]; // 如果是特殊按鍵，直接回傳對應的顯示文字
    if (code.startsWith('Key')) return code.slice(3); // 如果是英文字母，去掉前面的 Key
    if (code.startsWith('Digit')) return code.slice(5); // 如果是數字鍵，去掉前面的 Digit
    return code;   // 其他按鍵就直接回傳原本的代碼
}

// 同步更新 Modal 按鈕與左側 KEYS 提示文字
function updateKeyUI() {
    keyBindBtns.forEach((btn) => // 迴圈裡每個按鈕都要更新 
    {
        const action = btn.dataset.action; // 取得這個按鈕綁定的動作名稱
        if (listeningAction === action)  // 如果這個按鈕正在等待按鍵輸入
        {
            btn.textContent = '請按鍵...'; // 顯示提示文字
            btn.classList.add('listening'); // 加上 CSS 樣式，讓按鈕閃爍
        }
        else {
            btn.textContent = formatKeyCode(keyMap[action]); // 顯示目前綁定的按鍵
            btn.classList.remove('listening'); // 移除閃爍樣式
        }
    });

    document.querySelectorAll('.key-hint').forEach((span) => // 迴圈裡每個提示文字都要更新
    {
        const action = span.dataset.hint; // 取得這個提示文字綁定的動作名稱
        span.textContent = formatKeyCode(keyMap[action]); // 顯示目前綁定的按鍵
    });
}

// 綁定 Modal 裡面每個按鍵設定按鈕
keyBindBtns.forEach((btn) => // 迴圈裡每個按鈕都要綁定事件
{
    btn.addEventListener('click', () => // 點擊按鈕後，開始等待按鍵輸入
    {
        listeningAction = btn.dataset.action; // 取得這個按鈕綁定的動作名稱
        updateKeyUI(); // 更新按鈕文字與樣式，顯示「請按鍵...」
        btn.blur(); // 讓按鈕失去焦點，避免按鍵時又觸發點擊事件
    });
});

// 恢復預設按鍵
resetKeysBtn.addEventListener('click', () => {
    keyMap = { ...DEFAULT_KEYS };
    localStorage.setItem('nes_tetris_keys', JSON.stringify(keyMap));
    listeningAction = null;
    updateKeyUI();
    resetKeysBtn.blur();
});

// 關閉 Modal 時若還在等待按鍵，自動取消
settingsModalElem.addEventListener('hidden.bs.modal', () => {
    listeningAction = null;
    updateKeyUI();
});

// 改寫鍵盤監聽事件 (支援自訂按鍵與設定聆聽)
function keydownEvent(e) {
    // 1. 若正在設定新按鍵，直接攔截這次按下的鍵
    if (listeningAction !== null) {
        e.preventDefault();
        if (e.code !== 'Escape') {
            keyMap[listeningAction] = e.code;
            localStorage.setItem('nes_tetris_keys', JSON.stringify(keyMap));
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
        Sound.pause(isPaused); // 暫停播高→低、繼續播低→高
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
    } 
    // else if (e.code === keyMap.rotateCW || e.code === 'KeyX' && !e.repeat) {
    //     rotatePiece(1);
    // }
    // 防呆版按鍵:「只有當 X 沒被設定去其他動作時，才當作順轉備用鍵」 
    else if ((e.code === keyMap.rotateCW || (e.code === 'KeyX' && !Object.values(keyMap).includes('KeyX'))) && !e.repeat) {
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

// 鍵盤偵測
document.addEventListener('keydown', keydownEvent);

// 網頁載入後先刷新一次按鍵顯示文字
updateKeyUI();

// // 鍵盤監聽事件
// function keydownEvent(e) {
//     if (isGameOver) return;

//     // 按 P 鍵暫停遊戲
//     if (e.code === 'KeyP' && !e.repeat) {
//         isPaused = !isPaused; // 切換暫停狀態
//         draw(); // 重新繪製畫面，顯示暫停訊息或恢復遊戲
//         return; // 不要再往下執行，避免按 P 鍵時還會移動方塊
//     }

//     if (isPaused) return; // 遊戲暫停時不處理其他按鍵

//     if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) {
//         e.preventDefault();
//     }

//     if (e.code === 'ArrowLeft' && !collide(-1, 0)) {
//         piece.x--;
//     } else if (e.code === 'ArrowRight' && !collide(1, 0)) {
//         piece.x++;
//     } else if (e.code === 'ArrowDown' && !collide(0, 1)) {
//         piece.y++;
//     }
//     // 測試用
//     else if ((e.code === 'ArrowUp' || e.code === 'KeyX') && !e.repeat) {
//         rotatePiece(1); // 順轉
//     } else if (e.code === 'KeyZ' && !e.repeat) {
//         rotatePiece(-1); // 逆轉
//     } else if (e.code === 'Space' && !e.repeat) {
//         hardDrop(); // 按空白鍵快速下降
//     } else if (e.code === 'KeyC' && !e.repeat) {
//         holdPiece(); // 按 C 鍵暫存方塊
//     }
//     draw();
// };
// document.addEventListener('keydown', keydownEvent);

// // 計時器
// // 啟動(或重新設定)下落計時器
// function startTimer() {
//     // 如果已經有舊計時器再跑，就先清掉舊的，避免重複疊加
//     if (timerId !== null) {
//         clearInterval(timerId);
//     }

//     // 等級越高，間隔時間越短，方塊掉落速度越快
//     const speed = Math.max(100, 500 - (level - 1) * 50); // 最快 100 毫秒掉一格
//     timerId = setInterval(() => // 每隔一段時間就要跑一次的程式碼
//     {
//         if (isGameOver || isPaused) return;
//         if (!collide(0, 1)) {
//             piece.y++;
//         } else {
//             lockPiece();
//             spawnPiece();
//         }
//         draw();
//     }, speed);
// }

// // 網頁載入完成後，啟動下落計時器
// startTimer();

// 改寫計時器

// 停止所有正在跑的計時器與動畫迴圈
function stopGameLoop() {
    if (timerId !== null) // 如果計時器非空就替換一個空的
    {
        clearInterval(timerId);  // 清除計時器
        timerId = null;
    }
    if (rafId !== null) // 進階模式參數同上。
    {
        cancelAnimationFrame(rafId); // 取消動畫迴圈
        rafId = null;
    }
}

// 每顆新方塊出場時重設自由落體初始速度 (高空慢、越掉越快)
function resetGravityDrop() {
    velocity = 1.2 + (level - 1) * 0.4; //自由落體公式
    dropAccumulator = 0;    //初始速度為 0
}

// 啟動遊戲主迴圈 (依照模式切換等速或重力加速模式)
function startGameLoop() {
    stopGameLoop(); // 主畫面(選單模式)

    if (gameMode === 'classic') // 經典模式 : 等速下降
    {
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
        // 進階模式
        lastFrameTime = 0; // 初始化上一幀時間

        function gravityLoop(timestamp) {
            if (!isStarted || isGameOver) return;

            if (isPaused) {
                lastFrameTime = 0;
                rafId = requestAnimationFrame(gravityLoop); // 暫停時不更新畫面，但還是要繼續呼叫下一幀
                return;
            }

            if (lastFrameTime === 0) lastFrameTime = timestamp; // 第一次呼叫時初始化 lastFrameTime
            // 算出兩幀間隔秒數（上限 0.1 秒，避免切分頁回來瞬間暴衝）
            const dt = Math.min((timestamp - lastFrameTime) / 1000, 0.1); // 單位秒
            lastFrameTime = timestamp; // 更新上一幀時間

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
                    break; // 這裡要 break，避免在同一幀裡連續掉落多格
                }
            }
            draw();
            rafId = requestAnimationFrame(gravityLoop); // 下一幀動畫
        }

        rafId = requestAnimationFrame(gravityLoop); // 啟動動畫迴圈
    }
}