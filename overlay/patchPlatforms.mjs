// SPDX-License-Identifier: GPL-3.0-or-later
// Apply to the publisher's checked-out PlatformIndicators, keeping its settings and icons.
export function patchPlatforms(source) {
    let s = source.replaceAll("\r\n", "\n");
    function replace(from, to) {
        if (!s.includes(from)) throw Error("PlatformIndicators upstream changed near " + from.slice(0, 55));
        s = s.replace(from, () => to);
    }
    replace("Someone with a role icon of their\n * own keeps it.", "Server role icons are preserved and composited before platform icons.");
    replace('import { type IconsImage, iconsImage, type Platform } from "./icons";', 'import { type IconsImage, iconsImage, type Platform } from "./icons";\nimport { roleThenPlatforms } from "./roleIconComposite";');
    replace("const author = args?.message?.author;", `const raw = args?.message;
                const authorId = raw?.author?.id ?? raw?.authorId ?? message?.author?.id ?? message?.authorId;
                const author = raw?.author ?? message?.author ?? (authorId && getStore("UserStore")?.getUser?.(authorId));`);
    replace("!author?.id || author.bot", "!authorId || author?.bot || raw?.webhookId || raw?.webhook_id");
    replace(`// Discord's role icon, where the person has one, stays
                if (message.roleIcon) return;
                const icons = imageFor(cachedKey(author.id));`, `const originalRole = message.roleIcon;
                const platforms = imageFor(cachedKey(authorId));
                if (!platforms) return;
                const icons = originalRole ? roleThenPlatforms(originalRole, platforms) : platforms;`);
    replace("                    source: icons.uri,", "                    ...originalRole,\n                    source: icons.uri,");
    replace("Math.min(MAX_ROW_SIZE, Math.round(ICON_SIZE * icons.width / icons.height))", "Math.min(originalRole ? 42 : MAX_ROW_SIZE, Math.round(ICON_SIZE * icons.width / icons.height))");
    replace('for (const row of findByTypeNameAll("UserRow")) {', `const rows = new Set(["UserRow", "GuildMemberRow", "MemberListItem", "MemberRow", "GuildMemberListItem"]
            .flatMap(name => findByTypeNameAll(name) ?? []));
        for (const row of rows) {`);
    const begin = s.indexOf("                    const user = props?.user;");
    const end = s.indexOf("                } catch (e)", begin);
    if (begin < 0 || end < 0) throw Error("Missing PlatformIndicators member hook");
    replace(s.slice(begin, end), `                    if (!store.list) return;
                    const member = props?.member ?? props?.guildMember ?? props?.item?.member;
                    const user = props?.user ?? member?.user ?? props?.item?.user;
                    const id = user?.id ?? props?.userId ?? member?.userId ?? member?.user_id ?? props?.item?.userId;
                    if (!id || user?.bot || getStore("UserStore")?.getUser?.(id)?.bot) return;
                    const result = decorateName(element, id, 0);
                    if (result !== element) return result;
`);
    replace("/** In member lists:", `// Look through shallow layout wrappers without adding icons to status text.
function decorateName(node: any, id: string, depth: number): any {
    if (depth > 4 || !isValidElement(node)) return node;
    const row = node as ReactElement<any>;
    for (const field of ["label", "title", "name"]) {
        const label = row.props[field];
        if (!isValidElement(label)) continue;
        const children = (label.props as any)?.children;
        if (children == null || typeof children === "function") continue;
        const list = Array.isArray(children) ? children : [children];
        if (list.some(child => isValidElement(child) && child.key === LIST_KEY)) return row;
        const icons = <ListIcons key={LIST_KEY} userId={id} />;
        return cloneElement(row, { [field]: cloneElement(label, undefined, ...list, icons) });
    }
    const children = row.props.children;
    const list = Array.isArray(children) ? children : [children];
    for (let i = 0; i < list.length; i++) {
        const child = decorateName(list[i], id, depth + 1);
        if (child === list[i]) continue;
        const next = list.slice();
        next[i] = child;
        return cloneElement(row, { children: Array.isArray(children) ? next : child });
    }
    return row;
}

/** In member lists:`);
    replace("keyCache.set(userId, key);", "if (key) keyCache.set(userId, key);");
    replace("return presence?.getClientStatus?.(userId) ?? presence?.getState?.()?.clientStatuses?.[userId];", `const direct = presence?.getClientStatus?.(userId);
    if (direct && PLATFORMS.some(p => typeof direct[p] === "string")) return direct;
    const statuses = presence?.getState?.()?.clientStatuses;
    return statuses?.[userId] ?? statuses?.get?.(userId) ?? presence?.getClientStatuses?.(userId);`);
    return s;
}
