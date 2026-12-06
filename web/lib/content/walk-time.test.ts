// Run: node --test lib/content/walk-time.test.ts   (Node 22.18+, from web/)

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { Scene, Walk } from "../walk/types.ts";
import { loadLessons } from "./load.ts";
import {
  classicWalkTime, countWords, minutesLeft, roundMinutes, sceneSeconds, stepSeconds, walkTime,
} from "./walk-time.ts";

const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");
const scene = (kind: Scene["kind"], reveals: Scene["reveals"]): Scene =>
  ({ id: `s-${kind}`, kind, title: "t", stage: { kind: "elements", items: [] }, reveals });

describe("walk-time", () => {
  it("counts visible words only", () => {
    assert.equal(countWords("A **token** is ==one== `id` <b>unit</b>."), 6);
    assert.equal(countWords("<div class=\"x\">&nbsp;→ ε</div>"), 1);
    assert.equal(countWords("  "), 0);
  });

  it("times a v2 scene: 130 wpm, 1.5 s per animated reveal, check and try bonuses", () => {
    const plain = scene("build", [{ text: words(130) }, { text: words(65), moves: [{ do: "appear", ids: ["a"] }] }]);
    assert.equal(sceneSeconds(plain), 60 + 30 + 1.5);
    assert.equal(sceneSeconds(scene("check", [{ text: words(13) }])), 6 + 60);
    assert.equal(sceneSeconds(scene("try", [{ text: "", moves: [] }])), 120);
  });

  it("times a classic step: caption and board at 130 wpm plus 45 s per predict", () => {
    assert.equal(stepSeconds({ caption: words(65), board: `<p>${words(65)}</p>` }), 60);
    assert.equal(stepSeconds({ caption: "", board: "", predict: { prompt: "p", explain: "e" } }), 45);
  });

  it("rounds to the nearest 5 minutes, at least 5", () => {
    assert.equal(roundMinutes(0), 5);
    assert.equal(roundMinutes(7 * 60), 5);
    assert.equal(roundMinutes(8 * 60), 10);
    assert.equal(roundMinutes(44 * 60), 45);
    assert.equal(minutesLeft([600, 600, 600], 1), 20);
    assert.equal(minutesLeft([600, 600], 2), 0);
  });

  it("totals a walk and keeps per-part seconds for time left", () => {
    const walk: Walk = {
      version: 2, title: "w", glossary: {},
      concepts: [{ id: "c", title: "C", examLine: "", scenes: [scene("try", []), scene("check", [])] }],
    };
    const t = walkTime(walk);
    assert.deepEqual(t.parts, [120, 60]);
    assert.equal(t.minutes, 5);
    assert.equal(classicWalkTime([]).minutes, 5);
  });

  it("gives every real lesson an estimate", () => {
    const lessons = loadLessons();
    assert.ok(lessons.length > 0);
    for (const l of lessons) {
      assert.ok(l.walkTime.minutes >= 5 && l.walkTime.minutes % 5 === 0, `${l.topic}: ${l.walkTime.minutes}`);
      assert.equal(l.walkTime.parts.length, l.walk ? l.walk.concepts.reduce((n, c) => n + c.scenes.length, 0) : l.steps.length);
    }
  });
});
