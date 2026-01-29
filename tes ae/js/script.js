class GameEngine {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = this.canvas.width;
        this.height = this.canvas.height;

        // Game State
        this.state = 'IDLE'; // IDLE, BETTING, FLYING, CRASHED
        this.multiplier = 1.00;
        this.crashPoint = 0;
        this.startTime = 0;

        // User State
        this.balance = 1000.00;
        this.currentBet = 0;
        this.autoCashoutVal = 2.00;
        this.autoCashoutEnabled = false;
        this.hasBet = false;
        this.hasCashedOut = false;

        // UI Elements
        this.elBalance = document.getElementById('user-balance');
        this.elMultiplier = document.getElementById('multiplier-display');
        this.elStatus = document.getElementById('status-message');
        this.btnAction = document.getElementById('action-btn');
        this.elActionSub = document.getElementById('action-subtext');

        // Canvas Assets
        this.planeX = 0;
        this.planeY = 0;
        this.stars = [];
        this.generateStars();

        this.initListeners();
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());

        // Start Loop
        this.startBettingPhase();
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    resizeCanvas() {
        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth;
        this.canvas.height = container.clientHeight;
        this.width = this.canvas.width;
        this.height = this.canvas.height;
        this.generateStars();
    }

    generateStars() {
        this.stars = [];
        for (let i = 0; i < 50; i++) {
            this.stars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 2,
                speed: 0.2 + Math.random() * 0.5
            });
        }
    }

    initListeners() {
        // Bet Controls
        document.getElementById('inc-bet').addEventListener('click', () => this.updateBetInput(10));
        document.getElementById('dec-bet').addEventListener('click', () => this.updateBetInput(-10));

        document.querySelectorAll('.quick-bets button').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const val = e.target.dataset.val;
                const input = document.getElementById('bet-amount');
                if (val === 'max') input.value = this.balance.toFixed(2);
                else input.value = val;
            });
        });

        // Auto Cashout
        document.getElementById('auto-cashout-toggle').addEventListener('change', (e) => {
            this.autoCashoutEnabled = e.target.checked;
        });

        document.getElementById('inc-auto').addEventListener('click', () => {
            const input = document.getElementById('auto-cashout');
            input.value = (parseFloat(input.value) + 0.1).toFixed(2);
            this.autoCashoutVal = parseFloat(input.value);
        });
        document.getElementById('dec-auto').addEventListener('click', () => {
            const input = document.getElementById('auto-cashout');
            let val = parseFloat(input.value) - 0.1;
            if (val < 1.01) val = 1.01;
            input.value = val.toFixed(2);
            this.autoCashoutVal = val;
        });

        document.getElementById('auto-cashout').addEventListener('change', (e) => {
            this.autoCashoutVal = parseFloat(e.target.value);
        });

        // Main Action Button
        this.btnAction.addEventListener('click', () => this.handleAction());
    }

    updateBetInput(delta) {
        const input = document.getElementById('bet-amount');
        let val = parseFloat(input.value) + delta;
        if (val < 0) val = 0;
        input.value = val.toFixed(2);
    }

    handleAction() {
        const betInput = parseFloat(document.getElementById('bet-amount').value);

        if (this.state === 'BETTING') {
            if (this.hasBet) {
                // Cancel Bet
                this.hasBet = false;
                this.balance += this.currentBet;
                this.updateUI();
                this.btnAction.textContent = "PLACE BET";
                this.btnAction.classList.remove('bg-danger');
            } else {
                // Place Bet
                if (betInput > this.balance) return alert("Insufficient funds!");
                this.balance -= betInput;
                this.currentBet = betInput;
                this.hasBet = true;
                this.updateUI();
                this.btnAction.textContent = "BET PLACED (CANCEL)";
                this.btnAction.classList.add('bg-danger');
            }
        } else if (this.state === 'FLYING') {
            if (this.hasBet && !this.hasCashedOut) {
                this.cashOut();
            }
        }
    }

    cashOut() {
        this.hasCashedOut = true;
        const winAmount = this.currentBet * this.multiplier;
        this.balance += winAmount;
        this.updateUI();
        this.btnAction.textContent = "CASHED OUT";
        this.btnAction.disabled = true;
        this.btnAction.classList.remove('bg-danger');

        // Add visual effect or log to history
        this.addHistoryLog(this.multiplier.toFixed(2) + "x (Win)");
    }

    startBettingPhase() {
        this.state = 'BETTING';
        this.timeLeft = 5.0;
        this.hasCashedOut = false;

        // Reset UI classes
        this.elMultiplier.classList.remove('crashed');
        this.elStatus.style.display = 'block';
        this.elMultiplier.style.display = 'none';

        // Reset Button if didn't bet
        if (!this.hasBet) {
            this.btnAction.textContent = "PLACE BET";
            this.btnAction.classList.remove('bg-danger');
            this.btnAction.disabled = false;
        } else {
            this.btnAction.textContent = "BET PLACED";
            this.btnAction.classList.add('bg-danger'); // Red for cancel? Or Keep Green? Standard is Red to cancel
            this.btnAction.disabled = false;
        }

        this.lastTime = Date.now();
    }

    startFlyingPhase() {
        this.state = 'FLYING';
        this.startTime = Date.now();
        this.multiplier = 1.00;

        // Determine Crash Point (Simple Weighted Random)
        // 50% chance < 2.0x, 1% chance > 100x
        const r = Math.random();
        if (r < 0.3) this.crashPoint = 1.00 + Math.random() * 0.5; // 30% crash early
        else if (r < 0.6) this.crashPoint = 1.5 + Math.random() * 1.5;
        else if (r < 0.9) this.crashPoint = 3.0 + Math.random() * 5.0;
        else this.crashPoint = 8.0 + Math.random() * 20.0;

        // UI Updates
        this.elStatus.style.display = 'none';
        this.elMultiplier.style.display = 'block';

        if (this.hasBet) {
            this.btnAction.textContent = "CASHOUT";
            this.btnAction.classList.add('bg-danger'); // Use separate class for Cashout color (Gold/Orange usually)
            // Note: In style.css .bg-danger was mapped to Primary (Orange), which is correct for Cashout
            this.btnAction.disabled = false;
        } else {
            this.btnAction.textContent = "WAIT FOR NEXT ROUND";
            this.btnAction.classList.add('bg-waiting');
            this.btnAction.disabled = true;
        }
    }

    crash() {
        this.state = 'CRASHED';
        this.elMultiplier.classList.add('crashed');
        this.elMultiplier.textContent = `CRASHED @ ${this.crashPoint.toFixed(2)}x`;
        this.elStatus.textContent = "CRASHED";
        this.elStatus.style.display = 'block';

        // Reset Button
        this.btnAction.disabled = true;

        // Add to history list (Top Bar)
        const chip = document.createElement('div');
        chip.className = 'history-chip';
        chip.textContent = this.crashPoint.toFixed(2) + 'x';
        chip.style.color = this.crashPoint >= 2.0 ? '#10b981' : '#ef4444';
        document.querySelector('.simulation-history').prepend(chip);
        if (document.querySelector('.simulation-history').children.length > 5) {
            document.querySelector('.simulation-history').lastChild.remove();
        }

        if (this.hasBet) {
            this.hasBet = false; // Reset for next round logic
            // If didn't cash out, money is lost (already deducted)
        }

        setTimeout(() => this.startBettingPhase(), 3000); // 3s post-game
    }

    update(dt) {
        if (this.state === 'BETTING') {
            this.timeLeft -= dt;
            this.elStatus.textContent = `NEXT ROUND IN ${this.timeLeft.toFixed(1)}s`;
            this.elActionSub.textContent = `Starting in ${Math.ceil(this.timeLeft)}s`;

            if (this.timeLeft <= 0) {
                this.startFlyingPhase();
            }
        }
        else if (this.state === 'FLYING') {
            // Exponential Growth
            const elapsed = (Date.now() - this.startTime) / 1000;
            // Formula: M = e^(k * t)
            this.multiplier = Math.pow(Math.E, 0.15 * elapsed);

            // Check Auto Cashout
            if (this.hasBet && !this.hasCashedOut && this.autoCashoutEnabled && this.multiplier >= this.autoCashoutVal) {
                this.cashOut();
            }

            this.elMultiplier.textContent = this.multiplier.toFixed(2) + 'x';
            this.elActionSub.textContent = `Current Win: ${(this.currentBet * this.multiplier).toFixed(2)}`;

            if (this.multiplier >= this.crashPoint) {
                this.crash();
            }
        }
        else if (this.state === 'CRASHED') {
            this.elActionSub.textContent = "Round Over";
        }
    }

    draw() {
        // Clear
        this.ctx.fillStyle = "#1b2744"; // Match CSS radial gradient start approx
        this.ctx.clearRect(0, 0, this.width, this.height);

        // Draw Stars (Parallax)
        this.ctx.fillStyle = "#ffffff";
        this.stars.forEach(star => {
            if (this.state === 'FLYING') star.x -= star.speed * (this.multiplier * 0.5); // Speed up
            if (star.x < 0) star.x = this.width;

            this.ctx.globalAlpha = 0.6;
            this.ctx.beginPath();
            this.ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            this.ctx.fill();
        });
        this.ctx.globalAlpha = 1.0;

        // Draw Grid
        this.drawGrid();

        // Draw Plane & Curve
        if (this.state === 'FLYING' || this.state === 'CRASHED') {
            this.drawCurve();
        }
    }

    drawGrid() {
        this.ctx.strokeStyle = "rgba(255,255,255,0.05)";
        this.ctx.lineWidth = 1;

        // Verticals
        for (let x = 0; x < this.width; x += 50) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.height);
            this.ctx.stroke();
        }

        // Horizontals
        for (let y = 0; y < this.height; y += 50) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.width, y);
            this.ctx.stroke();
        }
    }

    drawCurve() {
        const startX = 50;
        const startY = this.height - 50;

        // Curve Logic
        // As multiplier grows, we move up and right
        // Logarithmic scale for visualisation so it doesn't shoot off screen instantly

        let t = 0;
        if (this.state === 'FLYING') t = (Date.now() - this.startTime) / 5000; // time factor
        else if (this.state === 'CRASHED') t = Math.log(this.crashPoint) / 2; // Approximate freeze

        // Clamp for visual
        if (t > 1) t = 1;

        // Bezier Control Points
        // Easy ease-out
        const cpX = startX + (this.width / 2) * t;
        const cpY = startY;
        const endX = startX + (this.width - 100) * Math.min(t * 1.5, 1);
        const endY = startY - (this.height - 100) * Math.min(t * 1.2, 1);

        this.ctx.strokeStyle = "#f59e0b"; // Primary
        this.ctx.lineWidth = 4;
        this.ctx.lineCap = 'round';
        this.ctx.beginPath();
        this.ctx.moveTo(startX, startY);
        this.ctx.quadraticCurveTo(cpX, cpY, endX, endY);
        this.ctx.stroke();

        // Draw Plane at endX, endY
        this.drawPlane(endX, endY);

        // Fill area under curve
        this.ctx.fillStyle = "rgba(245, 158, 11, 0.1)";
        this.ctx.lineTo(endX, startY);
        this.ctx.lineTo(startX, startY);
        this.ctx.fill();
    }

    drawPlane(x, y) {
        this.ctx.save();
        this.ctx.translate(x, y);

        // Simple Plane Shape
        this.ctx.fillStyle = "#f59e0b";
        // Rotate slightly based on slope?
        this.ctx.rotate(-20 * Math.PI / 180);

        this.ctx.beginPath();
        this.ctx.moveTo(10, 0);
        this.ctx.lineTo(-10, 5);
        this.ctx.lineTo(-10, -5);
        this.ctx.fill();

        // Trail
        if (this.state === 'FLYING') {
            this.ctx.strokeStyle = "rgba(255,255,255,0.5)";
            this.ctx.beginPath();
            this.ctx.moveTo(-10, 0);
            this.ctx.lineTo(-25, 0);
            this.ctx.stroke();
        }

        this.ctx.restore();
    }

    updateUI() {
        this.elBalance.textContent = this.balance.toFixed(2);
    }

    addHistoryLog(msg) {
        // Can add to bets list
        const list = document.getElementById('bets-list');
        const row = document.createElement('div');
        row.className = 'bet-row';
        row.innerHTML = `
            <span class="user">You</span>
            <span class="bet-val">${this.currentBet.toFixed(2)}</span>
            <span class="cashout-val won">${msg}</span>
        `;
        list.prepend(row);
    }

    loop() {
        const now = Date.now();
        const dt = (now - this.lastTime) / 1000;
        this.lastTime = now;

        this.update(dt);
        this.draw();

        requestAnimationFrame(this.loop);
    }
}

// Init
window.onload = () => {
    const game = new GameEngine();
    new MockMultiplayer();
};

class MockMultiplayer {
    constructor() {
        this.usernames = ["CryptoKing", "MoonWalker", "ElonTusk", "DogeCoin", "Satoshi", "WhaleAlert", "DiamondHands", "PaperHands"];
        this.betsList = document.getElementById('bets-list');
        this.totalCount = document.getElementById('total-bets-count');
        this.totalAmount = document.getElementById('total-bets-amount');
        this.chatContainer = document.getElementById('chat-container');

        this.simulateBets();
        this.simulateChat();
    }

    simulateBets() {
        // Initial populate
        for (let i = 0; i < 15; i++) {
            this.addBetRow(this.getRandomUser(), (Math.random() * 100).toFixed(2));
        }

        // Interval add/update
        setInterval(() => {
            const r = Math.random();
            if (r > 0.7) {
                // Add new bet
                this.addBetRow(this.getRandomUser(), (Math.random() * 200 + 10).toFixed(2));
                this.updateTotals();
            }
        }, 2000);
    }

    addBetRow(user, amount) {
        const row = document.createElement('div');
        row.className = 'bet-row';
        row.innerHTML = `
            <span class="user">${user}</span>
            <span class="bet-val">${amount}</span>
            <span class="cashout-val">-</span>
        `;
        this.betsList.prepend(row);
        if (this.betsList.children.length > 20) this.betsList.lastChild.remove();
    }

    updateTotals() {
        let count = parseInt(this.totalCount.textContent) + 1;
        let amount = parseFloat(this.totalAmount.textContent) + (Math.random() * 100);
        this.totalCount.textContent = count;
        this.totalAmount.textContent = amount.toFixed(2);
    }

    simulateChat() {
        setInterval(() => {
            if (Math.random() > 0.8) {
                const msgs = ["To the moon! 🚀", "Rekt", "HODL", "Nice win", "Cashed out at 2x safe", "LFG", "Scam?", "Big crash coming"];
                const user = this.getRandomUser();
                const msg = msgs[Math.floor(Math.random() * msgs.length)];

                const d = document.createElement('div');
                d.className = 'chat-msg';
                d.innerHTML = `<span class="chat-user">${user}:</span><span class="chat-text">${msg}</span>`;
                this.chatContainer.appendChild(d);
                this.chatContainer.scrollTop = this.chatContainer.scrollHeight;
            }
        }, 4000);
    }

    getRandomUser() {
        return this.usernames[Math.floor(Math.random() * this.usernames.length)] + Math.floor(Math.random() * 100);
    }
}
