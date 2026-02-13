<<<<<<< HEAD
document.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("gameCanvas");
    const ctx = canvas.getContext("2d");
    const loadingOverlay = document.getElementById("loading-overlay");
    const loadingStatus = document.getElementById("loading-status");
    const startScreen = document.getElementById("start-screen");
    const gameOverScreen = document.getElementById("game-over-screen");
    const gameInfo = document.getElementById("game-info");
    const scoreElement = document.getElementById("score");
    const fpsElement = document.getElementById("fps-display");
    const finalScoreElement = document.getElementById("final-score");
    const startBtn = document.getElementById("start-btn");
    const restartBtn = document.getElementById("restart-btn");
    const submitBtn = document.getElementById("submit-btn");
    const playerNameInput = document.getElementById("player-name");
    const leaderboardBody = document.getElementById("leaderboard-body");
    const userNavbar = document.getElementById("user-navbar");
    const navPlayerName = document.getElementById("nav-player-name");
    const navPlayerScore = document.getElementById("nav-player-score");
    const logoutBtn = document.getElementById("logout-btn");

    const supabaseUrl = "https://jvjxnqdkvozdtohoflnf.supabase.co";
    const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp2anhucWRrdm96ZHRvaG9mbG5mIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgyMzczMjAsImV4cCI6MjA4MzgxMzMyMH0.OQliMlkxAiceAZ4eLniRQNmoxEcRLPdQXZioyqfa6iQ";
    const supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);

    canvas.width = 800;
    canvas.height = 600;

    const colors = {
        primary: "#6366f1",
        primaryLight: "#818cf8",
        secondary: "#10b981",
        white: "#ffffff"
    };

    let gameState = {
        isRunning: false,
        score: 0,
        balls: [],
        hands: [],
        targetHands: [],
        handRadius: 70,
        particles: [],
        lastFrameTime: 0,
        fps: 0,
        currentUser: null,
        collisionCooldowns: new Map()
    };

    function checkTensorFlowLoaded() {
        if (typeof tf !== "undefined" && typeof handPoseDetection !== "undefined") {
            loadingOverlay.classList.add("hidden");
        } else {
            setTimeout(checkTensorFlowLoaded, 100);
        }
    }

    checkTensorFlowLoaded();

    function initUser() {
        const savedUser = localStorage.getItem('hand-game-user');
        if (savedUser) {
            gameState.currentUser = JSON.parse(savedUser);
            updateUserNavbar();
        }
    }

    function updateUserNavbar() {
        if (gameState.currentUser && userNavbar) {
            userNavbar.classList.remove("hidden");
            if (navPlayerName) navPlayerName.textContent = gameState.currentUser.name;
            if (navPlayerScore) navPlayerScore.textContent = gameState.currentUser.score.toString().padStart(3, '0');
        } else if (userNavbar) {
            userNavbar.classList.add("hidden");
        }
    }

    function selectProfile(name, score) {
        gameState.currentUser = { name, score };
        localStorage.setItem('hand-game-user', JSON.stringify(gameState.currentUser));
        updateUserNavbar();
    }

    function logout() {
        gameState.currentUser = null;
        localStorage.removeItem('hand-game-user');
        updateUserNavbar();
    }

    if (logoutBtn) logoutBtn.addEventListener("click", logout);
    initUser();

    async function initHandTracking() {
        if (window.handTrackingInitialized) return true;

        loadingOverlay.classList.remove("hidden");
        loadingStatus.textContent = "Initializing camera...";

        const webcam = document.getElementById("webcam");
        const success = await window.handTracking.setupHandTracking(
            webcam,
            function receiveHands(hands) {
                gameState.targetHands = hands.map(h => ({
                    ...h,
                    x: (h.x / 640) * canvas.width,
                    y: (h.y / 480) * canvas.height
                }));
            }
        );

        if (success) {
            window.handTracking.startDetection();
            window.handTrackingInitialized = true;
            loadingOverlay.classList.add("hidden");
            return true;
        } else {
            loadingStatus.textContent = "Camera access denied";
            return false;
        }
    }

    function createBall() {
        const isSpecial = Math.random() > 0.85;
        return {
            x: Math.random() * (canvas.width - 100) + 50,
            y: -30,
            vx: (Math.random() - 0.5) * 2,
            vy: 0.8,
            radius: isSpecial ? 18 : 28,
            color: isSpecial ? colors.secondary : colors.primary,
            points: isSpecial ? 5 : 1,
            type: isSpecial ? 'special' : 'normal',
            id: Date.now() + Math.random()
        };
    }

    function createParticles(x, y, color, count = 8) {
        for (let i = 0; i < count; i++) {
            gameState.particles.push({
                x,
                y,
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8,
                radius: Math.random() * 3 + 1,
                color,
                life: 1.0,
                decay: 0.03 + Math.random() * 0.02
            });
        }
    }

    async function startGame() {
        const success = await initHandTracking();
        if (!success) return;

        gameState.isRunning = true;
        gameState.score = 0;
        gameState.balls = [createBall()];
        gameState.particles = [];
        gameState.collisionCooldowns.clear();
        
        scoreElement.textContent = "000";
        startScreen.classList.add("hidden");
        gameOverScreen.classList.add("hidden");
        gameInfo.classList.remove("hidden");

        gameState.lastFrameTime = performance.now();
        gameLoop();
    }

    function endGame() {
        gameState.isRunning = false;
        gameInfo.classList.add("hidden");
        gameOverScreen.classList.remove("hidden");
        finalScoreElement.textContent = gameState.score;

        if (gameState.currentUser && gameState.score > gameState.currentUser.score) {
            gameState.currentUser.score = gameState.score;
            localStorage.setItem('hand-game-user', JSON.stringify(gameState.currentUser));
            updateUserNavbar();
        }

        loadLeaderboard();
    }

    async function loadLeaderboard() {
        leaderboardBody.innerHTML = "<tr><td colspan='4' style='text-align:center; padding: 20px;'>Loading...</td></tr>";
        try {
            const { data, error } = await supabaseClient
                .from('leaderboard')
                .select('*')
                .order('score', { ascending: false })
                .limit(10);

            if (error) throw error;

            leaderboardBody.innerHTML = "";
            data.forEach((entry, index) => {
                const isTop = index === 0;
                const isCurrentUser = gameState.currentUser && gameState.currentUser.name === entry.name;
                const row = document.createElement("tr");
                if (isTop) row.className = "top-rank";
                if (isCurrentUser) row.classList.add("current-user-row");
                
                row.innerHTML = `
                    <td>${index + 1}</td>
                    <td>${entry.name}</td>
                    <td>${entry.score}</td>
                    <td><button class="select-btn" data-name="${entry.name}" data-score="${entry.score}">Select</button></td>
                `;
                leaderboardBody.appendChild(row);
            });

            document.querySelectorAll(".select-btn").forEach(btn => {
                btn.addEventListener("click", (e) => {
                    const name = e.target.getAttribute("data-name");
                    const score = parseInt(e.target.getAttribute("data-score"));
                    selectProfile(name, score);
                });
            });

            if (data.length === 0) {
                leaderboardBody.innerHTML = "<tr><td colspan='4' style='text-align:center; padding: 20px;'>No scores yet</td></tr>";
            }
        } catch (err) {
            console.error("Error loading leaderboard:", err);
            leaderboardBody.innerHTML = "<tr><td colspan='4' style='text-align:center; padding: 20px;'>Failed to load</td></tr>";
        }
    }

    async function submitScore() {
        const name = playerNameInput.value.trim();
        if (!name) {
            playerNameInput.style.borderColor = "#ef4444";
            return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = "Saving...";

        try {
            const { error } = await supabaseClient
                .from('leaderboard')
                .insert([{ name, score: gameState.score }]);

            if (error) throw error;

            playerNameInput.value = "";
            selectProfile(name, gameState.score);
            await loadLeaderboard();
            submitBtn.textContent = "Saved!";
            setTimeout(() => {
                submitBtn.textContent = "Save";
                submitBtn.disabled = false;
            }, 2000);
        } catch (err) {
            console.error("Error submitting score:", err);
            submitBtn.textContent = "Error";
            submitBtn.disabled = false;
        }
    }

    if (submitBtn) submitBtn.addEventListener("click", submitScore);

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function update(dt) {
        if (!gameState.isRunning) return;

        const speedMult = Math.min(dt / 16.67, 2);

        gameState.hands = gameState.targetHands.map((target, i) => {
            const current = gameState.hands[i] || target;
            return {
                x: lerp(current.x, target.x, 0.3),
                y: lerp(current.y, target.y, 0.3),
                isFist: target.isFist
            };
        });

        for (let i = gameState.particles.length - 1; i >= 0; i--) {
            const p = gameState.particles[i];
            p.x += p.vx * speedMult;
            p.y += p.vy * speedMult;
            p.life -= p.decay * speedMult;
            if (p.life <= 0) gameState.particles.splice(i, 1);
        }

        const now = performance.now();

        for (let i = gameState.balls.length - 1; i >= 0; i--) {
            const ball = gameState.balls[i];
            
            ball.vy += 0.06 * speedMult;
            ball.x += ball.vx * speedMult;
            ball.y += ball.vy * speedMult;

            if (ball.x - ball.radius < 0) {
                ball.x = ball.radius;
                ball.vx *= -0.7;
            } else if (ball.x + ball.radius > canvas.width) {
                ball.x = canvas.width - ball.radius;
                ball.vx *= -0.7;
            }

            for (const hand of gameState.hands) {
                const dx = ball.x - hand.x;
                const dy = ball.y - hand.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                const collisionDist = ball.radius + gameState.handRadius;

                if (distance < collisionDist) {
                    const cooldownKey = `${ball.id}-${hand.x.toFixed(0)}`;
                    const lastCollision = gameState.collisionCooldowns.get(cooldownKey) || 0;
                    
                    if (now - lastCollision > 200) {
                        gameState.collisionCooldowns.set(cooldownKey, now);
                        
                        const overlap = collisionDist - distance;
                        const nx = dx / distance;
                        const ny = dy / distance;
                        
                        ball.x += nx * overlap;
                        ball.y += ny * overlap;
                        
                        ball.vy = -Math.abs(ball.vy) - 4;
                        ball.vx += nx * 3;
                        
                        ball.vy = Math.max(ball.vy, -10);
                        ball.vx = Math.max(-6, Math.min(6, ball.vx));

                        createParticles(ball.x, ball.y, ball.color, 10);

                        gameState.score += ball.points;
                        scoreElement.textContent = gameState.score.toString().padStart(3, '0');

                        if (gameState.currentUser && navPlayerScore) {
                            const displayScore = Math.max(gameState.score, gameState.currentUser.score);
                            navPlayerScore.textContent = displayScore.toString().padStart(3, '0');
                        }

                        if (gameState.score > 0 && gameState.score % 12 === 0) {
                            gameState.balls.push(createBall());
                        }
                    }
                }
            }

            if (ball.y - ball.radius > canvas.height) {
                gameState.balls.splice(i, 1);
            }
        }

        for (const [key, time] of gameState.collisionCooldowns.entries()) {
            if (now - time > 500) {
                gameState.collisionCooldowns.delete(key);
            }
        }

        if (gameState.balls.length === 0) {
            endGame();
        }
    }

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        for (const hand of gameState.hands) {
            const gradient = ctx.createRadialGradient(hand.x, hand.y, 0, hand.x, hand.y, gameState.handRadius);
            gradient.addColorStop(0, "rgba(99, 102, 241, 0.3)");
            gradient.addColorStop(1, "rgba(99, 102, 241, 0)");
            
            ctx.beginPath();
            ctx.arc(hand.x, hand.y, gameState.handRadius, 0, Math.PI * 2);
            ctx.fillStyle = gradient;
            ctx.fill();
            
            ctx.beginPath();
            ctx.arc(hand.x, hand.y, gameState.handRadius, 0, Math.PI * 2);
            ctx.strokeStyle = colors.primaryLight;
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        for (const ball of gameState.balls) {
            ctx.beginPath();
            ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
            ctx.fillStyle = ball.color;
            ctx.fill();
            
            ctx.beginPath();
            ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
            ctx.strokeStyle = colors.white;
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(ball.x - ball.radius * 0.3, ball.y - ball.radius * 0.3, ball.radius * 0.15, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(255,255,255,0.6)";
            ctx.fill();
        }

        for (const p of gameState.particles) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(99, 102, 241, ${p.life})`;
            ctx.fill();
        }

        if (fpsElement) {
            fpsElement.textContent = Math.round(gameState.fps).toString().padStart(2, '0');
        }
    }

    function gameLoop() {
        if (!gameState.isRunning) return;

        const now = performance.now();
        const dt = now - gameState.lastFrameTime;
        gameState.lastFrameTime = now;

        if (dt > 0) {
            gameState.fps = gameState.fps * 0.9 + (1000 / dt) * 0.1;
        }

        update(dt);
        render();
        requestAnimationFrame(gameLoop);
    }

    if (startBtn) startBtn.addEventListener("click", startGame);
    if (restartBtn) restartBtn.addEventListener("click", startGame);
});
=======
document.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("gameCanvas");
    const ctx = canvas.getContext("2d");
    const loadingOverlay = document.getElementById("loading-overlay");
    const loadingStatus = document.getElementById("loading-status");
    const startScreen = document.getElementById("start-screen");
    const gameOverScreen = document.getElementById("game-over-screen");
    const gameInfo = document.getElementById("game-info");
    const scoreElement = document.getElementById("score");
    const fpsElement = document.getElementById("fps-display");
    const finalScoreElement = document.getElementById("final-score");
    const startBtn = document.getElementById("start-btn");
    const restartBtn = document.getElementById("restart-btn");
    const submitBtn = document.getElementById("submit-btn");
    const playerNameInput = document.getElementById("player-name");
    const leaderboardBody = document.getElementById("leaderboard-body");
    const userNavbar = document.getElementById("user-navbar");
    const navPlayerName = document.getElementById("nav-player-name");
    const navPlayerScore = document.getElementById("nav-player-score");
    const logoutBtn = document.getElementById("logout-btn");

    const supabaseUrl = "https://jvjxnqdkvozdtohoflnf.supabase.co";
    const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp2anhucWRrdm96ZHRvaG9mbG5mIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgyMzczMjAsImV4cCI6MjA4MzgxMzMyMH0.OQliMlkxAiceAZ4eLniRQNmoxEcRLPdQXZioyqfa6iQ";
    const supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);

    canvas.width = 800;
    canvas.height = 600;

    const colors = {
        primary: "#6366f1",
        primaryLight: "#818cf8",
        secondary: "#10b981",
        white: "#ffffff"
    };

    let gameState = {
        isRunning: false,
        score: 0,
        balls: [],
        hands: [],
        targetHands: [],
        handRadius: 70,
        particles: [],
        lastFrameTime: 0,
        fps: 0,
        currentUser: null,
        collisionCooldowns: new Map()
    };

    function checkTensorFlowLoaded() {
        if (typeof tf !== "undefined" && typeof handPoseDetection !== "undefined") {
            loadingOverlay.classList.add("hidden");
        } else {
            setTimeout(checkTensorFlowLoaded, 100);
        }
    }

    checkTensorFlowLoaded();

    function initUser() {
        const savedUser = localStorage.getItem('hand-game-user');
        if (savedUser) {
            gameState.currentUser = JSON.parse(savedUser);
            updateUserNavbar();
        }
    }

    function updateUserNavbar() {
        if (gameState.currentUser && userNavbar) {
            userNavbar.classList.remove("hidden");
            if (navPlayerName) navPlayerName.textContent = gameState.currentUser.name;
            if (navPlayerScore) navPlayerScore.textContent = gameState.currentUser.score.toString().padStart(3, '0');
        } else if (userNavbar) {
            userNavbar.classList.add("hidden");
        }
    }

    function selectProfile(name, score) {
        gameState.currentUser = { name, score };
        localStorage.setItem('hand-game-user', JSON.stringify(gameState.currentUser));
        updateUserNavbar();
    }

    function logout() {
        gameState.currentUser = null;
        localStorage.removeItem('hand-game-user');
        updateUserNavbar();
    }

    if (logoutBtn) logoutBtn.addEventListener("click", logout);
    initUser();

    async function initHandTracking() {
        if (window.handTrackingInitialized) return true;

        loadingOverlay.classList.remove("hidden");
        loadingStatus.textContent = "Initializing camera...";

        const webcam = document.getElementById("webcam");
        const success = await window.handTracking.setupHandTracking(
            webcam,
            function receiveHands(hands) {
                gameState.targetHands = hands.map(h => ({
                    ...h,
                    x: (h.x / 640) * canvas.width,
                    y: (h.y / 480) * canvas.height
                }));
            }
        );

        if (success) {
            window.handTracking.startDetection();
            window.handTrackingInitialized = true;
            loadingOverlay.classList.add("hidden");
            return true;
        } else {
            loadingStatus.textContent = "Camera access denied";
            return false;
        }
    }

    function createBall() {
        const isSpecial = Math.random() > 0.85;
        return {
            x: Math.random() * (canvas.width - 100) + 50,
            y: -30,
            vx: (Math.random() - 0.5) * 2,
            vy: 0.8,
            radius: isSpecial ? 18 : 28,
            color: isSpecial ? colors.secondary : colors.primary,
            points: isSpecial ? 5 : 1,
            type: isSpecial ? 'special' : 'normal',
            id: Date.now() + Math.random()
        };
    }

    function createParticles(x, y, color, count = 8) {
        for (let i = 0; i < count; i++) {
            gameState.particles.push({
                x,
                y,
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8,
                radius: Math.random() * 3 + 1,
                color,
                life: 1.0,
                decay: 0.03 + Math.random() * 0.02
            });
        }
    }

    async function startGame() {
        const success = await initHandTracking();
        if (!success) return;

        gameState.isRunning = true;
        gameState.score = 0;
        gameState.balls = [createBall()];
        gameState.particles = [];
        gameState.collisionCooldowns.clear();
        
        scoreElement.textContent = "000";
        startScreen.classList.add("hidden");
        gameOverScreen.classList.add("hidden");
        gameInfo.classList.remove("hidden");

        gameState.lastFrameTime = performance.now();
        gameLoop();
    }

    function endGame() {
        gameState.isRunning = false;
        gameInfo.classList.add("hidden");
        gameOverScreen.classList.remove("hidden");
        finalScoreElement.textContent = gameState.score;

        if (gameState.currentUser && gameState.score > gameState.currentUser.score) {
            gameState.currentUser.score = gameState.score;
            localStorage.setItem('hand-game-user', JSON.stringify(gameState.currentUser));
            updateUserNavbar();
        }

        loadLeaderboard();
    }

    async function loadLeaderboard() {
        leaderboardBody.innerHTML = "<tr><td colspan='4' style='text-align:center; padding: 20px;'>Loading...</td></tr>";
        try {
            const { data, error } = await supabaseClient
                .from('leaderboard')
                .select('*')
                .order('score', { ascending: false })
                .limit(10);

            if (error) throw error;

            leaderboardBody.innerHTML = "";
            data.forEach((entry, index) => {
                const isTop = index === 0;
                const isCurrentUser = gameState.currentUser && gameState.currentUser.name === entry.name;
                const row = document.createElement("tr");
                if (isTop) row.className = "top-rank";
                if (isCurrentUser) row.classList.add("current-user-row");
                
                row.innerHTML = `
                    <td>${index + 1}</td>
                    <td>${entry.name}</td>
                    <td>${entry.score}</td>
                    <td><button class="select-btn" data-name="${entry.name}" data-score="${entry.score}">Select</button></td>
                `;
                leaderboardBody.appendChild(row);
            });

            document.querySelectorAll(".select-btn").forEach(btn => {
                btn.addEventListener("click", (e) => {
                    const name = e.target.getAttribute("data-name");
                    const score = parseInt(e.target.getAttribute("data-score"));
                    selectProfile(name, score);
                });
            });

            if (data.length === 0) {
                leaderboardBody.innerHTML = "<tr><td colspan='4' style='text-align:center; padding: 20px;'>No scores yet</td></tr>";
            }
        } catch (err) {
            console.error("Error loading leaderboard:", err);
            leaderboardBody.innerHTML = "<tr><td colspan='4' style='text-align:center; padding: 20px;'>Failed to load</td></tr>";
        }
    }

    async function submitScore() {
        const name = playerNameInput.value.trim();
        if (!name) {
            playerNameInput.style.borderColor = "#ef4444";
            return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = "Saving...";

        try {
            const { error } = await supabaseClient
                .from('leaderboard')
                .insert([{ name, score: gameState.score }]);

            if (error) throw error;

            playerNameInput.value = "";
            selectProfile(name, gameState.score);
            await loadLeaderboard();
            submitBtn.textContent = "Saved!";
            setTimeout(() => {
                submitBtn.textContent = "Save";
                submitBtn.disabled = false;
            }, 2000);
        } catch (err) {
            console.error("Error submitting score:", err);
            submitBtn.textContent = "Error";
            submitBtn.disabled = false;
        }
    }

    if (submitBtn) submitBtn.addEventListener("click", submitScore);

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function update(dt) {
        if (!gameState.isRunning) return;

        const speedMult = Math.min(dt / 16.67, 2);

        gameState.hands = gameState.targetHands.map((target, i) => {
            const current = gameState.hands[i] || target;
            return {
                x: lerp(current.x, target.x, 0.3),
                y: lerp(current.y, target.y, 0.3),
                isFist: target.isFist
            };
        });

        for (let i = gameState.particles.length - 1; i >= 0; i--) {
            const p = gameState.particles[i];
            p.x += p.vx * speedMult;
            p.y += p.vy * speedMult;
            p.life -= p.decay * speedMult;
            if (p.life <= 0) gameState.particles.splice(i, 1);
        }

        const now = performance.now();

        for (let i = gameState.balls.length - 1; i >= 0; i--) {
            const ball = gameState.balls[i];
            
            ball.vy += 0.06 * speedMult;
            ball.x += ball.vx * speedMult;
            ball.y += ball.vy * speedMult;

            if (ball.x - ball.radius < 0) {
                ball.x = ball.radius;
                ball.vx *= -0.7;
            } else if (ball.x + ball.radius > canvas.width) {
                ball.x = canvas.width - ball.radius;
                ball.vx *= -0.7;
            }

            for (const hand of gameState.hands) {
                const dx = ball.x - hand.x;
                const dy = ball.y - hand.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                const collisionDist = ball.radius + gameState.handRadius;

                if (distance < collisionDist) {
                    const cooldownKey = `${ball.id}-${hand.x.toFixed(0)}`;
                    const lastCollision = gameState.collisionCooldowns.get(cooldownKey) || 0;
                    
                    if (now - lastCollision > 200) {
                        gameState.collisionCooldowns.set(cooldownKey, now);
                        
                        const overlap = collisionDist - distance;
                        const nx = dx / distance;
                        const ny = dy / distance;
                        
                        ball.x += nx * overlap;
                        ball.y += ny * overlap;
                        
                        ball.vy = -Math.abs(ball.vy) - 4;
                        ball.vx += nx * 3;
                        
                        ball.vy = Math.max(ball.vy, -10);
                        ball.vx = Math.max(-6, Math.min(6, ball.vx));

                        createParticles(ball.x, ball.y, ball.color, 10);

                        gameState.score += ball.points;
                        scoreElement.textContent = gameState.score.toString().padStart(3, '0');

                        if (gameState.currentUser && navPlayerScore) {
                            const displayScore = Math.max(gameState.score, gameState.currentUser.score);
                            navPlayerScore.textContent = displayScore.toString().padStart(3, '0');
                        }

                        if (gameState.score > 0 && gameState.score % 12 === 0) {
                            gameState.balls.push(createBall());
                        }
                    }
                }
            }

            if (ball.y - ball.radius > canvas.height) {
                gameState.balls.splice(i, 1);
            }
        }

        for (const [key, time] of gameState.collisionCooldowns.entries()) {
            if (now - time > 500) {
                gameState.collisionCooldowns.delete(key);
            }
        }

        if (gameState.balls.length === 0) {
            endGame();
        }
    }

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        for (const hand of gameState.hands) {
            const gradient = ctx.createRadialGradient(hand.x, hand.y, 0, hand.x, hand.y, gameState.handRadius);
            gradient.addColorStop(0, "rgba(99, 102, 241, 0.3)");
            gradient.addColorStop(1, "rgba(99, 102, 241, 0)");
            
            ctx.beginPath();
            ctx.arc(hand.x, hand.y, gameState.handRadius, 0, Math.PI * 2);
            ctx.fillStyle = gradient;
            ctx.fill();
            
            ctx.beginPath();
            ctx.arc(hand.x, hand.y, gameState.handRadius, 0, Math.PI * 2);
            ctx.strokeStyle = colors.primaryLight;
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        for (const ball of gameState.balls) {
            ctx.beginPath();
            ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
            ctx.fillStyle = ball.color;
            ctx.fill();
            
            ctx.beginPath();
            ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
            ctx.strokeStyle = colors.white;
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(ball.x - ball.radius * 0.3, ball.y - ball.radius * 0.3, ball.radius * 0.15, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(255,255,255,0.6)";
            ctx.fill();
        }

        for (const p of gameState.particles) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(99, 102, 241, ${p.life})`;
            ctx.fill();
        }

        if (fpsElement) {
            fpsElement.textContent = Math.round(gameState.fps).toString().padStart(2, '0');
        }
    }

    function gameLoop() {
        if (!gameState.isRunning) return;

        const now = performance.now();
        const dt = now - gameState.lastFrameTime;
        gameState.lastFrameTime = now;

        if (dt > 0) {
            gameState.fps = gameState.fps * 0.9 + (1000 / dt) * 0.1;
        }

        update(dt);
        render();
        requestAnimationFrame(gameLoop);
    }

    if (startBtn) startBtn.addEventListener("click", startGame);
    if (restartBtn) restartBtn.addEventListener("click", startGame);
});
>>>>>>> f48048b4ef3ccc375fed32cff401838928f1ae17
