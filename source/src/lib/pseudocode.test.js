// Runs the pseudocode of every opcode against the i8080-js emulator
// (https://github.com/begoon/i8080-js) on random machine states.
// Set I8080_JS to its i8080.js; by default a sibling checkout is used.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { instructions } from "./assets/opcodes.js";
import { pseudocodeFor, splitComment } from "./pseudocode.js";

const emulatorPath =
    process.env.I8080_JS ?? fileURLToPath(new URL("../../../../i8080-js/i8080.js", import.meta.url));
const TRIALS = 300;

// --- Pseudocode to JavaScript -------------------------------------------------

const expression = (/** @type {string} */ code) =>
    code
        .replace(/\[([^[\]]+)\]/g, "rd($1)")
        .replaceAll("≠", "!=")
        .replaceAll("≤", "<=")
        .replaceAll("≥", ">=")
        .replace(/(?<![<>!=])=(?!=)/g, "==")
        .replace(/\band\b/g, "&&")
        .replace(/\bor\b/g, "||")
        .replace(/\bnot\b/g, "!");

const statement = (/** @type {string} */ code) => {
    code = code.trim();
    let match = /^\[(.+)\] ← (.+)$/.exec(code);
    if (match) return `wr(${expression(match[1])}, ${expression(match[2])});`;
    match = /^(\w+) ← (.+)$/.exec(code);
    if (match) return `${match[1]} = ${expression(match[2])};`;
    return `${expression(code)};`;
};

const statements = (/** @type {string} */ code) =>
    code.split(";").filter((part) => part.trim()).map(statement).join(" ");

const compile = (/** @type {string[]} */ lines) => {
    const body = lines
        .map((line) => splitComment(line)[0].trim())
        .filter(Boolean)
        .map((code) => {
            const match = /^if (.+?) then (.+)$/.exec(code);
            return match ? `if (${expression(match[1])}) { taken = 1; ${statements(match[2])} }` : statements(code);
        })
        .join("\n");
    // `with` gives the pseudocode bare names; Function bodies are sloppy mode.
    return new Function("machine", `with (machine) {\n${body}\n}`);
};

// --- Machine for the pseudocode ----------------------------------------------

const createModel = (memory, io, state) => {
    const fields = {
        ...state,
        t: 0,
        taken: 0,
        rd: (addr) => memory.read(addr & 0xffff),
        wr: (addr, value) => memory.write(addr & 0xffff, value & 0xff),
        hi: (x) => (x >> 8) & 0xff,
        lo: (x) => x & 0xff,
        sign: (x) => (x >> 7) & 1,
        zero: (x) => ((x & 0xff) === 0 ? 1 : 0),
        parity: (x) => {
            let bits = 0;
            for (let v = x & 0xff; v; v >>= 1) bits += v & 1;
            return bits % 2 === 0 ? 1 : 0;
        },
        input: (port) => io.input(port),
        output: (port, value) => io.output(port, value & 0xff),
    };
    const accessors = {
        BC: ["B", "C"],
        DE: ["D", "E"],
        HL: ["H", "L"],
    };
    const flagsByte = () =>
        (fields.S << 7) | (fields.Z << 6) | (fields.AC << 4) | (fields.P << 2) | 0x02 | fields.CY;
    const get = (name) => {
        if (accessors[name]) return (fields[accessors[name][0]] << 8) | fields[accessors[name][1]];
        if (name === "M") return fields.rd((fields.H << 8) | fields.L);
        if (name === "PSW") return (fields.A << 8) | flagsByte();
        if (name in fields) return fields[name];
        throw new ReferenceError(`unknown name ${name}`);
    };
    const set = (name, value) => {
        if (accessors[name]) {
            fields[accessors[name][0]] = (value >> 8) & 0xff;
            fields[accessors[name][1]] = value & 0xff;
        } else if (name === "M") fields.wr((fields.H << 8) | fields.L, value);
        else if (name === "PSW") {
            fields.A = (value >> 8) & 0xff;
            for (const [flag, bit] of [["S", 7], ["Z", 6], ["AC", 4], ["P", 2], ["CY", 0]])
                fields[flag] = (value >> bit) & 1;
        } else if ("ABCDEHL".includes(name) && name.length === 1) fields[name] = value & 0xff;
        else if (name === "SP" || name === "PC") fields[name] = value & 0xffff;
        else if (["S", "Z", "AC", "P", "CY", "INTE", "taken"].includes(name)) fields[name] = value ? 1 : 0;
        else if (name === "t") fields.t = value;
        else throw new ReferenceError(`cannot assign ${name}`);
    };
    fields.push = (value) => {
        set("SP", fields.SP - 1);
        fields.wr(fields.SP, value >> 8);
        set("SP", fields.SP - 1);
        fields.wr(fields.SP, value);
    };
    fields.pop = () => {
        const low = fields.rd(fields.SP);
        set("SP", fields.SP + 1);
        const high = fields.rd(fields.SP);
        set("SP", fields.SP + 1);
        return (high << 8) | low;
    };
    const proxy = new Proxy(fields, {
        has: (_, name) => typeof name === "string",
        get: (_, name) => (name === Symbol.unscopables ? undefined : get(name)),
        set: (_, name, value) => (set(name, value), true),
    });
    return { proxy, fields };
};

// --- Shared random environment ------------------------------------------------

let seed = 0x8080;
const random = (limit) => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return (seed >>> 8) % limit;
};
const background = (addr) => (Math.imul(addr ^ 0x5a5a, 2654435761) >>> 13) & 0xff;

const createMemory = (program) => {
    const writes = new Map();
    return {
        writes,
        read: (addr) => writes.get(addr) ?? program.get(addr) ?? background(addr),
        write: (addr, value) => writes.set(addr, value),
    };
};

const createIo = () => {
    const outputs = [];
    return {
        outputs,
        input: (port) => (port * 7 + 3) & 0xff,
        output: (port, value) => outputs.push([port, value]),
        interrupt: () => {},
    };
};

const length = (operands) => 1 + (operands.includes("DATA8") ? 1 : operands.includes("DATA16") ? 2 : 0);

test("every opcode has pseudocode that compiles", () => {
    assert.equal(instructions.length, 256);
    for (const instruction of instructions) {
        assert.doesNotThrow(() => compile(pseudocodeFor(instruction)), instruction);
    }
});

test("pseudocode for an opcode substitutes its operands", () => {
    assert.deepEqual(pseudocodeFor("41,MOV,B|C,,5,"), ["B ← C"]);
    assert.equal(pseudocodeFor("FE,CPI,DATA8,,7,")[0], "t ← A - data8   // A is unchanged");
    assert.deepEqual(pseudocodeFor("CA,JZ,DATA16,branching,10,"), ["if Z = 1 then PC ← data16"]);
    assert.ok(pseudocodeFor("F5,PUSH,PSW,stack,11,").at(-1).includes("PSW = A:F"));
});

test("pseudocode matches i8080-js for every opcode", { skip: !existsSync(emulatorPath) && `missing ${emulatorPath}` }, () => {
    const I8080 = new Function(`${readFileSync(emulatorPath, "utf8")}\nreturn I8080;`)();
    const registers = ["B", "C", "D", "E", "H", "L", null, "A"];

    for (const instruction of instructions) {
        const [opcode, mnemonic, operands, , cycles] = instruction.split(",");
        const run = compile(pseudocodeFor(instruction));
        const size = length(operands);

        for (let trial = 0; trial < TRIALS; trial++) {
            const pc = random(0x10000);
            const program = new Map([[pc, parseInt(opcode, 16)]]);
            for (let i = 1; i < size; i++) program.set((pc + i) & 0xffff, random(256));
            const state = {
                A: random(256), B: random(256), C: random(256), D: random(256),
                E: random(256), H: random(256), L: random(256),
                SP: random(0x10000), S: random(2), Z: random(2), AC: random(2), P: random(2), CY: random(2),
                INTE: random(2),
            };
            // Hit the interesting operand values more often than chance.
            if (trial % 4 === 0) state.A = [0x00, 0x0f, 0x80, 0x99, 0xff][random(5)];

            const cpuMemory = createMemory(program);
            const cpuIo = createIo();
            const cpu = new I8080(cpuMemory, cpuIo);
            registers.forEach((name, index) => name && (cpu.regs[index] = state[name]));
            Object.assign(cpu, {
                sp: state.SP, pc, iff: state.INTE,
                sf: state.S, zf: state.Z, hf: state.AC, pf: state.P, cf: state.CY,
            });
            const cpuCycles = cpu.instruction();

            const modelMemory = createMemory(program);
            const modelIo = createIo();
            const { proxy, fields } = createModel(modelMemory, modelIo, { ...state, PC: (pc + size) & 0xffff });
            const read = (addr) => modelMemory.read((pc + addr) & 0xffff);
            fields.data8 = read(1);
            fields.data16 = read(1) | (read(2) << 8);
            run(proxy);

            const label = `${instruction} trial ${trial} from ${JSON.stringify({ ...state, PC: pc })}`;
            const actual = {
                A: cpu.regs[7], B: cpu.regs[0], C: cpu.regs[1], D: cpu.regs[2], E: cpu.regs[3],
                H: cpu.regs[4], L: cpu.regs[5], SP: cpu.sp,
                // i8080-js models HLT by re-executing it.
                PC: mnemonic === "HLT" ? (cpu.pc + 1) & 0xffff : cpu.pc,
                S: cpu.sf, Z: cpu.zf, AC: cpu.hf, P: cpu.pf, CY: cpu.cf, INTE: cpu.iff,
            };
            const expected = Object.fromEntries(Object.keys(actual).map((name) => [name, fields[name]]));
            assert.deepEqual(expected, actual, label);
            assert.deepEqual([...modelMemory.writes].sort(), [...cpuMemory.writes].sort(), `memory: ${label}`);
            assert.deepEqual(modelIo.outputs, cpuIo.outputs, `io: ${label}`);

            const [notTaken, taken = notTaken] = cycles.split("/").map(Number);
            assert.equal(cpuCycles, fields.taken ? taken : notTaken, `cycles: ${label}`);
        }
    }
});

test("pseudocode tokens classify registers, flags, numbers and keywords", async () => {
    const { tokenize } = await import("./pseudocode.js");
    const kinds = (code) => tokenize(code).filter((token) => token.kind !== "plain").map((token) => `${token.kind}:${token.text}`);
    assert.deepEqual(kinds("if CY or A > 0x99 then t ← t | 0x60"), [
        "keyword:if", "flag:CY", "keyword:or", "register:A", "number:0x99", "keyword:then",
        "temp:t", "assign:←", "temp:t", "number:0x60",
    ]);
    assert.deepEqual(kinds("push(PC); PC ← data16"), ["function:push", "register:PC", "register:PC", "assign:←", "operand:data16"]);
    assert.equal(tokenize("SP ← SP - 1").map((token) => token.text).join(""), "SP ← SP - 1");
});
