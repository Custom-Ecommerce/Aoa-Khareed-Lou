/**
 * BUG-S16-073: a broken half of an emoji (a lone surrogate) in a typed order number made encodeURIComponent throw, so the shopper got a 500 instead of
 * "we could not find this order". Run: tsx test/odd-characters.check.ts
 */
import assert from "node:assert/strict";
import { urlPart } from "../src/transport/url-part";

assert.equal(urlPart("ORD-ABC/1"), "ORD-ABC%2F1");
assert.equal(urlPart("x\uD800y"), "x%EF%BF%BDy");
assert.equal(urlPart("\uD83D\uDE00"), "%F0%9F%98%80", "a whole emoji is kept");
console.log("odd-characters: ok");
