// Engrave each volume directly onto its own texture so names never leave this device.
export const hides = { black: "#302a29", navy: "#183955", red: "#772129", green: "#174638", tan: "#9b5226" };
export const threads = { claret: "#b63a32", honey: "#efb64e", sage: "#77937a", blue: "#5384af" };
export function surface(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  return c;
}
function line(ctx, x, y, a, b) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(a, b);
  ctx.stroke();
}
function jewel(c, x, y, r) {
  c.beginPath();
  c.moveTo(x, y - r * 1.55);
  c.lineTo(x + r * 0.72, y);
  c.lineTo(x, y + r * 1.55);
  c.lineTo(x - r * 0.72, y);
  c.fill();
}
function circle(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
}
function title(c, book, size, max, y) {
  const font = {
    classic: '"Fraunces Variable", Georgia',
    modern: '"DM Sans Variable", sans-serif',
    script: "Mansalva, cursive",
  }[book.lettering];
  c.font = "500 " + size + "px " + font;
  c.textBaseline = "middle";
  c.textAlign = "center";
  const name = book.name || "Joyboy";
  const words = name.split(" ");
  if (c.measureText(name).width > max * 1.28 && words.length > 1 && size > 60) {
    let split = 1;
    for (let i = 2; i < words.length; i++)
      if (
        Math.abs(words.slice(0, i).join(" ").length - name.length / 2) <
        Math.abs(words.slice(0, split).join(" ").length - name.length / 2)
      )
        split = i;
    c.font = "500 66px " + font;
    c.fillText(words.slice(0, split).join(" "), 0, y - 39, max);
    c.fillText(words.slice(split).join(" "), 0, y + 39, max);
  } else c.fillText(name, 0, y, max);
}
export function binding(book, spine = false, hide) {
  return surface(spine ? 160 : 512, 768, (c, w, h) => {
    c.fillStyle = hides[book.cover];
    c.fillRect(0, 0, w, h);
    if (hide) {
      c.globalCompositeOperation = "overlay";
      c.globalAlpha = 0.38;
      c.drawImage(hide, 0, 0, w, h);
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
    }
    const bevel = c.createLinearGradient(0, 0, w, 0);
    for (const [pos, color] of [
      [0, "#000c"],
      [0.025, "#fff2"],
      [0.074, "#0007"],
      [0.09, "#fff1"],
      [0.28, "#fff0"],
      [0.95, "#0002"],
      [1, "#000a"],
    ])
      bevel.addColorStop(pos, color);
    c.fillStyle = bevel;
    c.fillRect(0, 0, w, h);
    const gold = c.createLinearGradient(0, 0, w, h);
    ["#e1a450", "#ffebae", "#c58a43", "#fff3bd", "#d79539"].forEach((v, i) => gold.addColorStop(i / 4, v));
    c.fillStyle = c.strokeStyle = gold;
    c.lineWidth = 3;
    if (spine) {
      for (const y of [40, 53, 129, 635, 713, 726]) line(c, 4, y, w - 4, y);
      jewel(c, w / 2, 90, 14);
      jewel(c, w / 2, 678, 14);
      c.translate(w / 2, h / 2);
      c.rotate(-Math.PI / 2);
      title(c, book, 56, 465, 0);
      return;
    }
    c.translate(14, 0);
    for (const n of [27, 38]) {
      c.lineWidth = n === 27 ? 4 : 2;
      c.strokeRect(n + 26, n, 432 - 2 * (n - 27), 768 - 2 * n);
    }
    c.translate(242, 0);
    for (const x of [-190, 190])
      for (const y of [54, 714]) {
        jewel(c, x, y, 11);
        line(c, x, y, x * 0.78, y);
        line(c, x, y, x, y + (y < 300 ? 46 : -46));
      }
    // Sunburst, horizon and reflected light.
    c.lineWidth = 3;
    for (let i = 0; i < 37; i++) {
      const a = (Math.PI * i) / 36,
        r = i % 2 ? 99 : i % 3 ? 121 : 139;
      line(c, Math.cos(a) * 67, 294 - Math.sin(a) * 67, Math.cos(a) * r, 294 - Math.sin(a) * r);
    }
    c.beginPath();
    c.arc(0, 294, 55, Math.PI, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 7; i++) {
      const r = 128 / (1 + i * 0.58);
      line(c, -r, 294 + i * 9, r, 294 + i * 9);
    }
    jewel(c, 0, 117, 9);
    jewel(c, -103, 174, 6);
    jewel(c, 103, 174, 6);
    c.shadowColor = "#170600";
    c.shadowOffsetY = 3;
    c.shadowBlur = 2;
    c.fillStyle = "#ffe7aa";
    title(c, book, 92, 361, 483);
    c.shadowBlur = c.shadowOffsetY = 0;
    for (const x of [-1, 1]) {
      line(c, 15 * x, 609, 101 * x, 609);
      jewel(c, x * 113, 609, 5);
    }
    jewel(c, 0, 609, 9);
  });
}
export function clockFace() {
  return surface(384, 384, (c) => {
    c.translate(192, 192);
    c.fillStyle = "#f0d7a1";
    c.fillRect(-192, -192, 384, 384);
    c.fillStyle = c.strokeStyle = "#28170f";
    c.lineWidth = 4;
    circle(c, 0, 0, 176);
    circle(c, 0, 0, 152);
    for (let i = 0; i < 60; i++) {
      line(c, 0, -171, 0, i % 5 ? -162 : -151);
      c.rotate(Math.PI / 30);
    }
    c.font = "bold 31px Georgia";
    c.textBaseline = "middle";
    c.textAlign = "center";
    "XII I II III IV V VI VII VIII IX X XI"
      .split(" ")
      .forEach((s, i) =>
        c.fillText(s, 125 * Math.sin((i * Math.PI) / 6), -125 * Math.cos((i * Math.PI) / 6)),
      );
    c.lineWidth = 12;
    line(c, 0, 0, -74, -45);
    c.lineWidth = 7;
    line(c, 0, 0, 99, -60);
    circle(c, 0, 0, 10);
  });
}
