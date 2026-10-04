export function sortInstructions(instructions, column, direction) {
    if (!column) return [...instructions];

    const value = (instruction) => {
        const [opcode, mnemonic, , tags, cycles] = instruction.split(",");
        switch (column) {
            case "mnemonic": return mnemonic;
            case "tags": return tags.replaceAll("|", ", ");
            case "cycles": return cycles.split("/").map(Number);
            default: return parseInt(opcode, 16);
        }
    };

    return [...instructions].sort((a, b) => {
        const left = value(a);
        const right = value(b);
        let comparison;
        if (column === "cycles") {
            comparison = left[0] - right[0]
                || (left[1] ?? left[0]) - (right[1] ?? right[0]);
        } else if (typeof left === "string") {
            comparison = left.localeCompare(right);
        } else {
            comparison = left - right;
        }
        return comparison * direction || parseInt(a, 16) - parseInt(b, 16);
    });
}
