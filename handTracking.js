<<<<<<< HEAD
window.handTracking = {
    detector: null,
    video: null,
    sendHandsCallback: null,
    isDetecting: false,
    smoothedHands: [],
    smoothingFactor: 0.6,

    async setupHandTracking(videoElement, callback) {
        this.video = videoElement;
        this.sendHandsCallback = callback;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { 
                    width: { ideal: 640 }, 
                    height: { ideal: 480 },
                    frameRate: { ideal: 30 },
                    facingMode: "user"
                },
            });

            this.video.srcObject = stream;
            await new Promise((resolve) => {
                this.video.onloadedmetadata = () => {
                    this.video.play();
                    resolve();
                };
            });

            const model = window.handPoseDetection.SupportedModels.MediaPipeHands;
            const detectorConfig = {
                runtime: "mediapipe",
                solutionPath: "https://cdn.jsdelivr.net/npm/@mediapipe/hands",
                maxHands: 2,
                modelType: "lite",
            };

            this.detector = await window.handPoseDetection.createDetector(model, detectorConfig);
            return true;
        } catch (error) {
            console.error("Hand tracking setup error:", error);
            return false;
        }
    },

    startDetection() {
        this.isDetecting = true;
        this.detectHands();
    },

    stopDetection() {
        this.isDetecting = false;
    },

    lerp(start, end, factor) {
        return start + (end - start) * factor;
    },

    async detectHands() {
        if (!this.isDetecting || !this.detector) return;

        try {
            const hands = await this.detector.estimateHands(this.video, { flipHorizontal: false });

            const handPositions = hands.map((hand, index) => {
                const palmBase = [0, 5, 9, 13, 17].map((i) => hand.keypoints[i]);
                const avgX = palmBase.reduce((sum, kp) => sum + kp.x, 0) / palmBase.length;
                const avgY = palmBase.reduce((sum, kp) => sum + kp.y, 0) / palmBase.length;

                const tips = [8, 12, 16, 20];
                const bases = [5, 9, 13, 17];
                let curledFingers = 0;
                
                tips.forEach((tipIdx, i) => {
                    const tip = hand.keypoints[tipIdx];
                    const base = hand.keypoints[bases[i]];
                    const dist = Math.sqrt(Math.pow(tip.x - base.x, 2) + Math.pow(tip.y - base.y, 2));
                    if (dist < 50) curledFingers++;
                });

                const isFist = curledFingers >= 3;

                let targetX = 640 - avgX;
                let targetY = avgY;

                if (this.smoothedHands[index]) {
                    targetX = this.lerp(this.smoothedHands[index].x, targetX, this.smoothingFactor);
                    targetY = this.lerp(this.smoothedHands[index].y, targetY, this.smoothingFactor);
                }

                this.smoothedHands[index] = { x: targetX, y: targetY };

                return {
                    x: targetX,
                    y: targetY,
                    isFist,
                    keypoints: hand.keypoints
                };
            });

            if (hands.length < this.smoothedHands.length) {
                this.smoothedHands = this.smoothedHands.slice(0, hands.length);
            }

            if (this.sendHandsCallback) {
                this.sendHandsCallback(handPositions);
            }
        } catch (error) {
            // Silent frame drop
        }

        requestAnimationFrame(() => this.detectHands());
    }
};
=======
window.handTracking = {
    detector: null,
    video: null,
    sendHandsCallback: null,
    isDetecting: false,
    smoothedHands: [],
    smoothingFactor: 0.6,

    async setupHandTracking(videoElement, callback) {
        this.video = videoElement;
        this.sendHandsCallback = callback;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { 
                    width: { ideal: 640 }, 
                    height: { ideal: 480 },
                    frameRate: { ideal: 30 },
                    facingMode: "user"
                },
            });

            this.video.srcObject = stream;
            await new Promise((resolve) => {
                this.video.onloadedmetadata = () => {
                    this.video.play();
                    resolve();
                };
            });

            const model = window.handPoseDetection.SupportedModels.MediaPipeHands;
            const detectorConfig = {
                runtime: "mediapipe",
                solutionPath: "https://cdn.jsdelivr.net/npm/@mediapipe/hands",
                maxHands: 2,
                modelType: "lite",
            };

            this.detector = await window.handPoseDetection.createDetector(model, detectorConfig);
            return true;
        } catch (error) {
            console.error("Hand tracking setup error:", error);
            return false;
        }
    },

    startDetection() {
        this.isDetecting = true;
        this.detectHands();
    },

    stopDetection() {
        this.isDetecting = false;
    },

    lerp(start, end, factor) {
        return start + (end - start) * factor;
    },

    async detectHands() {
        if (!this.isDetecting || !this.detector) return;

        try {
            const hands = await this.detector.estimateHands(this.video, { flipHorizontal: false });

            const handPositions = hands.map((hand, index) => {
                const palmBase = [0, 5, 9, 13, 17].map((i) => hand.keypoints[i]);
                const avgX = palmBase.reduce((sum, kp) => sum + kp.x, 0) / palmBase.length;
                const avgY = palmBase.reduce((sum, kp) => sum + kp.y, 0) / palmBase.length;

                const tips = [8, 12, 16, 20];
                const bases = [5, 9, 13, 17];
                let curledFingers = 0;
                
                tips.forEach((tipIdx, i) => {
                    const tip = hand.keypoints[tipIdx];
                    const base = hand.keypoints[bases[i]];
                    const dist = Math.sqrt(Math.pow(tip.x - base.x, 2) + Math.pow(tip.y - base.y, 2));
                    if (dist < 50) curledFingers++;
                });

                const isFist = curledFingers >= 3;

                let targetX = 640 - avgX;
                let targetY = avgY;

                if (this.smoothedHands[index]) {
                    targetX = this.lerp(this.smoothedHands[index].x, targetX, this.smoothingFactor);
                    targetY = this.lerp(this.smoothedHands[index].y, targetY, this.smoothingFactor);
                }

                this.smoothedHands[index] = { x: targetX, y: targetY };

                return {
                    x: targetX,
                    y: targetY,
                    isFist,
                    keypoints: hand.keypoints
                };
            });

            if (hands.length < this.smoothedHands.length) {
                this.smoothedHands = this.smoothedHands.slice(0, hands.length);
            }

            if (this.sendHandsCallback) {
                this.sendHandsCallback(handPositions);
            }
        } catch (error) {
            // Silent frame drop
        }

        requestAnimationFrame(() => this.detectHands());
    }
};
>>>>>>> f48048b4ef3ccc375fed32cff401838928f1ae17
