import assert from "node:assert/strict";
import test from "node:test";
import { instructions, masks, flags } from "./assets/opcodes.js";
import { createInstructionSearch } from "./search-instructions.js";
import { sortInstructions } from "./sort-instructions.js";

const search = createInstructionSearch(instructions, masks, flags);
const opcodes = (query) => search(query).map((row) => row.split(",")[0]);

test("empty queries preserve the default order and keyword search ignores whitespace and case", () => {
    for (const query of ["", "  \t\n", "-"]) assert.deepEqual(search(query), instructions);
    assert.deepEqual(search("MOV\tC"), search("mov c"));
    assert.equal(search("-undocumented").length, 244);
    assert.equal(search("undocumented branching").length, 5);
    assert.deepEqual(opcodes("inx -23"), ["03", "13", "33"]);
});

test("assembly queries respect operand order and comma spacing", () => {
    for (const query of ["mov b,c", "MOV B, C", "mov\tb , c"]) assert.deepEqual(opcodes(query), ["41"]);
    assert.deepEqual(opcodes("mov c,b"), ["48"]);
    assert.deepEqual(opcodes("mvi a,data8"), ["3E"]);
    assert.deepEqual(opcodes("lxi sp,data16"), ["31"]);
    assert.deepEqual(opcodes("mov b,"), []);
});

test("field filters avoid cross-field and substring matches", () => {
    assert.equal(search("mnemonic:mov arg:a").length, 15);
    assert.ok(search("mnemonic:mov arg:a").every((row) => row.split(",")[2].split("|").includes("A")));
    assert.equal(search("mnemonic:mov -arg:m").length, 49);
    assert.deepEqual(opcodes("mnemonic:mov arg1:b arg2:c"), ["41"]);
    assert.deepEqual(opcodes("mnemonic:ret"), ["C9"]);
    assert.deepEqual(opcodes("mnemonic:ret?"), ["D9"]);
    assert.equal(search("tag:undocumented tag:branching").length, 5);
    assert.equal(search("tag:doc").length, 0);
    assert.ok(search("tag:branching -tag:undocumented").every((row) => !row.includes("undocumented")));
});

test("opcode representations are numeric and scoped", () => {
    for (const query of ["opcode:80", "opcode:0x80", "0x80", "dec:128", "bin:10000000", "0b10000000"]) {
        assert.deepEqual(opcodes(query), ["80"]);
    }
    assert.deepEqual(opcodes("opcode:a"), ["0A"]);
    assert.deepEqual(opcodes("dec:010"), ["0A"]);
    for (const query of ["opcode:100", "opcode:gg", "dec:256", "dec:12x", "bin:102", "bin:111111111"]) {
        assert.deepEqual(opcodes(query), []);
    }
});

test("cycles match complete counts and either conditional branch", () => {
    const tens = search("cycles:10");
    assert.ok(tens.length > 0);
    assert.ok(tens.every((row) => row.split(",")[4] === "10"));
    assert.equal(search("cycles:11/17").length, 8);
    assert.ok(opcodes("cycles:11").includes("C0"));
    assert.ok(opcodes("cycles:11").includes("C4"));
    assert.ok(!opcodes("cycles:1").length);
});

test("displayed masks and affected flags are searchable", () => {
    assert.equal(search("mask:10ooorrr").length, 64);
    assert.equal(search("10ooorrr").length, 64);
    assert.deepEqual(opcodes("mnemonic:inr flags:z -flags:c"), ["04", "0C", "14", "1C", "24", "2C", "34", "3C"]);
    assert.deepEqual(opcodes("mnemonic:inr flags:c"), []);
    assert.deepEqual(opcodes("flags:-"), []);
});

test("invalid queries are safe and filtering preserves sorting and source data", () => {
    for (const query of ["nonsense", "arg:", "unknown:a", "[", "*"]) assert.deepEqual(search(query), []);
    const original = [...instructions];
    const filtered = search("tag:stack");
    assert.deepEqual(sortInstructions(filtered, "opcode", 1), [...filtered].sort());
    assert.deepEqual(sortInstructions(filtered, null, 1), filtered);
    assert.deepEqual(instructions, original);
});
