<script>
    import { flags, instructions, masks } from "#lib/assets/opcodes.js";
    import Instruction from "#lib/Instruction.svelte";
    import { sortInstructions } from "#lib/sort-instructions.js";
    import { createInstructionSearch } from "#lib/search-instructions.js";

    import { version } from "$app/env";
    import { onMount } from "svelte";

    let filter = $state("");
    let showPseudocode = $state(false);
    let inputEl = $state();
    let sortColumn = $state(null);
    let sortDirection = $state(1);

    const searchInstructions = createInstructionSearch(instructions, masks, flags);
    let filteredInstructions = $derived(searchInstructions(filter));
    let sortedInstructions = $derived(sortInstructions(filteredInstructions, sortColumn, sortDirection));

    const sortBy = (column) => {
        if (sortColumn !== column) {
            sortColumn = column;
            sortDirection = 1;
        } else if (sortDirection === 1) {
            sortDirection = -1;
        } else {
            sortColumn = null;
            sortDirection = 1;
        }
    };

    const sortState = (column, activeColumn, direction) =>
        column === activeColumn ? (direction === 1 ? "ascending" : "descending") : "none";

    onMount(() => inputEl.focus());
</script>

<div class="absolute top-4 left-4 right-4 text-left">
    <p class="text-lg font-bold">Intel 8080 / КР580 instructions</p>
    <div id="search-help">Search keywords or an instruction such as <code>mov b,c</code>. Use <code>-</code> to exclude, or narrow a field: <code>mov -arg:m</code>.</div>
    <details>
        <summary class="cursor-pointer">Search examples</summary>
        <p>Terms are combined with AND and ignore case. Plain keywords match part of any searchable field; field filters match exact values.</p>
        <p><code>opcode:80</code> or <code>0x80</code> · <code>mnemonic:mov arg:a</code> · <code>arg1:b arg2:c</code> · <code>cycles:10</code> · <code>tag:branching -tag:undocumented</code></p>
        <p><code>mask:10ooorrr</code> · <code>flags:z flags:c</code> · <code>dec:128</code> · <code>bin:10000000</code> or <code>0b10000000</code></p>
        <p>Opcodes use hexadecimal. Cycles match either conditional timing; <code>cycles:11/17</code> matches the pair. Flags match affected flags.</p>
    </details>
    <details class="mb-2">
        <summary class="cursor-pointer">Pseudocode notation</summary>
        <p>Click <code>▶</code> next to an opcode to see what it does. The pseudocode is checked against the <a href="https://github.com/begoon/i8080-js">i8080-js</a> emulator for every opcode.</p>
        <p><code>←</code> assigns; 8-bit registers wrap to 00–FF, pairs, SP and PC to 0000–FFFF. <code>[addr]</code> is the memory byte at addr, <code>M</code> is <code>[HL]</code>, <code>t</code> is an unbounded temporary.</p>
        <p><code>data8</code> and <code>data16</code> are the bytes after the opcode. PC already points to the next instruction.</p>
        <p><code>= ≠ &lt; ≤</code> compare; <code>and or not</code> are logical; <code>&amp; | ^ ~ &lt;&lt; &gt;&gt;</code> are bitwise. <code>sign(x)</code> is bit 7, <code>zero(x)</code> is x = 0, <code>parity(x)</code> is an even number of 1 bits in the low byte.</p>
        <p><code>push(x)</code> and <code>pop()</code> are the 16-bit stack operations spelled out under PUSH and POP.</p>
    </details>
    <input
        bind:this={inputEl}
        bind:value={filter}
        placeholder="filter..."
        aria-label="Search instructions"
        aria-describedby="search-help"
        class="border-2 border-slate-200 mb-2 w-full"
    />
    <div class="mb-2 flex flex-wrap gap-x-6">
        <p role="status">{filteredInstructions.length} of {instructions.length} instructions</p>
        <label class="cursor-pointer"><input type="checkbox" bind:checked={showPseudocode} /> Show all pseudocode</label>
    </div>
    <table class="table-auto border-collapse">
        <thead>
            <tr>
                <th aria-sort={sortState("opcode", sortColumn, sortDirection)}>
                    <button class="sort-button" onclick={() => sortBy("opcode")}>Opcode <span aria-hidden="true">{sortColumn === "opcode" ? (sortDirection === 1 ? "▲" : "▼") : "↕"}</span></button>
                </th>
                <th></th>
                <th></th>
                <th class="pl-2" aria-sort={sortState("mnemonic", sortColumn, sortDirection)}>
                    <button class="sort-button" onclick={() => sortBy("mnemonic")}>Mnemonic <span aria-hidden="true">{sortColumn === "mnemonic" ? (sortDirection === 1 ? "▲" : "▼") : "↕"}</span></button>
                </th>
                <th class="pl-2">Argument 1</th>
                <th class="pl-2">Argument 2</th>
                <th class="pl-4" aria-sort={sortState("cycles", sortColumn, sortDirection)}>
                    <button class="sort-button" onclick={() => sortBy("cycles")}>Cycles <span aria-hidden="true">{sortColumn === "cycles" ? (sortDirection === 1 ? "▲" : "▼") : "↕"}</span></button>
                </th>
                <th class="pl-4 cursor-help" title="Hovering on the mask shows register, condition, and operation information.">Mask</th>
                <th class="pl-4">Flags</th>
                <th class="pl-2" aria-sort={sortState("tags", sortColumn, sortDirection)}>
                    <button class="sort-button" onclick={() => sortBy("tags")}>Tags <span aria-hidden="true">{sortColumn === "tags" ? (sortDirection === 1 ? "▲" : "▼") : "↕"}</span></button>
                </th>
            </tr>
        </thead>
        <tbody>
            {#each sortedInstructions as instruction (instruction)}
                <Instruction {instruction} {masks} {flags} showAll={showPseudocode} />
            {:else}
                <tr><td colspan="10" class="py-4">No matching instructions. Try fewer terms or clear the search.</td></tr>
            {/each}
        </tbody>
    </table>
    <p class="pt-2">
        Copyright &copy; 2026 by <a href="https://github.com/begoon">Alexander Demin</a>
        |
        {version}
        |
        <a href="https://rk86.ru" rel="noreferrer" target="_blank">rk86.ru</a>
    </p>
</div>

<style>
    th {
        white-space: nowrap;
    }

    @media (max-width: 767px) {
        .donate {
            display: none;
        }
    }

    code {
        font-family: inherit;
        color: #111;
        background-color: #fff3b0;
    }

    .sort-button {
        padding: 0;
        border: 0;
        border-radius: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        cursor: pointer;
        white-space: nowrap;
    }

    .sort-button:hover {
        text-decoration: underline;
    }

    .sort-button span {
        display: inline-block;
        width: 1.25em;
        text-align: center;
        font-size: 0.7em;
        opacity: 0.6;
    }
</style>

<div class="donate absolute top-2 right-2">
    <stripe-buy-button
        buy-button-id="buy_btn_1PwlCuE1ZtoZHZKRVS02uqE1"
        publishable-key="pk_live_51OfkxaE1ZtoZHZKRbqpPUqmJShMksnaTRbLhq7OO56zomqSUINeWJak6DeFpOgtcVSh3aPl0Oeei16UoMgozRGrk004N9fSmzS"
    >
    </stripe-buy-button>
</div>
