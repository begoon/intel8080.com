<script>
    import { pseudocodeFor, splitComment, tokenize } from "#lib/pseudocode.js";

    let { instruction, masks, flags, showAll = false } = $props();
    let toggled = $state(false);
    let expanded = $derived(showAll !== toggled);
    let pseudocode = $derived(
        pseudocodeFor(instruction).map((line) => {
            const [code, comment] = splitComment(line);
            return [tokenize(code), comment];
        }),
    );

    let [opcode, mnemonic, operands, tagList, cycles, explicitMask] =
        $derived(instruction.split(","));
    let [operand1, operand2] = $derived(operands.split("|"));
    let tags = $derived(tagList.split("|").filter(Boolean));
    let mainTag = $derived(tags.find((tag) => tag !== "undocumented") ?? tags[0]);
    let mixedUndocumented = $derived(tags.includes("undocumented") && tags.length > 1);

    let mask = $derived(explicitMask || masks[mnemonic]);

    /**
     * @param {string} str
     */
    function isNumeric(str) {
        return /^\d+$/.test(str);
    }
    const binary = (/** @type {string} */ opcode) => {
        const bits = parseInt(opcode, 16).toString(2).padStart(8, "0");
        if (!mask) return bits;
        let colored = "";
        const colors = {
            r: "lightgrey",
            c: "lightgrey",
            p: "lightgrey",
            x: "lightgrey",
            s: "yellow",
            d: "cyan",
            o: "lightgreen",
            e: "lightgreen",
        };
        for (let i = 0; i < mask.length; ++i) {
            const c = mask[i];
            if (isNumeric(c)) colored += bits[i];
            else {
                colored +=
                    `<b style='background: ${colors[c]}'>` + bits[i] + "</b>";
            }
        }
        return colored;
    };
    let maskHints = $derived({
        ooo: mask === "11ooo110"
            ? "000 (adi), 001 (aci), 010 (sui), 011 (sbi), 100 (ani), 101 (xri), 110 (ori), 111 (cpi)"
            : "000 (add), 001 (adc), 010 (sub), 011 (sbb), 100 (ana), 101 (xra), 110 (ora), 111 (cmp)",
        oo: mask === "000oo111"
            ? "00 (rlc: left circular), 01 (rrc: right circular), 10 (ral: left through carry), 11 (rar: right through carry)"
            : "00 (shld: store HL), 01 (lhld: load HL), 10 (sta: store A), 11 (lda: load A)",
        e: "0 (di: disable interrupts), 1 (ei: enable interrupts)",
        ccc: "000 (nz: Z=0), 001 (z: Z=1), 010 (nc: CY=0), 011 (c: CY=1), 100 (po: P=0), 101 (pe: P=1), 110 (p: S=0), 111 (m: S=1)",
        xxx: "000(0) to 111(7)",
        ddd: "000 (b), 001 (c), 010 (d), 011 (e), 100 (h), 101 (l), 110 (m), 111 (a)",
        sss: "000 (b), 001 (c), 010 (d), 011 (e), 100 (h), 101 (l), 110 (m), 111 (a)",
        rrr: "000 (b), 001 (c), 010 (d), 011 (e), 100 (h), 101 (l), 110 (m), 111 (a)",
        pp: "00 (bc), 01 (de), 10 (hl), 11 (psw)",
        rr: "00 (bc), 01 (de), 10 (hl), 11 (sp)",
        r: "0 (bc), 1 (de)",
    });
    const parse_mask = (/** @type {string} */ mask) => {
        const tag = (/** @type {string} */ key, /** @type {string} */ hint) =>
            `<span class="cursor-help" title="${hint}">${key}</span>`;
        return mask.replace(/([a-z])\1*/g, (key) =>
            maskHints[key] ? tag(key, maskHints[key]) : key,
        );
    };
</script>

<tr class="border-1" data-tag={mainTag} class:mixed-undocumented={mixedUndocumented}>
    <td class="pl-1 whitespace-nowrap">
        <button
            class="toggle"
            aria-expanded={expanded}
            aria-label="{expanded ? 'Hide' : 'Show'} pseudocode for {opcode}"
            title="Pseudocode"
            onclick={() => (toggled = !toggled)}
        ><span aria-hidden="true">▶</span></button>{opcode}
    </td>
    <td class="pl-2">
        {parseInt(opcode, 16).toString(10).padStart(3, "0")}
    </td>
    <td class="pl-2">
        {@html binary(opcode)}
    </td>
    <td class="pl-2">{mnemonic}</td>
    <td class="pl-2">{operand1 ?? ""}</td>
    <td class="pl-2">{operand2 ?? ""}</td>
    <td class="pl-4">{cycles}</td>
    <td class="pl-4">
        {#if mask}
            <span class="text-xs font-mono font-bold">
                {@html parse_mask(mask)}
            </span>
        {/if}
    </td>
    <td class="pl-4">{flags[mnemonic] ?? ""}</td>
    <td class="pl-2">
        {#if tags.length > 0}
            {tags.join(", ")}
        {/if}
    </td>
</tr>
{#if expanded}
    <tr class="pseudocode" data-tag={mainTag}>
        <td></td>
        <td colspan="9" class="pl-2 pb-2">
            <pre>{#each pseudocode as [code, comment], index}{#if index}{"\n"}{/if}{#each code as token}<span class="token-{token.kind}">{token.text}</span>{/each}{#if comment}<span class="comment">{comment}</span>{/if}{/each}</pre>
        </td>
    </tr>
{/if}

<style>
    tr[data-tag="branching"] {
        background-color: rgb(59 130 246 / 8%);
    }

    tr[data-tag="stack"] {
        background-color: rgb(168 85 247 / 8%);
    }

    tr[data-tag="io"] {
        background-color: rgb(16 185 129 / 8%);
    }

    tr[data-tag="interrupt"] {
        background-color: rgb(245 158 11 / 10%);
    }

    tr[data-tag="undocumented"] {
        background-color: rgb(239 68 68 / 8%);
    }

    tr.mixed-undocumented {
        border: 1px solid rgb(220 80 80 / 55%);
    }

    td {
        vertical-align: top;
    }

    .toggle {
        width: 1.25em;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
    }

    .toggle span {
        display: inline-block;
        font-size: 0.65em;
        opacity: 0.7;
        transition: transform 0.1s;
    }

    .toggle[aria-expanded="true"] span {
        transform: rotate(90deg);
    }

    .toggle:focus {
        outline: none;
    }

    .toggle:focus-visible span {
        opacity: 1;
        text-shadow: 0 0 2px currentColor;
    }

    .toggle:hover span {
        opacity: 1;
    }

    tr.pseudocode {
        border-left: 1px solid;
        border-right: 1px solid;
        border-bottom: 1px solid;
    }

    pre {
        margin: 0;
        font-size: 0.85rem;
        white-space: pre-wrap;
    }

    .comment {
        color: #6b7280;
        font-style: italic;
    }

    .token-keyword {
        color: #a626a4;
        font-weight: bold;
    }

    .token-register {
        color: #0550ae;
        font-weight: bold;
    }

    .token-flag {
        color: #b45309;
        font-weight: bold;
    }

    .token-number {
        color: #0a7f3f;
    }

    .token-function {
        color: #7c3aed;
    }

    .token-operand {
        color: #be123c;
    }

    .token-temp {
        color: #0e7490;
        font-style: italic;
    }

    .token-assign {
        color: #6b7280;
    }
</style>
