// SPDX-License-Identifier: AGPL-3.0-or-later
/* tslint:disable */
/* eslint-disable */

export class AnimDecoder {
    free(): void;
    [Symbol.dispose](): void;
    constructor(bytes: Uint8Array | number[]);
    next(): boolean;
    readonly end_timestamp: number;
    readonly frame_ptr: number;
}

export class AnimEncoder {
    free(): void;
    [Symbol.dispose](): void;
    add(rgba: Uint8Array | number[], start_ms: number, quality: number, method: number): void;
    finish(end_ms: number): Uint8Array;
    constructor(width: number, height: number, loop_count: number, lossless: boolean);
}

export function webp_probe(bytes: Uint8Array | number[]): Uint32Array;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_animdecoder_free: (a: number, b: number) => void;
    readonly __wbg_animencoder_free: (a: number, b: number) => void;
    readonly animdecoder_end_timestamp: (a: number) => number;
    readonly animdecoder_frame_ptr: (a: number) => number;
    readonly animdecoder_new: (a: number, b: number, c: number) => void;
    readonly animdecoder_next: (a: number, b: number) => void;
    readonly animencoder_add: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly animencoder_finish: (a: number, b: number, c: number) => void;
    readonly animencoder_new: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly fluxwebp_shim_calloc: (a: number, b: number) => number;
    readonly fluxwebp_shim_expf: (a: number) => number;
    readonly fluxwebp_shim_free: (a: number) => void;
    readonly fluxwebp_shim_log: (a: number) => number;
    readonly fluxwebp_shim_log10: (a: number) => number;
    readonly fluxwebp_shim_logf: (a: number) => number;
    readonly fluxwebp_shim_malloc: (a: number) => number;
    readonly fluxwebp_shim_pow: (a: number, b: number) => number;
    readonly fluxwebp_shim_qsort: (a: number, b: number, c: number, d: number) => void;
    readonly fluxwebp_shim_round: (a: number) => number;
    readonly webp_probe: (a: number, b: number, c: number) => void;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number) => void;
    readonly __wbindgen_export3: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
