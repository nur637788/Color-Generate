
/* Utility: parse color (hex / rgb / rgba), convert between hex <-> rgb <-> hsl, generate 20 variations by changing lightness */
function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

/* HEX <-> RGB */
function hexToRgb(hex) {
    if (!hex) return null;
    hex = hex.trim().replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    if (hex.length !== 6) return null;
    const bigint = parseInt(hex, 16);
    return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255, a: 1 };
}
function rgbToHex(r, g, b) {
    const toHex = v => (v < 16 ? '0' : '') + v.toString(16);
    return '#' + toHex(r) + toHex(g) + toHex(b);
}

/* RGB string parser */
function parseRgbString(s) {
    s = s.trim();
    const m = s.match(/^rgba?\((.*)\)$/i);
    if (!m) return null;
    const parts = m[1].split(',').map(p => p.trim());
    if (parts.length < 3) return null;
    const r = parseFloat(parts[0]); const g = parseFloat(parts[1]); const b = parseFloat(parts[2]);
    const a = parts.length >= 4 ? parseFloat(parts[3]) : 1;
    if ([r, g, b].some(x => isNaN(x))) return null;
    return { r: clamp(Math.round(r), 0, 255), g: clamp(Math.round(g), 0, 255), b: clamp(Math.round(b), 0, 255), a: clamp(isNaN(a) ? 1 : a, 0, 1) };
}

/* RGB <-> HSL */
function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max === min) { h = s = 0; } else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}
function hslToRgb(h, s, l) {
    h = (h % 360 + 360) % 360;
    h /= 360; s /= 100; l /= 100;
    let r, g, b;
    if (s === 0) { r = g = b = l; } else {
        const hue2rgb = (p, q, t) => {
            if (t < 0) t += 1; if (t > 1) t -= 1;
            if (t < 1 / 6) return p + (q - p) * 6 * t;
            if (t < 1 / 2) return q;
            if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
            return p;
        }
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1 / 3);
        g = hue2rgb(p, q, h);
        b = hue2rgb(p, q, h - 1 / 3);
    }
    return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
}

/* parse generic color input */
function parseColorInput(input) {
    if (!input) return null;
    input = input.trim();
    // hex
    if (input[0] === '#') {
        const rgb = hexToRgb(input);
        if (!rgb) return null;
        return { r: rgb.r, g: rgb.g, b: rgb.b, a: rgb.a };
    }
    // rgb/rgba
    if (/^rgba?\(/i.test(input)) {
        const rgb = parseRgbString(input);
        return rgb;
    }
    // fallback: try to create a temp element and read computed style (supports named colors)
    const d = document.createElement('div');
    d.style.color = input;
    document.body.appendChild(d);
    const cs = getComputedStyle(d).color;
    document.body.removeChild(d);
    const parsed = parseRgbString(cs);
    return parsed;
}

/* formatters */
function toHexString({ r, g, b }) { return rgbToHex(r, g, b); }
function toRgbString({ r, g, b }) { return `rgb(${r}, ${g}, ${b})`; }
function toRgbaString({ r, g, b, a }) { return `rgba(${r}, ${g}, ${b}, ${typeof a === 'number' ? a : 1})`; }

/* generate 20 variations by varying lightness from 5% to 95% */
function generateVariations(rgbObj, count = 20) {
    const hsl = rgbToHsl(rgbObj.r, rgbObj.g, rgbObj.b);
    const out = [];
    for (let i = 0; i < count; i++) {
        const L = Math.round(5 + (90 * (i / (count - 1)))); // 5..95
        const newRgb = hslToRgb(hsl.h, hsl.s, L);
        out.push({ r: newRgb.r, g: newRgb.g, b: newRgb.b, a: rgbObj.a ?? 1, hsl: { h: hsl.h, s: hsl.s, l: L } });
    }
    return out;
}

/* UI rendering */
const grid = document.getElementById('grid');
const input = document.getElementById('colorInput');
const generateBtn = document.getElementById('generateBtn');
const randomBtn = document.getElementById('randomBtn');
const copyAllBtn = document.getElementById('copyAllBtn');

function showPaletteFromInput() {
    const val = input.value.trim();
    const parsed = parseColorInput(val);
    if (!parsed) { alert('Invalid color. Use hex (#abc or #aabbcc) or rgb(...) or standard color names.'); return; }
    const items = generateVariations(parsed, 20);
    renderGrid(items, parsed);
}

function renderGrid(items, baseParsed) {
    grid.innerHTML = '';
    items.forEach(it => {
        const hex = toHexString(it);
        const rgb = toRgbString(it);
        const rgba = toRgbaString(it);
        const card = document.createElement('div');
        card.className = 'color-card';
        card.style.background = hex;
        // text color based on luminance
        const luminance = (0.299 * it.r + 0.587 * it.g + 0.114 * it.b) / 255;
        const textColor = luminance > 0.6 ? '#111' : '#fff';
        card.style.color = textColor;

        const copied = document.createElement('div');
        copied.className = 'copied-badge';
        copied.textContent = 'Copied!';
        card.appendChild(copied);

        const top = document.createElement('div');
        top.style.display = 'flex';
        top.style.justifyContent = 'space-between';
        top.style.alignItems = 'center';
        top.innerHTML = `<div style="font-weight:700">${it.hsl.l}%</div><div class="small">${it.hsl.h}°</div>`;
        card.appendChild(top);

        const info = document.createElement('div');
        info.className = 'color-info';
        info.style.marginTop = '8px';
        info.innerHTML = `<div style="font-weight:600">${hex}</div><div class="small">${rgb}</div><div class="small">${rgba}</div>`;
        card.appendChild(info);

        card.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(hex);
                copied.classList.add('show');
                setTimeout(() => copied.classList.remove('show'), 900);
            } catch (e) {
                alert('Clipboard not available. Try copying manually: ' + hex);
            }
        });

        grid.appendChild(card);
    });
}

/* helpers */
function randomHex() {
    const r = Math.floor(Math.random() * 256);
    const g = Math.floor(Math.random() * 256);
    const b = Math.floor(Math.random() * 256);
    return rgbToHex(r, g, b);
}

generateBtn.addEventListener('click', showPaletteFromInput);
randomBtn.addEventListener('click', () => {
    input.value = randomHex();
    showPaletteFromInput();
});
copyAllBtn.addEventListener('click', async () => {
    // gather current hexes
    const hexes = Array.from(grid.children).map(card => {
        const t = card.querySelector('.color-info > div');
        return t ? t.textContent.trim() : null;
    }).filter(Boolean);
    if (hexes.length === 0) return alert('No colors to copy. Generate first.');
    const all = hexes.join(', ');
    try {
        await navigator.clipboard.writeText(all);
        alert('All HEX copied to clipboard.');
    } catch (e) {
        prompt('Copy failed — here are the HEX codes (select+copy):', all);
    }
});

/* init with default */
window.addEventListener('load', () => { showPaletteFromInput(); });
