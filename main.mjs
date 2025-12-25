var currentScore = 0;
var highRecord = 0;
var isGameOver = false;
var grid = [];
var historyStack = [];
var gameStartTime = new Date();
var currentTheme = "dark";

var audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'clock') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.01, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.05);
    } else if (type === 'touch') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
    }
}

function setupGame() {
    for (var r = 0; r < 4; r++) {
        grid[r] = [];
        for (var c = 0; c < 4; c++) {
            grid[r][c] = 0;
        }
    }
    currentScore = 0;
    isGameOver = false;
    historyStack = [];
    spawnTile();
    spawnTile();
    updateUI();
    startTimer();
}

function spawnTile() {
    var emptyCells = [];
    for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 4; c++) {
            if (grid[r][c] === 0) emptyCells.push({ r: r, c: c });
        }
    }
    if (emptyCells.length > 0) {
        var choice = emptyCells[Math.floor(Math.random() * emptyCells.length)];
        grid[choice.r][choice.c] = Math.random() < 0.9 ? 2 : 4;
    }
}

function saveState() {
    var snapshot = [];
    for (var r = 0; r < 4; r++) {
        snapshot[r] = [];
        for (var c = 0; c < 4; c++) {
            snapshot[r][c] = grid[r][c];
        }
    }
    historyStack.push({ grid: snapshot, score: currentScore });
    if (historyStack.length > 50) historyStack.shift();
}

function triggerUndo() {
    playSound('touch');
    if (historyStack.length > 0) {
        var last = historyStack.pop();
        grid = last.grid;
        currentScore = last.score;
        isGameOver = false;
        updateUI();
    } else {
        alert("No memory to recall.");
    }
}

function undoAll() {
    playSound('touch');

    // This function now "deletes and restarts" the game completely

    setupGame();
    document.getElementById("move-dir").innerHTML = "RESTARTED";
}

function refreshSystem() {
    playSound('touch');
    isGameOver = false;
    updateUI();
    checkGameOver(true);
    document.getElementById("move-dir").innerHTML = "RE-SYNCED";
}

function setTheme(mode) {
    playSound('touch');
    currentTheme = mode;
    document.body.className = "theme-" + mode;
    updateUI();
}

function move(dir) {
    if (isGameOver) return;
    saveState();
    var moved = false;

    if (dir === "LEFT") moved = processMove("L");
    else if (dir === "RIGHT") moved = processMove("R");
    else if (dir === "UP") moved = processMove("U");
    else if (dir === "DOWN") moved = processMove("D");

    if (moved) {
        playSound('touch');
        spawnTile();
        updateUI();
        checkGameOver(false);
        document.getElementById("move-dir").innerHTML = dir;
    } else {
        historyStack.pop();
    }
}

function processMove(key) {
    var changed = false;
    for (var i = 0; i < 4; i++) {
        var line = [];
        if (key === "L") { for (var j = 0; j < 4; j++) line.push(grid[i][j]); }
        else if (key === "R") { for (var j = 3; j >= 0; j--) line.push(grid[i][j]); }
        else if (key === "U") { for (var j = 0; j < 4; j++) line.push(grid[j][i]); }
        else if (key === "D") { for (var j = 3; j >= 0; j--) line.push(grid[j][i]); }

        var res = slide(line);
        if (res.changed) changed = true;

        if (key === "L") { for (var j = 0; j < 4; j++) grid[i][j] = res.data[j]; }
        else if (key === "R") { for (var j = 0; j < 4; j++) grid[i][3 - j] = res.data[j]; }
        else if (key === "U") { for (var j = 0; j < 4; j++) grid[j][i] = res.data[j]; }
        else if (key === "D") { for (var j = 0; j < 4; j++) grid[3 - j][i] = res.data[j]; }
    }
    return changed;
}

function slide(row) {
    var changed = false;
    var filtered = [];
    for (var i = 0; i < 4; i++) if (row[i] !== 0) filtered.push(row[i]);

    for (var i = 0; i < filtered.length - 1; i++) {
        if (filtered[i] === filtered[i + 1]) {
            filtered[i] *= 2;
            currentScore += filtered[i];
            filtered.splice(i + 1, 1);
            changed = true;
        }
    }
    while (filtered.length < 4) filtered.push(0);
    for (var i = 0; i < 4; i++) if (row[i] !== filtered[i]) changed = true;
    return { data: filtered, changed: changed };
}

function updateUI() {
    var arena = document.getElementById("arena");
    var tiles = arena.getElementsByClassName("tile");
    while (tiles.length > 0) tiles[0].remove();

    for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 4; c++) {
            if (grid[r][c] !== 0) {
                var t = document.createElement("div");
                t.className = "tile";
                t.innerHTML = grid[r][c];
                t.style.top = (10 + (r * 87.5)) + "px";
                t.style.left = (10 + (c * 87.5)) + "px";

                var val = grid[r][c];
                var power = Math.log2(val);

                if (currentTheme !== "rainbow") {
                    t.style.background = "var(--accent)";
                    t.style.filter = "brightness(" + (0.5 + power * 0.1) + ")";
                }
                arena.appendChild(t);
            }
        }
    }

    document.getElementById("score").innerHTML = currentScore;
    if (currentScore > highRecord) {
        highRecord = currentScore;
        document.getElementById("best").innerHTML = highRecord;
    }

    var progress = (currentScore % 2000) / 20;
    document.getElementById("level-line").style.width = progress + "%";
    var lv = Math.floor(currentScore / 2000) + 1;
    document.getElementById("status-tag").innerHTML = "LEVEL " + lv + ": OVERDRIVE";
}

function checkGameOver(silent) {
    var canMove = false;
    for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 4; c++) {
            if (grid[r][c] === 0) canMove = true;
            if (c < 3 && grid[r][c] === grid[r][c + 1]) canMove = true;
            if (r < 3 && grid[r][c] === grid[r + 1][c]) canMove = true;
        }
    }
    if (!canMove) {
        isGameOver = true;
        if (!silent) alert("Matrix Full! Use Undo All to restart.");
    } else {
        isGameOver = false;
    }
}

var timerInterval;
function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    gameStartTime = new Date();
    timerInterval = setInterval(function () {
        if (!isGameOver) {
            var d = Math.floor((new Date() - gameStartTime) / 1000);
            var h = Math.floor(d / 3600), m = Math.floor((d % 3600) / 60), s = d % 60;
            document.getElementById("timestamp").innerHTML =
                (h < 10 ? "0" + h : h) + ":" + (m < 10 ? "0" + m : m) + ":" + (s < 10 ? "0" + s : s);
            playSound('clock');
        }
    }, 1000);
}

window.onkeydown = function (e) {
    if (e.key.indexOf("Arrow") !== -1) {
        move(e.key.replace("Arrow", "").toUpperCase());
    }
};

setupGame();