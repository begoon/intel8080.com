// Pseudocode for every 8080 instruction, written per mnemonic and specialised
// per opcode by substituting its operands.
//
// Notation:
//   ←          assignment; 8-bit registers wrap to 0..FF, pairs and SP/PC to 0..FFFF
//   [addr]     memory byte at addr
//   M          memory byte at [HL]
//   t          unbounded temporary value
//   data8/16   immediate operand bytes that follow the opcode
//   PC         already points to the next instruction when the pseudocode runs
//   = ≠ < ≤    comparisons; and, or, not are logical operators
//   & | ^ ~    bitwise AND, OR, XOR, NOT; << >> are shifts
//   sign(x), zero(x), parity(x): bit 7 of x, x = 0, even number of 1 bits in x (low byte)
//   push(x), pop(): the 16-bit stack operations spelled out under PUSH and POP
//
// The notation is executable: pseudocode.test.js translates it to JavaScript and
// checks every opcode against the i8080-js emulator.

const SZP = (x) => `S ← sign(${x}); Z ← zero(${x}); P ← parity(${x})`;

const templates = {
    NOP: ["// no operation"],
    LXI: ["rp ← data16"],
    STAX: ["[rp] ← A"],
    LDAX: ["A ← [rp]"],
    INX: ["rp ← rp + 1   // flags unchanged"],
    DCX: ["rp ← rp - 1   // flags unchanged"],
    INR: [
        "r ← r + 1",
        SZP("r"),
        "AC ← (r & 0x0F) = 0   // carry out of bit 3; CY unchanged",
    ],
    DCR: [
        "r ← r - 1",
        SZP("r"),
        "AC ← (r & 0x0F) ≠ 0x0F   // no borrow from bit 4; CY unchanged",
    ],
    MVI: ["r ← data8"],
    DAD: ["t ← HL + rp", "CY ← t > 0xFFFF", "HL ← t   // only CY is affected"],
    RLC: ["CY ← A >> 7", "A ← (A << 1) | CY"],
    RRC: ["CY ← A & 1", "A ← (A >> 1) | (CY << 7)"],
    RAL: ["t ← CY", "CY ← A >> 7", "A ← (A << 1) | t"],
    RAR: ["t ← CY", "CY ← A & 1", "A ← (A >> 1) | (t << 7)"],
    SHLD: ["[data16] ← L", "[data16 + 1] ← H"],
    LHLD: ["L ← [data16]", "H ← [data16 + 1]"],
    STA: ["[data16] ← A"],
    LDA: ["A ← [data16]"],
    DAA: [
        "t ← 0",
        "if AC or (A & 0x0F) > 9 then t ← 0x06",
        "if CY or A > 0x99 then t ← t | 0x60; CY ← 1   // otherwise CY unchanged",
        "AC ← (A & 0x0F) + (t & 0x0F) > 0x0F",
        "A ← A + t",
        SZP("A"),
    ],
    CMA: ["A ← ~A   // flags unchanged"],
    STC: ["CY ← 1"],
    CMC: ["CY ← not CY"],
    MOV: ["d ← s"],
    HLT: ["// stop until an interrupt or reset; an interrupt returns to the next instruction"],
    ADD: [
        "t ← A + r",
        "AC ← (A & 0x0F) + (r & 0x0F) > 0x0F",
        "CY ← t > 0xFF",
        "A ← t",
        SZP("A"),
    ],
    ADC: [
        "t ← A + r + CY",
        "AC ← (A & 0x0F) + (r & 0x0F) + CY > 0x0F",
        "CY ← t > 0xFF",
        "A ← t",
        SZP("A"),
    ],
    SUB: [
        "t ← A - r",
        "AC ← (A & 0x0F) ≥ (r & 0x0F)   // 8080: AC is set when bit 3 does not borrow",
        "CY ← t < 0   // CY is the borrow",
        "A ← t",
        SZP("A"),
    ],
    SBB: [
        "t ← A - r - CY",
        "AC ← (A & 0x0F) - (r & 0x0F) - CY ≥ 0   // 8080: AC is set when bit 3 does not borrow",
        "CY ← t < 0   // CY is the borrow",
        "A ← t",
        SZP("A"),
    ],
    ANA: [
        "AC ← ((A | r) & 0x08) ≠ 0   // 8080: OR of bit 3 of both operands (8085 sets AC)",
        "A ← A & r",
        "CY ← 0",
        SZP("A"),
    ],
    XRA: ["A ← A ^ r", "AC ← 0; CY ← 0", SZP("A")],
    ORA: ["A ← A | r", "AC ← 0; CY ← 0", SZP("A")],
    CMP: [
        "t ← A - r   // A is unchanged",
        "AC ← (A & 0x0F) ≥ (r & 0x0F)   // 8080: AC is set when bit 3 does not borrow",
        "CY ← t < 0   // CY is set when A < r (unsigned)",
        SZP("t"),
    ],
    JMP: ["PC ← data16"],
    Jcond: ["if cond then PC ← data16"],
    CALL: ["push(PC); PC ← data16"],
    Ccond: ["if cond then push(PC); PC ← data16"],
    RET: ["PC ← pop()"],
    Rcond: ["if cond then PC ← pop()"],
    RST: ["push(PC); PC ← 8 * n"],
    PUSH: [
        "SP ← SP - 1; [SP] ← hi(rp)",
        "SP ← SP - 1; [SP] ← lo(rp)",
    ],
    POP: [
        "t ← [SP]; SP ← SP + 1",
        "rp ← ([SP] << 8) | t; SP ← SP + 1",
    ],
    XTHL: [
        "t ← [SP]; [SP] ← L; L ← t",
        "t ← [SP + 1]; [SP + 1] ← H; H ← t",
    ],
    XCHG: ["t ← HL; HL ← DE; DE ← t"],
    PCHL: ["PC ← HL"],
    SPHL: ["SP ← HL"],
    OUT: ["output(data8, A)   // write A to port data8"],
    IN: ["A ← input(data8)   // read port data8; flags unchanged"],
    EI: ["INTE ← 1   // interrupts are accepted after the next instruction"],
    DI: ["INTE ← 0"],
};

const immediates = {
    ADI: "ADD",
    ACI: "ADC",
    SUI: "SUB",
    SBI: "SBB",
    ANI: "ANA",
    XRI: "XRA",
    ORI: "ORA",
    CPI: "CMP",
};

const conditions = {
    NZ: "Z = 0",
    Z: "Z = 1",
    NC: "CY = 0",
    C: "CY = 1",
    PO: "P = 0",
    PE: "P = 1",
    P: "S = 0",
    M: "S = 1",
};

const pairs = { B: "BC", D: "DE", H: "HL", SP: "SP", PSW: "PSW" };

const PSW_NOTE = "// PSW = A:F, F = S Z 0 AC 0 P 1 CY (bit 7 to bit 0)";

/**
 * @param {string} code
 * @param {Record<string, string>} values
 */
const substitute = (code, values) =>
    code.replace(/\b(rp|cond|r|d|s|n)\b/g, (name) => values[name] ?? name);

/**
 * Returns the pseudocode lines for one row of the instruction table.
 * @param {string} instruction
 * @returns {string[]}
 */
export function pseudocodeFor(instruction) {
    const [, rawMnemonic, operands] = instruction.split(",");
    const mnemonic = rawMnemonic.replace(/\?$/, "");
    const [operand1, operand2] = operands.split("|");

    /** @type {Record<string, string>} */
    const values = {};
    let template = templates[mnemonic];

    if (immediates[mnemonic]) {
        template = templates[immediates[mnemonic]];
        values.r = "data8";
    } else if (!template) {
        const match = /^([JCR])(NZ|Z|NC|C|PO|PE|P|M)$/.exec(mnemonic);
        if (!match) throw new Error(`no pseudocode for ${instruction}`);
        template = templates[`${match[1]}cond`];
        values.cond = conditions[match[2]];
    } else if (mnemonic === "MOV") {
        values.d = operand1;
        values.s = operand2;
    } else if (mnemonic === "RST") {
        values.n = operand1;
    } else if (["LXI", "STAX", "LDAX", "INX", "DCX", "DAD", "PUSH", "POP"].includes(mnemonic)) {
        values.rp = pairs[operand1];
    } else if (operand1) {
        values.r = operand1;
    }

    const lines = template.map((line) => {
        const [code, comment] = splitComment(line);
        return substitute(code, values) + comment;
    });
    if (values.rp === "PSW") lines.push(PSW_NOTE);
    return lines;
}

/**
 * Splits a pseudocode line into its code and its trailing comment.
 * @param {string} line
 */
export function splitComment(line) {
    const at = line.indexOf("//");
    return at < 0 ? [line, ""] : [line.slice(0, at), line.slice(at)];
}

const tokenKinds = {
    keyword: new Set(["if", "then", "and", "or", "not"]),
    register: new Set(["A", "B", "C", "D", "E", "H", "L", "M", "BC", "DE", "HL", "SP", "PC", "PSW"]),
    flag: new Set(["S", "Z", "AC", "P", "CY", "INTE"]),
    function: new Set(["sign", "zero", "parity", "push", "pop", "hi", "lo", "input", "output"]),
    operand: new Set(["data8", "data16"]),
};

/**
 * Splits the code part of a pseudocode line into tokens for highlighting.
 * Kinds: keyword, register, flag, function, operand, number, temp, assign, plain.
 * @param {string} code
 * @returns {{ text: string, kind: string }[]}
 */
export function tokenize(code) {
    /** @type {{ text: string, kind: string }[]} */
    const tokens = [];
    for (const [text] of code.matchAll(/0x[0-9A-Fa-f]+|\d+|[A-Za-z_]\w*|←|\s+|./g)) {
        let kind = "plain";
        if (/^(0x[0-9A-Fa-f]+|\d+)$/.test(text)) kind = "number";
        else if (text === "←") kind = "assign";
        else if (text === "t") kind = "temp";
        else kind = Object.keys(tokenKinds).find((name) => tokenKinds[name].has(text)) ?? "plain";
        const last = tokens.at(-1);
        if (last && last.kind === kind && kind === "plain") last.text += text;
        else tokens.push({ text, kind });
    }
    return tokens;
}
