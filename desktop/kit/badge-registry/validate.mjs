// SPDX-License-Identifier: GPL-3.0-or-later
const MAX_B64 = 65536;
const ID = /^\d{17,20}$/;
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
// Decode only the header; all images are bounded and raster-only.
function header64(s) {
    const bytes = [];
    let acc = 0, bits = 0;
    for (const c of s.slice(0, 96)) {
        if (c === "=") break;
        acc = (acc << 6) | alphabet.indexOf(c); bits += 6;
        if (bits >= 8) { bits -= 8; bytes.push((acc >>> bits) & 255); }
    }
    return bytes;
}
export function validImage(s) {
    if (typeof s !== "string") return false;
    const m = /^data:image\/(png|gif|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(s);
    if (!m || m[2].length > MAX_B64 || m[2].length % 4) return false;
    const b = header64(m[2]), str = (i, n) => String.fromCharCode(...b.slice(i, i + n));
    const le16 = (i) => b[i] + b[i + 1] * 256;
    const le24 = (i) => le16(i) + b[i + 2] * 65536;
    const be32 = (i) => b[i] * 16777216 + b[i+1] * 65536 + b[i+2] * 256 + b[i+3];
    let w = 0, h = 0;
    if (m[1] === "png" && b.length >= 24 && b.slice(0, 8).join() === "137,80,78,71,13,10,26,10" && str(12,4) === "IHDR") { w = be32(16); h = be32(20); }
    else if (m[1] === "gif" && b.length >= 13 && /^(GIF87a|GIF89a)$/.test(str(0,6))) { w = le16(6); h = le16(8); }
    else if (m[1] === "webp" && b.length >= 30 && str(0,4) === "RIFF" && str(8,4) === "WEBP") {
        if (str(12,4) === "VP8X") { w = 1+le24(24); h = 1+le24(27); }
        else if (str(12,4) === "VP8 " && b[23] === 157 && b[24] === 1 && b[25] === 42) { w = le16(26)&16383; h = le16(28)&16383; }
        else if (str(12,4) === "VP8L" && b[20] === 47) { w = 1+b[21]+((b[22]&63)<<8); h = 1+(b[22]>>6)+(b[23]<<2)+((b[24]&15)<<10); }
    }
    return Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0 && w <= 128 && h <= 128;
}
