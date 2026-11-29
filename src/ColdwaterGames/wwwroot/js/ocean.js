// Procedural underwater scene: bubbles, fish, a walking diver, flora and a rocky sea bed.
// Ported from the original Carrd embed. start() returns a handle whose stop() cleans up.

const ZOOM = 1.3;

export function start(canvas) {
    const ctx = canvas.getContext('2d');
    let width = 0, height = 0, time = 0, frame = 0;
    let entities = [], flora = [], rockPoints = [], diver = null;

    // Height of the sea bed at horizontal position x (shared by rocks and diver).
    function seabedY(x) {
        const t = x / width;
        const distFromCenter = Math.abs(t - 0.5) * 2;
        const base = height - (30 * ZOOM + Math.pow(distFromCenter, 2) * 80 * ZOOM);
        const variance = Math.sin(t * Math.PI * 4) * 25 * ZOOM + Math.cos(t * Math.PI * 7) * 10 * ZOOM;
        return base + variance;
    }

    class Bubble {
        constructor() { this.reset(true); }
        reset(randomY = false) {
            this.x = Math.random() * width;
            this.y = randomY ? Math.random() * height : height + Math.random() * 100;
            this.size = Math.random() * 2.5 * ZOOM + 1;
            this.speedY = -(Math.random() * 1 + 0.5) * ZOOM;
            this.speedX = (Math.random() - 0.5) * 0.5 * ZOOM;
            this.opacity = Math.random() * 0.4 + 0.1;
            this.dead = false;
        }
        update() {
            this.y += this.speedY;
            this.x += this.speedX + Math.sin(this.y * 0.01) * 0.5 * ZOOM;
            if (this.y < -50) this.oneShot ? (this.dead = true) : this.reset();
        }
        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${this.opacity})`;
            ctx.fill();
        }
    }

    class Fish {
        constructor() { this.reset(); this.x = Math.random() * width; }
        reset() {
            this.direction = Math.random() > 0.5 ? 1 : -1;
            const depth = Math.random();
            this.size = (depth * 10 + 4) * ZOOM;
            this.x = this.direction === 1 ? -100 : width + 100;
            this.y = height * 0.1 + Math.random() * (height * 0.8);
            this.speed = (depth * 1.0 + 0.3) * this.direction * ZOOM;
            this.opacity = depth * 0.3 + 0.05;
            this.wobble = Math.random() * Math.PI * 2;
            this.wobbleSpeed = depth * 0.05 + 0.03;
        }
        update() {
            this.x += this.speed;
            this.wobble += this.wobbleSpeed;
            this.y += Math.sin(this.wobble) * 0.4 * ZOOM;
            if (this.direction === 1 && this.x > width + 150) this.reset();
            if (this.direction === -1 && this.x < -150) this.reset();
        }
        draw() {
            const s = this.size, tail = Math.sin(this.wobble) * s * 0.2;
            ctx.save();
            ctx.translate(this.x, this.y);
            if (this.direction === -1) ctx.scale(-1, 1);
            ctx.fillStyle = `rgba(0, 30, 50, ${this.opacity})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, s, s * 0.4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-s + 1, 0);
            ctx.lineTo(-s * 1.6, -s * 0.5 + tail);
            ctx.lineTo(-s * 1.6, s * 0.5 + tail);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    }

    class Diver {
        constructor() {
            this.size = 20 * ZOOM;
            this.x = -150;
            this.speed = 0.4 * ZOOM;
            this.time = 0;
        }
        getY() { return seabedY(this.x) - 5 * ZOOM; }
        update() {
            this.time += 0.04;
            this.x += this.speed;
            if (this.x > width + 300) this.x = -200;
            if (Math.random() < 0.03) {
                const b = new Bubble();
                b.oneShot = true;
                b.x = this.x + 5 * ZOOM;
                b.y = this.getY() - this.size * 2.2;
                b.size = Math.random() * 2 * ZOOM + 1.5 * ZOOM;
                b.opacity = 0.5;
                entities.push(b);
            }
        }
        draw() {
            const s = this.size, y = this.getY();
            const color = 'rgba(10, 45, 70, 0.85)';
            ctx.save();
            ctx.translate(this.x, y);
            ctx.fillStyle = color;
            ctx.strokeStyle = color;
            ctx.lineCap = 'round';

            const legSwing = Math.sin(this.time) * s * 0.6;
            const legLift1 = Math.max(0, Math.sin(this.time)) * s * 0.3;
            const legLift2 = Math.max(0, Math.sin(this.time + Math.PI)) * s * 0.3;
            ctx.lineWidth = s * 0.45;
            ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(-legSwing, -legLift2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(legSwing, -legLift1); ctx.stroke();

            ctx.beginPath(); ctx.ellipse(0, -s * 1.2, s * 0.7, s * 0.9, 0, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(0, -s * 2.1, s * 0.6, 0, Math.PI * 2); ctx.fill();

            const armSwing = Math.sin(this.time + Math.PI) * s * 0.5;
            ctx.lineWidth = s * 0.3;
            ctx.beginPath(); ctx.moveTo(0, -s * 1.5); ctx.lineTo(armSwing, -s * 0.8); ctx.stroke();
            ctx.restore();

            // Air hose trailing up to the surface.
            const top = y - s * 2.1, segments = 12;
            ctx.beginPath();
            ctx.moveTo(this.x, top);
            for (let i = 1; i <= segments; i++) {
                const sway = Math.sin(this.time * 0.3 + i * 0.5) * 12 * ZOOM;
                ctx.lineTo(this.x - i * 20 * ZOOM + sway, top * (1 - i / segments));
            }
            ctx.lineWidth = 2.5 * ZOOM;
            ctx.strokeStyle = 'rgba(10, 45, 70, 0.4)';
            ctx.stroke();
        }
    }

    // 0: kelp, 1: fan coral, 2: tube coral, 3: anemone, 4: brain coral
    class Flora {
        constructor(x, y, type) {
            this.x = x;
            this.y = y;
            this.type = type;
            this.size = (Math.random() * 40 + 30) * ZOOM;
            this.timeOffset = Math.random() * 100;
            this.opacity = Math.random() * 0.4 + 0.4;
            this.tubes = [];
            if (type === 2 || type === 3) {
                const count = type === 3 ? 12 : Math.floor(Math.random() * 3) + 3;
                for (let i = 0; i < count; i++) {
                    this.tubes.push({
                        offsetX: (i - count / 2) * (type === 3 ? 2 : 6) * ZOOM,
                        height: this.size * (type === 3 ? 0.3 : 0.4 + Math.random() * 0.6)
                    });
                }
            }
        }
        draw(t) {
            const s = this.size;
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.strokeStyle = ctx.fillStyle = `rgba(1, 15, 25, ${this.opacity})`;
            ctx.lineCap = 'round';

            switch (this.type) {
                case 0: { // kelp
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    for (let i = 1; i <= 6; i++) {
                        ctx.lineTo(Math.sin(t * 1.5 + this.timeOffset + i * 0.5) * i * 2 * ZOOM, -(s / 6) * i);
                    }
                    ctx.lineWidth = 4 * ZOOM + s * 0.05;
                    ctx.stroke();
                    break;
                }
                case 1: { // fan coral
                    const sway = Math.sin(t * 0.5 + this.timeOffset) * 8 * ZOOM;
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.quadraticCurveTo(sway / 2, -s / 2, sway, -s);
                    ctx.lineWidth = 3 * ZOOM;
                    ctx.stroke();
                    ctx.lineWidth = 2 * ZOOM;
                    for (let j = 1; j <= 3; j++) {
                        const dir = j % 2 === 0 ? 1 : -1;
                        ctx.beginPath();
                        ctx.moveTo(sway * 0.3 * j, -s * 0.25 * j);
                        ctx.quadraticCurveTo(dir * s * 0.4 + sway, -s * 0.5 - j * 5 * ZOOM, dir * s * 0.7 + sway, -s + j * 5 * ZOOM);
                        ctx.stroke();
                    }
                    break;
                }
                case 2: // tube coral
                    ctx.lineWidth = 6 * ZOOM;
                    this.tubes.forEach((tb, i) => {
                        const sway = Math.sin(t * 1.2 + this.timeOffset + i) * 3 * ZOOM;
                        ctx.beginPath();
                        ctx.moveTo(tb.offsetX, 0);
                        ctx.lineTo(tb.offsetX + sway, -tb.height);
                        ctx.stroke();
                    });
                    break;
                case 3: // anemone
                    ctx.beginPath();
                    ctx.ellipse(0, 0, s * 0.4, s * 0.15, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.lineWidth = 2 * ZOOM;
                    this.tubes.forEach((tb, i) => {
                        const sway = Math.sin(t * 2.5 + this.timeOffset + i) * 4 * ZOOM;
                        ctx.beginPath();
                        ctx.moveTo(tb.offsetX * 0.5, 0);
                        ctx.quadraticCurveTo(tb.offsetX + sway * 0.5, -tb.height * 0.5, tb.offsetX * 1.5 + sway, -tb.height);
                        ctx.stroke();
                    });
                    break;
                case 4: // brain coral
                    for (const [x, y, rx, ry] of [[0, -0.2, 0.4, 0.3], [-0.2, -0.1, 0.25, 0.2], [0.2, -0.1, 0.2, 0.15]]) {
                        ctx.beginPath();
                        ctx.ellipse(x * s, y * s, rx * s, ry * s, 0, Math.PI, 0);
                        ctx.fill();
                    }
                    break;
            }
            ctx.restore();
        }
    }

    function generateSeabed() {
        rockPoints = [];
        flora = [];
        const points = Math.max(1, Math.floor(width / (50 * ZOOM)));
        for (let i = 0; i <= points; i++) {
            const px = (i / points) * width;
            const py = seabedY(px);
            rockPoints.push({ x: px, y: py });
            if (i > 0 && i < points && Math.random() > 0.3) {
                flora.push(new Flora(px, py, Math.floor(Math.random() * 5)));
                if (Math.random() > 0.5) {
                    flora.push(new Flora(px + 15 * ZOOM, py + 5 * ZOOM, Math.floor(Math.random() * 5)));
                }
            }
        }
    }

    function drawSeabed() {
        ctx.fillStyle = '#010a14';
        ctx.beginPath();
        ctx.moveTo(0, height);
        rockPoints.forEach(p => ctx.lineTo(p.x, p.y));
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fill();
    }

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
        generateSeabed();
    }

    function render() {
        ctx.clearRect(0, 0, width, height);
        entities.forEach(e => e.draw());
        flora.forEach(f => f.draw(time));
        diver.draw();
        drawSeabed();
    }

    function tick() {
        time += 0.016;
        entities.forEach(e => e.update());
        entities = entities.filter(e => !e.dead);
        diver.update();
        render();
        frame = requestAnimationFrame(tick);
    }

    resize();
    for (let i = 0; i < 60; i++) entities.push(new Bubble());
    for (let i = 0; i < 45; i++) entities.push(new Fish());
    diver = new Diver();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onResize = () => { resize(); if (reducedMotion) render(); };
    window.addEventListener('resize', onResize);
    reducedMotion ? render() : tick();

    return {
        stop() {
            cancelAnimationFrame(frame);
            window.removeEventListener('resize', onResize);
        }
    };
}
