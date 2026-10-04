export function createInstructionSearch(instructions, masks, flags) {
    const entries = instructions.map((instruction) => {
        const [opcode, mnemonic, operands, tags, cycles, explicitMask] = instruction.toLowerCase().split(",");
        const number = parseInt(opcode, 16);
        const entry = {
            instruction,
            opcode,
            mnemonic,
            args: operands ? operands.split("|") : [],
            tags: tags ? tags.split("|") : [],
            cycles,
            mask: explicitMask || masks[mnemonic.toUpperCase()]?.toLowerCase() || "",
            flags: flags[mnemonic.toUpperCase()]?.toLowerCase().split(/\s+/).filter((flag) => flag !== "-") || [],
            dec: String(number),
            bin: number.toString(2).padStart(8, "0"),
        };
        entry.text = [opcode, mnemonic, operands, tags, cycles, entry.mask,
            entry.flags.join(" "), entry.dec.padStart(3, "0"), entry.bin];
        return entry;
    });
    const mnemonics = new Set(entries.map((entry) => entry.mnemonic));

    const matches = (entry, token) => {
        const colon = token.indexOf(":");
        if (colon !== -1) {
            const field = token.slice(0, colon);
            const value = token.slice(colon + 1);
            if (!value) return false;
            switch (field) {
                case "opcode":
                    return /^(?:0x)?[0-9a-f]{1,2}$/.test(value)
                        && parseInt(value, 16) === parseInt(entry.opcode, 16);
                case "mnemonic": return entry.mnemonic === value;
                case "arg": return entry.args.includes(value);
                case "arg1": return entry.args[0] === value;
                case "arg2": return entry.args[1] === value;
                case "tag": return entry.tags.includes(value);
                case "cycles": return entry.cycles === value || entry.cycles.split("/").includes(value);
                case "mask": return entry.mask === value;
                case "flags": return entry.flags.includes(value);
                case "dec": return /^\d+$/.test(value) && Number(value) === Number(entry.dec);
                case "bin": return /^(?:0b)?[01]{1,8}$/.test(value)
                    && parseInt(value.replace(/^0b/, ""), 2) === parseInt(entry.bin, 2);
                default: return false;
            }
        }
        if (/^0x[0-9a-f]+$/.test(token)) return matches(entry, `opcode:${token}`);
        if (/^0b[01]+$/.test(token)) return matches(entry, `bin:${token}`);
        if (token.includes(",")) return entry.args.join(",") === token;
        return entry.text.some((part) => part.includes(token));
    };

    return (query) => {
        const tokens = query.toLowerCase().trim().replace(/\s*,\s*/g, ",").split(/\s+/).filter((token) => token && token !== "-");
        // A comma-separated operand list makes the preceding mnemonic exact.
        const terms = tokens.map((token, index) => {
            if (mnemonics.has(token) && tokens[index + 1]?.includes(",")) {
                token = `mnemonic:${token}`;
            }
            return { value: token.replace(/^-/, ""), negate: token.startsWith("-") };
        });
        return entries.filter((entry) => terms.every(({ value, negate }) =>
            matches(entry, value) !== negate,
        )).map((entry) => entry.instruction);
    };
}
