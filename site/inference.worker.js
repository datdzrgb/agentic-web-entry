let inference;

async function load(model) {
  const { AutoModelForCausalLM, AutoTokenizer, env } = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js");
  env.allowLocalModels = false;
  env.backends.onnx.wasm.numThreads = 1;
  const revision = "12fd25f77366fa6b3b4b768ec3050bf629380bac";
  return Promise.all([
    AutoTokenizer.from_pretrained(model, { revision }),
    AutoModelForCausalLM.from_pretrained(model, { revision, device: "wasm", dtype: "q8" })
  ]);
}

self.onmessage = async ({ data: { instructions, inquiry, observations, choices, model } }) => {
  try {
    const [tokenizer, generator] = await (inference ??= load(model));
    const options = choices.map((option, i) =>
      String.fromCharCode(65 + i) + ". " + option.label.slice(0, 100) + ": " + option.description.slice(0, 240)).join("\n");
    const prompt = tokenizer.apply_chat_template([
      { role: "system", content: "Choose the next available tool or answer option. Follow the agent's instructions, consider the observations, and answer with exactly one option letter." },
      { role: "user", content: "Agent instructions: " + instructions.slice(0, 2000) + "\nRequest: " + inquiry.slice(0, 280)
        + "\nObservations: " + observations.slice(-6).join("; ") + "\nAvailable options:\n" + options }
    ], { tokenize: false, add_generation_prompt: true });
    const inputs = tokenizer(prompt + "Answer:");
    const { logits } = await generator(inputs);
    const vocabulary = logits.dims.at(-1);
    const offset = logits.data.length - vocabulary;
    for (const index of choices.keys()) {
      const letter = String.fromCharCode(65 + index);
      const ids = [letter, " " + letter].map((text) => tokenizer.encode(text, { add_special_tokens: false })).filter((tokens) => tokens.length === 1);
      const score = Math.max(...ids.map(([id]) => logits.data[offset + id]));
      self.postMessage({ index, score });
    }
    self.postMessage({ done: true });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
