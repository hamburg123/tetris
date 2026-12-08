// 瀏覽器內建的 Web Audio API 即時合成「方波（square）」與「三角波（triangle）」。
// 純前端合成音效 (使用 web Audio API)
const Sound = (() => {
    let audioCtx = null;
    let isMuted = localStorage.getItem('nes_tetris_muted') === 'true';

    // 瀏覽器規定必須在使用者互動後才能啟動音效引擎
    function getCtx() {
        if (!audioCtx) {
            // window.webkitAudioContext??
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            audioCtx = new AudioContext();
        }
        // audioCtx.state??
        if (audioCtx.state === 'suspended') {
            audioCtx.rename();
        }
        return audioCtx;
    }

    // 播放音效小工具設定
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
            const notes = isPaused ? [659,523] : [523, 659];
            notes.forEach((freq, i) => {
                playTone(freq, 0.07, 'square', 0.07, i*0.06);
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