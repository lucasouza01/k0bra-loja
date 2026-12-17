// `.wasm` imports in worker.ts are precompiled by Wrangler (CompiledWasm rule).
declare module "*.wasm" {
  const mod: WebAssembly.Module;
  export default mod;
}
