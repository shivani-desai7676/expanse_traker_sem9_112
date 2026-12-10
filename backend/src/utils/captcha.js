const crypto = require("crypto");

// In-memory store: captchaId -> { text, expires }
const store = new Map();
const TTL_MS = 2 * 60 * 1000; // captcha valid for 2 minutes
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I confusion

const rand = (min, max) => crypto.randomInt(min, max + 1);

const cleanup = () => {
  const now = Date.now();
  for (const [id, entry] of store) {
    if (entry.expires < now) store.delete(id);
  }
};

const renderSvg = (text) => {
  const w = 160;
  const h = 50;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
  svg += `<rect width="100%" height="100%" fill="#edf4ff"/>`;

  // noise lines
  for (let i = 0; i < 6; i++) {
    svg += `<line x1="${rand(0, w)}" y1="${rand(0, h)}" x2="${rand(0, w)}" y2="${rand(0, h)}" stroke="#9db8e6" stroke-width="1.5"/>`;
  }

  // characters
  text.split("").forEach((ch, i) => {
    const x = 18 + i * 26;
    const y = rand(32, 40);
    const rotate = rand(-20, 20);
    svg += `<text x="${x}" y="${y}" font-size="28" font-weight="700" font-family="Arial,sans-serif" fill="#2f66b9" transform="rotate(${rotate} ${x} ${y})">${ch}</text>`;
  });

  return svg + "</svg>";
};

const createCaptcha = () => {
  cleanup();
  let text = "";
  for (let i = 0; i < 5; i++) text += CHARS[crypto.randomInt(CHARS.length)];

  const id = crypto.randomUUID();
  store.set(id, { text, expires: Date.now() + TTL_MS });

  return { id, svg: renderSvg(text) };
};

// One-time use: the captcha is deleted whether the answer is right or wrong
const verifyCaptcha = (id, input) => {
  const entry = store.get(id);
  store.delete(id);

  if (!entry || entry.expires < Date.now()) return false;
  return String(input || "").trim().toUpperCase() === entry.text;
};

module.exports = { createCaptcha, verifyCaptcha };
