<script>
    import { extra, flags, instructions, masks } from "#lib/assets/opcodes.js";
    import Instruction from "#lib/Instruction.svelte";
    import { sortInstructions } from "#lib/sort-instructions.js";

    import { version } from "$app/env";
    import { onMount } from "svelte";

    let filter = $state("");
    let inputEl = $state();
    let sortColumn = $state(null);
    let sortDirection = $state(1);

    let sortedInstructions = $derived(sortInstructions(instructions, sortColumn, sortDirection));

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

    const normalize = (value, { sep }) =>
        value
            .toLowerCase()
            .split(sep)
            .filter((x) => x.trim());

    const visible = (instruction) => {
        if (!filter) return true;
        const words = normalize(filter, { sep: " " });
        const parts = normalize(instruction, { sep: "," });
        for (const word of words) {
            let good = false;
            for (const part of parts) {
                if (word.startsWith("-")) {
                    if (word.length > 1 && part.includes(word.substring(1))) {
                        return false;
                    }
                    good = true;
                } else {
                    if (part.includes(word)) good = true;
                }
            }
            if (!good) return false;
        }
        return true;
    };
</script>

<div class="absolute top-4 left-4 right-4 text-left">
    <p class="text-lg font-bold">Intel 8080 / КР580 instructions</p>
    <div>Enter keywords to filter (use '-' to negate), for example, "mov c" or "inx -23".</div>
    <input
        bind:this={inputEl}
        bind:value={filter}
        placeholder="filter..."
        class="border-2 border-slate-200 mb-4 w-full"
    />
    {#key filter}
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
            {#each sortedInstructions as instruction (instruction)}
                {#if visible(instruction)}
                    <Instruction {instruction} {masks} {flags} extra={filter ? extra : null} />
                {/if}
            {/each}
        </table>
    {/key}
    <p class="pt-2">
        Copyright &copy; 2026 by <a href="https://github.com/begoon">Alexander Demin</a>
        |
        {version}
        |
        <a href="https://rk86.ru" rel="noreferrer" target="_blank">rk86.ru</a>
    </p>
</div>

<style>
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

<div class="absolute top-2 right-2">
    <stripe-buy-button
        buy-button-id="buy_btn_1PwlCuE1ZtoZHZKRVS02uqE1"
        publishable-key="pk_live_51OfkxaE1ZtoZHZKRbqpPUqmJShMksnaTRbLhq7OO56zomqSUINeWJak6DeFpOgtcVSh3aPl0Oeei16UoMgozRGrk004N9fSmzS"
    >
    </stripe-buy-button>
</div>
