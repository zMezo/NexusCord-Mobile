// SPDX-License-Identifier: GPL-3.0-or-later
// Native chat headers expose a single image slot. Compose the actual role PNG first.
import UPNG from "upng-js";
import { fromBase64, toBase64, type IconsImage } from "./icons";

type Combined = IconsImage & { label: string };
const cache = new Map<string, Combined | null>();
const pending = new Set<string>();

function decode(bytes: Uint8Array) {
    if (bytes.length < 24 || bytes.length > 65536 ||
        bytes[0] !== 137 || bytes[1] !== 80 || bytes[2] !== 78 || bytes[3] !== 71) throw Error("Unsupported role image");
    const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const w = header.getUint32(16), h = header.getUint32(20);
    if (!w || !h || w > 256 || h > 256) throw Error("Oversize role image");
    const image = UPNG.decode(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    return { width: image.width, height: image.height, rgba: new Uint8Array(UPNG.toRGBA8(image)[0]) };
}

export function composeRole(roleBytes: Uint8Array, icons: Combined, label: string): Combined {
    const role = decode(roleBytes);
    const platform = decode(fromBase64(icons.uri.split(",")[1]));
    const height = 32, gap = 6, roleWidth = 32;
    const platformWidth = Math.max(1, Math.min(44, Math.round(height * platform.width / platform.height)));
    const width = roleWidth + gap + platformWidth;
    const pixels = new Uint8Array(width * height * 4);
    function draw(image: ReturnType<typeof decode>, left: number, boxWidth: number) {
        const scale = Math.min(boxWidth / image.width, height / image.height);
        const w = Math.max(1, Math.round(image.width * scale)), h = Math.max(1, Math.round(image.height * scale));
        const x0 = left + Math.floor((boxWidth - w) / 2), y0 = Math.floor((height - h) / 2);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const src = (Math.min(image.height - 1, Math.floor(y * image.height / h)) * image.width + Math.min(image.width - 1, Math.floor(x * image.width / w))) * 4;
            pixels.set(image.rgba.subarray(src, src + 4), ((y0 + y) * width + x0 + x) * 4);
        }
    }
    draw(role, 0, roleWidth);
    draw(platform, roleWidth + gap, platformWidth);
    return { width, height, label, uri: "data:image/png;base64," + toBase64(new Uint8Array(UPNG.encode([pixels.buffer], width, height, 0))) };
}

export function roleThenPlatforms(role: any, icons: Combined): Combined | null {
    const source = typeof role?.source === "string" ? role.source : role?.source?.uri;
    if (typeof source !== "string") return null;
    const data = source.startsWith("data:image/png;base64,");
    // Only fetch ordinary public Discord role/emoji artwork, never arbitrary URLs.
    const remote = /^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/(?:role-icons|emojis)\/[0-9]+(?:\/[a-zA-Z0-9_]+)?\.(?:png|webp|gif|jpg|jpeg)(?:\?[^#]*)?$/.test(source);
    if (!data && !remote) return null;
    if (data && source.length > 90000) return null;
    const label = [role.alt || role.name, icons.label].filter(Boolean).join(", ");
    const key = source + "|" + icons.uri + "|" + label;
    if (cache.has(key)) return cache.get(key) ?? null;
    if (pending.has(key) || pending.size >= 8) return null;
    pending.add(key);
    void (async () => {
        try {
            let bytes: Uint8Array;
            if (data) bytes = fromBase64(source.split(",")[1]);
            else {
                const url = source.split("?")[0].replace(/\.(?:webp|gif|jpg|jpeg)$/, ".png") + "?size=32";
                const response = await fetch(url);
                if (!response.ok) throw Error("Role image unavailable");
                bytes = new Uint8Array(await response.arrayBuffer());
            }
            const image = composeRole(bytes, icons, label);
            if (cache.size >= 256) cache.delete(cache.keys().next().value!);
            cache.set(key, image);
        } catch {
            // Never hide the original role image if composition fails.
            if (cache.size >= 256) cache.delete(cache.keys().next().value!);
            cache.set(key, null);
        } finally { pending.delete(key); }
    })();
    // Native rows are synchronous; keep the original role until the combined image is cached.
    return null;
}
