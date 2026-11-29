// Procedural underwater scene: bubbles, fish, a walking diver, flora and a rocky sea bed.
// Ported from the original Carrd embed. start() returns a handle whose stop() cleans up.

const ZOOM = 1.3;

export function start(canvas) {
    const ctx = canvas.getContext('2d');
    let width = 0, height = 0, time = 0, frame = 0, diverSize = 22 * ZOOM;
    let entities = [], flora = [], rockPoints = [], diver = null;

    // ctx.roundRect is missing on older Safari (iOS < 16); fall back to a plain rectangle.
    const roundRect = (x, y, w, h, r) => ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);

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
        update(k) {
            this.y += this.speedY * k;
            this.x += (this.speedX + Math.sin(this.y * 0.01) * 0.5 * ZOOM) * k;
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
        update(k) {
            this.x += this.speed * k;
            this.wobble += this.wobbleSpeed * k;
            this.y += Math.sin(this.wobble) * 0.4 * ZOOM * k;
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

    // Old-school hard-hat diver walking along the sea bed (faces right).
    class Diver {
        constructor() {
            this.x = -150;
            this.speed = 0.4 * ZOOM;
            this.time = 0;
            this.breath = 1.5; // seconds until the next exhale
        }

        get size() { return diverSize; }

        getY() { return seabedY(this.x) - 5 * ZOOM; }

        // Where the helmet sits this frame, relative to the feet.
        helmet() {
            const s = this.size;
            const bob = Math.abs(Math.sin(this.time)) * 0.05 * s;
            return { x: 0.06 * s, y: -2.5 * s + bob, r: 0.52 * s, bob };
        }

        update(k) {
            this.time += 0.04 * k;
            this.x += this.speed * k;
            if (this.x > width + 300) this.x = -200;

            // Exhale a short burst of bubbles from the helmet valve every few seconds.
            this.breath -= 0.016 * k;
            if (this.breath <= 0) {
                this.breath = 2 + Math.random() * 1.5;
                const h = this.helmet(), base = this.getY();
                const count = 3 + Math.floor(Math.random() * 4);
                for (let i = 0; i < count; i++) {
                    const b = new Bubble();
                    b.oneShot = true;
                    b.x = this.x + h.x + 0.2 * this.size + (Math.random() - 0.5) * 4;
                    b.y = base + h.y - h.r + i * 6;
                    b.size = (Math.random() * 1.5 + 1.2) * ZOOM;
                    b.opacity = 0.55;
                    entities.push(b);
                }
            }
        }

        // Two-bone IK: returns the knee/elbow for a limb from `a` to `b`, bending toward +x.
        joint(ax, ay, bx, by, l1, l2, bend = 1) {
            const dx = bx - ax, dy = by - ay;
            const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
            const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
            const angle = Math.atan2(dy, dx) - bend * Math.acos(Math.max(-1, Math.min(1, cos)));
            return { x: ax + Math.cos(angle) * l1, y: ay + Math.sin(angle) * l1 };
        }

        limb(points, widthPx, color) {
            ctx.strokeStyle = color;
            ctx.lineWidth = widthPx;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
            ctx.stroke();
        }

        leg(phase, hipY, color) {
            const s = this.size;
            const stride = 0.5 * s;
            const footX = Math.sin(phase) * stride;
            const lift = Math.max(0, Math.cos(phase)) * 0.28 * s;
            // Keep the planted foot on the actual slope of the sea bed.
            const ground = seabedY(this.x + footX) - seabedY(this.x);
            const ankle = { x: footX, y: -0.22 * s + ground - lift };
            const hip = { x: 0, y: hipY };
            const knee = this.joint(hip.x, hip.y, ankle.x, ankle.y, 0.55 * s, 0.52 * s);
            this.limb([hip, knee, ankle], 0.36 * s, color);

            // Weighted boot, toe tipping up while the foot swings forward.
            ctx.save();
            ctx.translate(ankle.x, ankle.y);
            ctx.rotate(-lift / s * 0.9);
            ctx.fillStyle = color;
            ctx.beginPath();
            roundRect(-0.2 * s, -0.04 * s, 0.56 * s, 0.26 * s, [0.06 * s, 0.14 * s, 0.05 * s, 0.05 * s]);
            ctx.fill();
            ctx.fillStyle = COLORS.trim;
            ctx.fillRect(-0.2 * s, 0.14 * s, 0.56 * s, 0.06 * s); // lead sole
            ctx.restore();
        }

        arm(phase, color, glove) {
            const s = this.size;
            const shoulder = { x: 0.02 * s, y: -1.88 * s + this.helmet().bob };
            const swing = Math.sin(phase + Math.PI) * 0.45;
            const reach = 0.82 * s;
            const hand = {
                x: shoulder.x + Math.sin(swing + 0.25) * reach,
                y: shoulder.y + Math.cos(swing + 0.25) * reach
            };
            const elbow = this.joint(shoulder.x, shoulder.y, hand.x, hand.y, 0.46 * s, 0.44 * s, -1);
            this.limb([shoulder, elbow, hand], 0.28 * s, color);
            ctx.fillStyle = glove;
            ctx.beginPath();
            ctx.arc(hand.x, hand.y, 0.15 * s, 0, Math.PI * 2);
            ctx.fill();
        }

        drawHose(x, y, h) {
            const s = this.size;
            const startX = x + h.x - h.r * 0.85, startY = y + h.y - h.r * 0.35;
            const pts = [{ x: startX, y: startY }];
            const segments = 10;
            for (let i = 1; i <= segments; i++) {
                const t = i / segments;
                const sway = Math.sin(this.time * 0.3 + i * 0.6) * 14 * ZOOM * t;
                pts.push({ x: startX - Math.pow(t, 0.7) * 9 * s + sway, y: startY * (1 - t) - 20 });
            }
            const grad = ctx.createLinearGradient(0, startY, 0, 0);
            grad.addColorStop(0, 'rgba(15, 55, 80, 0.9)');
            grad.addColorStop(1, 'rgba(15, 55, 80, 0)');
            ctx.strokeStyle = grad;
            ctx.lineWidth = 2.8 * ZOOM;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length - 1; i++) {
                const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
                ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
            }
            ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
            ctx.stroke();
        }

        drawLamp(h) {
            const s = this.size;
            const px = h.x + 0.26 * s, py = h.y + 0.04 * s;
            const flicker = 0.9 + Math.sin(this.time * 7) * 0.04 + Math.sin(this.time * 2.3) * 0.06;
            const length = 7 * s, tilt = 0.18, spread = 0.32;

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const beam = ctx.createRadialGradient(px, py, 0, px, py, length);
            beam.addColorStop(0, `rgba(160, 225, 255, ${0.16 * flicker})`);
            beam.addColorStop(0.4, `rgba(120, 200, 240, ${0.06 * flicker})`);
            beam.addColorStop(1, 'rgba(100, 180, 230, 0)');
            ctx.fillStyle = beam;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.arc(px, py, length, tilt - spread, tilt + spread);
            ctx.closePath();
            ctx.fill();

            const glow = ctx.createRadialGradient(px, py, 0, px, py, 0.9 * s);
            glow.addColorStop(0, `rgba(190, 240, 255, ${0.35 * flicker})`);
            glow.addColorStop(1, 'rgba(190, 240, 255, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(px, py, 0.9 * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        draw() {
            const s = this.size, x = this.x, y = this.getY();
            const h = this.helmet();
            const hipY = -1.12 * s + h.bob;

            this.drawHose(x, y, h);

            ctx.save();
            ctx.translate(x, y);

            // Far-side limbs first, a shade darker for depth.
            this.arm(this.time + Math.PI, COLORS.far, COLORS.far);
            this.leg(this.time + Math.PI, hipY, COLORS.far);

            // Backpack / back weight.
            ctx.fillStyle = COLORS.far;
            ctx.beginPath();
            roundRect(-0.68 * s, -2.0 * s + h.bob, 0.36 * s, 0.78 * s, 0.1 * s);
            ctx.fill();

            // Suit torso.
            ctx.fillStyle = COLORS.suit;
            ctx.beginPath();
            roundRect(-0.44 * s, -2.05 * s + h.bob, 0.88 * s, 1.08 * s, [0.3 * s, 0.3 * s, 0.22 * s, 0.22 * s]);
            ctx.fill();

            // Weight belt with buckle.
            ctx.fillStyle = COLORS.trim;
            ctx.fillRect(-0.46 * s, -1.28 * s + h.bob, 0.92 * s, 0.14 * s);
            ctx.fillStyle = COLORS.metal;
            ctx.fillRect(0.1 * s, -1.3 * s + h.bob, 0.16 * s, 0.18 * s);

            this.leg(this.time, hipY, COLORS.suit);

            // Breastplate (corselet) with bolts.
            ctx.fillStyle = COLORS.metal;
            ctx.beginPath();
            ctx.ellipse(0.02 * s, -2.02 * s + h.bob, 0.64 * s, 0.26 * s, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = COLORS.highlight;
            for (let i = -2; i <= 2; i++) {
                ctx.beginPath();
                ctx.arc(0.02 * s + i * 0.26 * s, -1.9 * s + h.bob - Math.abs(i) * 0.03 * s, 0.035 * s, 0, Math.PI * 2);
                ctx.fill();
            }

            // Helmet dome with a rim of light from above.
            ctx.fillStyle = COLORS.metal;
            ctx.beginPath();
            ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = COLORS.rim;
            ctx.lineWidth = 0.06 * s;
            ctx.beginPath();
            ctx.arc(h.x, h.y, h.r - 0.04 * s, Math.PI * 1.1, Math.PI * 1.75);
            ctx.stroke();

            // Exhaust valve on top and air-hose gooseneck at the back.
            ctx.fillStyle = COLORS.metal;
            ctx.fillRect(h.x + 0.12 * s, h.y - h.r - 0.1 * s, 0.14 * s, 0.14 * s);
            ctx.beginPath();
            ctx.arc(h.x - h.r * 0.85, h.y - h.r * 0.35, 0.12 * s, 0, Math.PI * 2);
            ctx.fill();

            // Side porthole with grille.
            ctx.fillStyle = COLORS.glassDim;
            ctx.beginPath();
            ctx.arc(h.x - 0.2 * s, h.y + 0.02 * s, 0.13 * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = COLORS.metal;
            ctx.lineWidth = 0.035 * s;
            ctx.beginPath();
            ctx.moveTo(h.x - 0.2 * s, h.y - 0.11 * s); ctx.lineTo(h.x - 0.2 * s, h.y + 0.15 * s);
            ctx.moveTo(h.x - 0.33 * s, h.y + 0.02 * s); ctx.lineTo(h.x - 0.07 * s, h.y + 0.02 * s);
            ctx.stroke();

            // Front faceplate: brass ring, lit glass and a glint.
            const fx = h.x + 0.26 * s, fy = h.y + 0.04 * s;
            ctx.fillStyle = COLORS.highlight;
            ctx.beginPath();
            ctx.arc(fx, fy, 0.25 * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = COLORS.glass;
            ctx.beginPath();
            ctx.arc(fx, fy, 0.18 * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.lineWidth = 0.04 * s;
            ctx.beginPath();
            ctx.arc(fx, fy, 0.11 * s, Math.PI * 1.15, Math.PI * 1.55);
            ctx.stroke();

            this.arm(this.time, COLORS.arm, COLORS.metal);

            this.drawLamp(h);
            ctx.restore();
        }
    }

    // Opaque tones so overlapping parts of the diver don't stack into darker patches.
    const COLORS = {
        far: '#092436',
        suit: '#0e3248',
        arm: '#113a53',
        trim: '#071a28',
        metal: '#164560',
        highlight: '#2b6f8f',
        rim: 'rgba(150, 215, 240, 0.45)',
        glass: 'rgba(170, 230, 255, 0.85)',
        glassDim: 'rgba(110, 190, 225, 0.35)'
    };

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
        const oldWidth = width, oldHeight = height;
        width = window.innerWidth;
        height = window.innerHeight;

        // Render at the screen's pixel density (capped) so it stays sharp on phones and HiDPI.
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Smaller diver on small screens.
        diverSize = 22 * ZOOM * Math.min(1, Math.max(0.7, Math.min(width, height) / 800));

        if (width === oldWidth && rockPoints.length) {
            // Height-only change (e.g. a mobile address bar showing/hiding): the sea bed
            // just moves with the bottom edge, so shift it instead of regenerating new plants.
            const dy = height - oldHeight;
            rockPoints.forEach(p => p.y += dy);
            flora.forEach(f => f.y += dy);
        } else {
            generateSeabed();
        }
    }

    function render() {
        ctx.clearRect(0, 0, width, height);
        entities.forEach(e => e.draw());
        flora.forEach(f => f.draw(time));
        diver.draw();
        drawSeabed();
    }

    // Motion is tuned per 60 Hz frame; k scales it by the real time elapsed, so the scene
    // runs at the same speed on 60/120/144 Hz screens. Clamped so a long pause doesn't jump.
    let last = 0;
    function tick(now) {
        const k = last ? Math.min(Math.max((now - last) / (1000 / 60), 0), 3) : 1;
        last = now;
        time += 0.016 * k;
        entities.forEach(e => e.update(k));
        entities = entities.filter(e => !e.dead);
        diver.update(k);
        render();
        frame = requestAnimationFrame(tick);
    }

    resize();
    for (let i = 0; i < 60; i++) entities.push(new Bubble());
    for (let i = 0; i < 45; i++) entities.push(new Fish());
    diver = new Diver();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) diver.x = width * 0.25; // still frame: keep the diver in view
    const onResize = () => { resize(); if (reducedMotion) render(); };
    window.addEventListener('resize', onResize);
    if (reducedMotion) render();
    else frame = requestAnimationFrame(tick); // only rAF timestamps, so frame deltas are consistent

    return {
        stop() {
            cancelAnimationFrame(frame);
            window.removeEventListener('resize', onResize);
        }
    };
}
