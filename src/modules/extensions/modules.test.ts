import { afterEach, describe, expect, it, vi } from "vitest";
import clock from "../../../examples/modules/clock.json";
import github from "../../../examples/modules/github.json";
import npm from "../../../examples/modules/npm.json";
import { install, MAX_BYTES, MAX_MODULES, parseLibrary, parseManifest, validate } from "./manifest";
import { createModule, type Reading } from "./runtime";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("declarative modules", () => {
  it.each([clock, github, npm])("round trips $id", example => {
    const item = parseManifest(JSON.stringify(example));
    expect(parseLibrary(JSON.stringify(install([], item)))).toEqual([example]);
  });

  it.each([
    { version: 2 }, { id: "../x" }, { name: "<iframe>" }, { name: "x\u202Etxt" },
    { permissions: [] }, { permissions: ["time.read"] }, { permissions: ["github.release","ipc"] },
    { script: "alert(1)" }, { expanded: { ...github.expanded, onClick: "invoke" } },
    { expanded: { source: "constructor", target: "x" } },
    ...["https://example.com", "org/..", "a/b?c", "a/b#c", "a/b%2fc", "a/b/c", "a/b\n"].map(target =>
      ({ expanded: { source: "github", target } })),
  ])("rejects unsafe or invalid fields %j", change => {
    const data = { ...github, ...change };
    expect(() => validate(data)).toThrow();
    expect(() => parseLibrary(JSON.stringify([data]))).toThrow();
  });

  it("fails closed on malformed, oversized or conflicting modules", () => {
    expect(() => parseManifest("{")).toThrow();
    expect(() => parseManifest(" ".repeat(MAX_BYTES) + JSON.stringify(clock))).toThrow();
    expect(() => parseManifest(JSON.stringify(clock).replace("{", '{"__proto__":{},'))).toThrow();
    expect(() => validate({ ...clock, expanded: { source: "clock", target: "Unknown/Zone" } })).toThrow();
    expect(() => validate({ ...npm, expanded: { source: "npm", target: "../react" } })).toThrow();
    const saved = [validate(clock)];
    expect(() => install(saved, validate(clock))).toThrow(/already/);
    expect(saved).toEqual([clock]);
    expect(() => parseLibrary(JSON.stringify([clock, clock]))).toThrow();
    expect(() => install(Array(MAX_MODULES).fill(validate(npm)), validate(clock))).toThrow();
  });
});

function mount(example: typeof clock) {
  let handler: (() => void) | undefined;
  const publish = vi.fn<(value: Reading) => void>();
  const module = createModule(validate(example));
  const stop = module.subscribe({
    publish,
    onCheck(fn) { handler = fn; return () => { handler = undefined; }; },
  });
  return { check: () => handler?.(), stop, publish };
}

it("updates the clock on the minute and removes its timer", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-01T10:24:59Z"));
  const { publish, stop } = mount(clock);
  expect(publish).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(1000);
  expect(publish).toHaveBeenCalledTimes(2);
  expect(publish.mock.calls[1][0].text).not.toEqual(publish.mock.calls[0][0].text);
  stop();
  expect(vi.getTimerCount()).toBe(0);
});

it.each([
  [github, "https://api.github.com/repos/MrWinRock/topglint/releases/latest", "v2"],
  [npm, "https://registry.npmjs.org/react/latest", "1.2.3"],
] as const)("requests only the approved endpoint on demand", async (example, url, text) => {
  const request = vi.fn(async () => Response.json({ tag_name: "v2", version: "1.2.3" }));
  vi.stubGlobal("fetch", request);
  const { check, stop, publish } = mount(example);
  expect(request).not.toHaveBeenCalled();
  await Promise.all([check(), check()]);
  expect(request).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledWith(url, expect.objectContaining({
    credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
  }));
  expect(publish).toHaveBeenLastCalledWith({status:"ready", text});
  stop();
  check();
  expect(request).toHaveBeenCalledOnce();
});

it("handles service errors, bad payloads, size limits and retry", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(new Response(null, {status: 403}))
    .mockResolvedValueOnce(Response.json({ version: 123 }))
    .mockResolvedValueOnce(Response.json({ version:"x", padding:"x".repeat(262144) }))
    .mockResolvedValueOnce(Response.json({ version:"2.0" })));
  const { check, stop, publish } = mount(npm);
  for (const status of ["error","error","error","ready"]) {
    await check();
    expect(publish).toHaveBeenLastCalledWith(expect.objectContaining({status}));
  }
  stop();
});

it.each([true,false])("aborts on teardown or timeout, teardown=%s", async teardown => {
  vi.useFakeTimers();
  let signal: AbortSignal | undefined;
  vi.stubGlobal("fetch", (_: string, options: RequestInit) => new Promise((_resolve, reject) => {
    signal = options.signal!;
    signal.addEventListener("abort", () => reject(new Error()));
  }));
  const { check, stop, publish } = mount(github);
  const work = check();
  if (teardown) stop();
  else vi.advanceTimersByTime(10000);
  await work;
  expect(signal?.aborted).toBe(true);
  expect(publish).toHaveBeenCalledTimes(teardown ? 1 : 2);
  expect(vi.getTimerCount()).toBe(0);
  if (!teardown) stop();
});
