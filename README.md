# Intel 8080 instruction reference

An interactive instruction table for the Intel 8080 and КР580: [intel8080.com](https://intel8080.com).

The table covers all 256 opcodes, including undocumented aliases, with hexadecimal, decimal, and binary representations, operands, clock timings, affected flags, and tags.

## Features

- Colored opcode bits identify registers, conditions, restart numbers, and operation selectors. Hover over a mask field to see its encoding.
- Subtle row colors distinguish branching, stack, I/O, and interrupt instructions. Undocumented instructions have a reddish background, or a reddish border when another tag supplies the background.
- Click **Opcode**, **Mnemonic**, **Cycles**, or **Tags** to cycle through ascending, descending, and no sorting. Only one column is active at a time; no sorting restores the original grouped order.
- Search results update as you type, with a result count and an empty-state message.
- Click `▶` next to an opcode, or tick **Show all pseudocode**, to see what the instruction does in a compact pseudocode with the row's operands filled in. **Pseudocode notation** on the page explains the syntax.

Timings are 8080 clock periods (T-states), excluding wait states. Conditional timings such as `11/17` mean **not taken / taken**. Cycle sorting compares the first count, then the second.

## Search

Search ignores case and combines whitespace-separated terms with **AND**. Prefix a term with `-` to exclude it.

Plain keywords match substrings across searchable fields. Use field filters when you need an exact match: `mov a` can match an opcode containing `a`, while `mnemonic:mov arg:a` requires an A operand.

| Query | Meaning |
| --- | --- |
| `mov b,c` | Find `MOV B,C`, respecting operand order; `mov b, c` also works |
| `mnemonic:mov arg:a` | MOV instructions with A as either operand |
| `mnemonic:mov -arg:m` | Register-only MOV instructions |
| `arg1:b arg2:c` | B as the first operand and C as the second |
| `opcode:80` or `0x80` | Opcode 80 hexadecimal |
| `dec:128` | Opcode 128 decimal |
| `bin:10000000` or `0b10000000` | Opcode 10000000 binary |
| `cycles:10` | Instructions taking 10 ticks |
| `cycles:11/17` | Instructions with that exact conditional timing pair |
| `tag:branching -tag:undocumented` | Documented branching instructions |
| `mask:10ooorrr` | Instructions with that encoding mask |
| `flags:z flags:c` | Instructions marked as affecting both zero and carry flags |
| `-undocumented` | Exclude all undocumented instructions |

Supported fields are `opcode`, `mnemonic`, `arg`, `arg1`, `arg2`, `cycles`, `tag`, `mask`, `flags`, `dec`, and `bin`. Field values match exactly; `arg` matches either operand, and `cycles` matches either count in a conditional timing or the complete pair. Repeat `flags:` to require multiple affected flags. Opcode values are hexadecimal unless you use `dec:` or `bin:`.

Available tags are `branching`, `stack`, `io`, `interrupt`, and `undocumented`. Clear the search to show all instructions; the current sort selection is preserved.

## Development

The app uses Svelte 5 runes, SvelteKit 3, Vite 8, and the static adapter.

Requirements:

- Node.js 22.17+ within the 22.x series, or Node.js 24+
- Bun
- Git and Make
- Python 3 for `make serve`

From the repository root:

```sh
make install
make dev
```

Open the local URL printed by Vite, normally `http://localhost:5173/`.

Run the tests:

```sh
cd source
bun run test
```

The pseudocode lives in `source/src/lib/pseudocode.js`, one template per mnemonic. Its notation is executable: `pseudocode.test.js` translates every opcode's pseudocode to JavaScript and compares registers, flags, memory, I/O and cycle counts with the [i8080-js](https://github.com/begoon/i8080-js) emulator on random machine states. The test expects a checkout at `../i8080-js` next to this repository, or the path to its `i8080.js` in `I8080_JS`; without it, that test is skipped.

## Build and publish

Run these commands from the repository root:

```sh
make build
make serve
```

The build writes the static site to `source/build/`. The preview server serves it at `http://localhost:8000/`.

The app bundles its JavaScript and CSS into `index.html`. It still loads Tailwind CSS and third-party integrations from external services. The displayed version comes from the current Git commit.

To update the checked-in site:

```sh
make build
make release
```

`make release` copies `source/build/index.html` to `docs/index.html`. Review and commit that generated file, then push it to the repository used for hosting. The copy step alone does not publish the site.

## Source layout

| Path | Purpose |
| --- | --- |
| `source/src/lib/assets/opcodes.js` | Instruction data, masks, flags, and supplementary notes |
| `source/src/lib/Instruction.svelte` | Instruction rows, bit colors, tooltips, and tag styling |
| `source/src/lib/search-instructions.js` | Search indexing and query matching |
| `source/src/lib/search-instructions.test.js` | Search behavior tests |
| `source/src/lib/sort-instructions.js` | Column sorting |
| `source/src/routes/+page.svelte` | Search controls and instruction table |
| `source/vite.config.js` | Vite, SvelteKit, and static build configuration |
| `docs/` | Checked-in site output and custom-domain configuration |

Instruction records use `opcode,mnemonic,operands,tags,cycles,mask`, with `|` separating operands and tags. An empty mask falls back to the mnemonic's entry in the `masks` object.
