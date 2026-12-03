/**
 * robots.txt の最小限のパーサ。
 *
 * スクレイピングする以上、相手のサイトが拒否しているパスは取りに行かない。
 * User-agent グループを読み、Disallow / Allow を「最長一致が勝つ」標準的な規則で評価する。
 * （Crawl-delay や Sitemap は取得判定に関係しないので無視する）
 */

export interface RobotsRule {
  type: "allow" | "disallow";
  path: string;
}

export interface RobotsRules {
  /** User-agent ごとのルール。キーは小文字。"*" は既定グループ */
  groups: Map<string, RobotsRule[]>;
}

export function parseRobots(text: string): RobotsRules {
  const groups = new Map<string, RobotsRule[]>();
  // 連続する User-agent 行は同じルール群を共有する
  let currentAgents: string[] = [];
  let expectingRules = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split("#")[0].trim();
    if (!line) continue;

    const separator = line.indexOf(":");
    if (separator === -1) continue;
    const field = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();

    if (field === "user-agent") {
      if (expectingRules) {
        currentAgents = [];
        expectingRules = false;
      }
      currentAgents.push(value.toLowerCase());
      if (!groups.has(value.toLowerCase())) groups.set(value.toLowerCase(), []);
      continue;
    }

    if (field !== "allow" && field !== "disallow") continue;
    expectingRules = true;
    for (const agent of currentAgents) {
      groups.get(agent)?.push({ type: field, path: value });
    }
  }

  return { groups };
}

/** そのUAに適用されるルール群を選ぶ（完全一致 → 前方一致 → "*" の順） */
function rulesFor(robots: RobotsRules, userAgent: string): RobotsRule[] {
  const ua = userAgent.toLowerCase();
  const exact = robots.groups.get(ua);
  if (exact) return exact;

  for (const [agent, rules] of robots.groups) {
    if (agent !== "*" && ua.includes(agent)) return rules;
  }
  return robots.groups.get("*") ?? [];
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** robots.txt のパスパターン（* は任意文字列、末尾の $ は行末固定）が path に一致するか */
function matches(pattern: string, path: string): boolean {
  if (pattern === "") return false;
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const source = body.split("*").map(escapeRegex).join(".*");
  return new RegExp(`^${source}${anchored ? "$" : ""}`).test(path);
}

/** 一致した中で最も長いパターンが勝つ。同じ長さなら Allow が勝つ。 */
export function isAllowed(robots: RobotsRules, userAgent: string, path: string): boolean {
  const rules = rulesFor(robots, userAgent);
  let best: RobotsRule | null = null;

  for (const rule of rules) {
    if (!matches(rule.path, path)) continue;
    if (
      !best ||
      rule.path.length > best.path.length ||
      (rule.path.length === best.path.length && rule.type === "allow")
    ) {
      best = rule;
    }
  }

  // ルールがない、または Disallow に当たらなければ許可
  return best ? best.type === "allow" : true;
}

/** robots.txt を取得する。取得できない場合は「ルールなし」として扱う。 */
export async function fetchRobots(origin: string, userAgent: string): Promise<RobotsRules> {
  try {
    const res = await fetch(new URL("/robots.txt", origin), {
      headers: { "user-agent": userAgent },
    });
    if (!res.ok) return { groups: new Map() };
    return parseRobots(await res.text());
  } catch {
    return { groups: new Map() };
  }
}
