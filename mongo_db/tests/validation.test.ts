import assert from "node:assert/strict";
import test from "node:test";
import {
  escapeRegex,
  isColor,
  isFont,
  validateSearchPhrase,
  validateTaskText,
  validateTitle,
} from "../lib/validation.ts";

test("list titles must be present and stay within the limit", () => {
  assert.equal(validateTitle("  Study plan  "), null);
  assert.match(validateTitle("  ") ?? "", /required/);
  assert.match(validateTitle("x".repeat(101)) ?? "", /100 characters/);
});

test("task text is trimmed for validation and length limited", () => {
  assert.equal(validateTaskText(" Read a chapter "), null);
  assert.match(validateTaskText("  ") ?? "", /required/);
  assert.match(validateTaskText("x".repeat(501)) ?? "", /500 characters/);
});

test("search phrases are required and length limited", () => {
  assert.equal(validateSearchPhrase("tasks for school"), null);
  assert.match(validateSearchPhrase(" ") ?? "", /search phrase/);
  assert.match(validateSearchPhrase("x".repeat(201)) ?? "", /200 characters/);
});

test("appearance choices only allow supported options", () => {
  assert.equal(isFont("serif"), true);
  assert.equal(isFont("comic-sans"), false);
  assert.equal(isColor("ocean"), true);
  assert.equal(isColor("red"), false);
});

test("regex escaping treats user search text literally", () => {
  assert.equal(escapeRegex("todo (today)?"), "todo \\(today\\)\\?");
});
