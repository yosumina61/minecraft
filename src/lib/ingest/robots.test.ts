import { describe, expect, it } from "vitest";
import { isAllowed, parseRobots } from "./robots";

const UA = "TDRNaviBot/0.1";

describe("parseRobots / isAllowed", () => {
  it("Disallow に一致するパスを拒否する", () => {
    const robots = parseRobots(`
User-agent: *
Disallow: /private/
`);
    expect(isAllowed(robots, UA, "/private/page")).toBe(false);
    expect(isAllowed(robots, UA, "/merchandise/")).toBe(true);
  });

  it("ルールがなければ許可する", () => {
    expect(isAllowed(parseRobots(""), UA, "/anything")).toBe(true);
  });

  it("Disallow: / は全体を拒否する", () => {
    const robots = parseRobots("User-agent: *\nDisallow: /");
    expect(isAllowed(robots, UA, "/merchandise/")).toBe(false);
  });

  it("空の Disallow は「拒否なし」を意味する", () => {
    const robots = parseRobots("User-agent: *\nDisallow:");
    expect(isAllowed(robots, UA, "/merchandise/")).toBe(true);
  });

  it("より長く一致したパターンが勝つ", () => {
    const robots = parseRobots(`
User-agent: *
Disallow: /merchandise/
Allow: /merchandise/list/
`);
    expect(isAllowed(robots, UA, "/merchandise/item/1")).toBe(false);
    expect(isAllowed(robots, UA, "/merchandise/list/1")).toBe(true);
  });

  it("同じ長さなら Allow が勝つ", () => {
    const robots = parseRobots("User-agent: *\nDisallow: /a/\nAllow: /a/");
    expect(isAllowed(robots, UA, "/a/b")).toBe(true);
  });

  it("ワイルドカードと行末固定に対応する", () => {
    const robots = parseRobots(`
User-agent: *
Disallow: /*.pdf$
Disallow: /search/*/print
`);
    expect(isAllowed(robots, UA, "/docs/manual.pdf")).toBe(false);
    expect(isAllowed(robots, UA, "/docs/manual.pdf.html")).toBe(true);
    expect(isAllowed(robots, UA, "/search/abc/print")).toBe(false);
  });

  it("自分のUA向けのグループがあればそちらを優先する", () => {
    const robots = parseRobots(`
User-agent: *
Disallow: /

User-agent: TDRNaviBot
Allow: /merchandise/
Disallow: /private/
`);
    expect(isAllowed(robots, UA, "/merchandise/")).toBe(true);
    expect(isAllowed(robots, UA, "/private/")).toBe(false);
    expect(isAllowed(robots, "OtherBot", "/merchandise/")).toBe(false);
  });

  it("連続する User-agent 行は同じルールを共有する", () => {
    const robots = parseRobots(`
User-agent: BotA
User-agent: BotB
Disallow: /x/
`);
    expect(isAllowed(robots, "BotA", "/x/1")).toBe(false);
    expect(isAllowed(robots, "BotB", "/x/1")).toBe(false);
  });

  it("コメントと空行を無視する", () => {
    const robots = parseRobots(`
# コメント行
User-agent: *   # 全ボット向け
Disallow: /private/   # 非公開
`);
    expect(isAllowed(robots, UA, "/private/x")).toBe(false);
  });
});
