let extractor;
self.addEventListener("unhandledrejection", () => self.postMessage({ error: "Model worker failed" }));
self.onmessage = async ({ data: { prompt, labels, model } }) => {
  try {
    const { pipeline, env } = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js");
    env.allowLocalModels = false;
    env.backends.onnx.wasm.numThreads = 1;
    extractor ??= await pipeline("feature-extraction", model, { device: "wasm", dtype: "q8" });
    const settings = { pooling: "mean", normalize: true };
    const [query] = (await extractor(prompt, settings)).tolist();
    for (const [index, label] of labels.entries()) {
      const [embedding] = (await extractor(label, settings)).tolist();
      const score = embedding.reduce((sum, value, i) => sum + value * query[i], 0);
      self.postMessage({ index, score });
    }
    self.postMessage({ done: true });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
