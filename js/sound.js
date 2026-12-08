// 寫法
// const Sound = (() => { ... })();（立即執行函式 IIFE ＋ 封裝）
// 把函式用小括號包起來，尾巴再加一對 ()，意思是「這段函式寫完馬上自己執行一次」，最後把 return { ... } 裡面的物件交給 Sound。

// 這樣寫的好處是建立私有空間（閉包）：
    // audioCtx、isMuted、playTone() 都關在裡面，外面的 game.js 碰不到、改不壞。
    // game.js 只能呼叫 return 露出來的公開遙控器按鈕（如 Sound.move()、Sound.clear(4)），模組邊界很乾淨。

// 瀏覽器內建的 Web Audio API 即時合成「方波（square）」與「三角波（triangle）」。
// 純前端合成音效 (使用 web Audio API)
const Sound = (() => {
    let audioCtx = null;
    let isMuted = localStorage.getItem('nes_tetris_muted') === 'true';
    // localStorage.getItem('nes_tetris_muted') === 'true'
        // localStorage 裡所有資料都只能存成字串。
        // 就算你執行 localStorage.setItem(..., true)，下次讀出來拿到的其實是字串 'true'（而不是
        // 布林值 true），所以要補上 === 'true' 轉回真正的布林值，才不會在後續 if (isMuted) 判斷
        // 時出錯（因為非空字串 'false' 在 JS 裡也會被當成真值）。

    // 瀏覽器規定必須在使用者互動後才能啟動音效引擎
    function getCtx() {
        if (!audioCtx) {
            // 跨網頁相容
            // window.webkitAudioContext 是 Safari 舊版的寫法，現行瀏覽器都支援 window.AudioContext
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            audioCtx = new AudioContext();
        }
        // audioCtx.state ??
        // state (狀態):
        // 1. 'suspended'：休眠中（還沒解鎖，播不出聲音）。
        // 2. 'running'：運作中（正常出聲）。
        // 3. 'closed'：已關閉釋放資源。
        if (audioCtx.state === 'suspended') {
            // resume()（恢復／喚醒的意思）
            audioCtx.resume();
        }
        return audioCtx;
    }

    // 播放音效小工具設定
    // playTone 的聲音接線流程
    // Web Audio API 的設計概念跟真實世界的電吉他／合成器接線完全一樣：
    // [osc 振盪器]  ─── connect ───►  [gain 音量控制]  ─── connect ───►  [ctx.destination 電腦喇叭]
    // (決定音高與波形)                 (決定大小聲與淡出)                    (最終聲音輸出)
    // osc.type（波形決定音色）： 
    // 紅白機沒有錄好的 MP3，而是靠晶片產生幾何波形——square（方波）聽起來清脆帶電子感（常用於主旋律、按鈕、消行）；
    // triangle（三角波）比較低沉圓潤（適合做方塊砸地的 drop()）； sawtooth（鋸齒波）較刺耳粗糙（適合做 gameOver() 的低落警訊）。
    // delay 與音高陣列（例如 [523, 659, 784, 1046]）： 
    // 陣列裡的數字是聲波頻率（赫茲 Hz），這四個數字剛好對應鋼琴的 Do、Mi、So、高音 Do。
    // 透過 forEach((freq, i) => ...) 把第 i 顆音符的延遲設成 i * 0.06（0 秒、0.06 秒、0.12 秒、0.18 秒），就能依序排出一串連續的 8-bit 琶音。
    
    function playTone(freq, duration, type = 'square', volume = 0.08, delay = 0) {
        if (isMuted) return;
        const ctx = getCtx();
        const startTime = ctx.currentTime + delay;

        const osc = ctx.createOscillator(); //振盪器
        const gain = ctx.createGain(); // 增益(效果放大器)

        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);

        // 音量快速淡出，避免音符結束時產生音爆 (Pop 音效(雜音))
        // gain.gain ??
        // 第一個 gain（變數名稱）： 
        // 是 ctx.createGain() 建立出來的「音量控制節點（GainNode）」，你可以把它想像成實體音響上的音量調整器盒子。
        // 如果把變數改名叫 volumeNode，後面就會寫成 volumeNode.gain.setValueAtTime(...)，就不會眼花了。
        // 第二個 .gain（節點內的屬性）： 
        // 指的是這個調整器裡面的音量倍率旋鈕（AudioParam），數值 1 是原音量，0.08 就是 8% 音量。
        gain.gain.setValueAtTime(volume, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

        // 連接
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + duration);
    }

    function playClick() {
        playTone(523, 0.06, 'square', 0.06);
    }
    return {
        isMuted: () => isMuted,

        toggleMute() //切換靜音
        {
            isMuted = !isMuted;
            localStorage.setItem('nes_tetris_muted', isMuted);
            if (!isMuted) playClick(); // 開啟時嗶一聲回饋 (個人喜好)
            return isMuted;
        },

        // 選單、Restart、Menu 按鈕共用音效
        click() {
            playClick();
        },

        // 暫停 (高 => 低) 與繼續 (低 => 高) 的提示音
        pause(isPaused) {
            const notes = isPaused ? [659, 523] : [523, 659];
            notes.forEach((freq, i) => {
                playTone(freq, 0.07, 'square', 0.07, i * 0.06);
            });
        },

        move() {
            playTone(220, 0.03, 'square', 0.04);
        },

        rotate() {
            playTone(350, 0.04, 'square', 0.06);
            playTone(520, 0.05, 'square', 0.06, 0.03);
        },

        drop() {
            playTone(130, 0.07, 'triangle', 0.14);
            playTone(75, 0.08, 'triangle', 0.12, 0.03);
        },

        hold() {
            playTone(440, 0.04, 'triangle', 0.08);
            playTone(330, 0.05, 'triangle', 0.08, 0.04);
        },

        clear(linesCount) {
            // 消除 4 行方塊，播放愛雨(x)
            const notes = linesCount === 4
                ? [523, 659, 784, 1046]
                : [523, 659, 784];
            notes.forEach((freq, i) => {
                playTone(freq, 0.09, 'square', 0.08, i * 0.06);
            });
        },

        levelUp() {
            const notes = [440, 554, 659, 880];
            notes.forEach((freq, i) => {
                playTone(freq, 0.1, 'square', 0.08, i * 0.08);
            });
        },

        gameOver() {
            const notes = [392, 349, 311, 261];
            notes.forEach((freq, i) => {
                playTone(freq, 0.18, 'sawtooth', 0.08, i * 0.16);
            });
        }
    };
})();