export const criteria = {
  category: { label: "Donation type", meaning: "accepted categories of food and types of donations", words: /food|category|accept|ingredient|type/ },
  quantity: { label: "Portion limit", meaning: "maximum quantity, number of servings and portion capacity", words: /quantity|portions?|servings?|capacity|limit|amount/ },
  hours: { label: "Receiving window", meaning: "arrival time, opening hours, late evening closing time and schedule", words: /\b(?:times?|hours?|open(?:s|ing)?|clos(?:e[sd]?|ing)|late[r]?|earl(?:y|ier)|schedules?|arriv(?:als?|e[sd]?|ing))\b/ },
  transport: { label: "Transport", meaning: "cold transportation, insulated cooler and delivery equipment", words: /cold|cooler|chill|transport|vehicle|ice/ }
};

export const browserModel = "HuggingFaceTB/SmolLM2-135M-Instruct";

export function ruleFocus(question) {
  const text = question.toLowerCase();
  if (criteria.hours.words.test(text)) return "hours";
  return Object.keys(criteria).find((key) => criteria[key].words.test(text));
}

export class BrowserInference {
  constructor({ model = browserModel, timeout = 30000, worker = () => new Worker(new URL("./inference.worker.js", import.meta.url), { type: "module" }) } = {}) {
    this.model = model;
    this.timeout = timeout;
    this.worker = worker;
  }

  async choose({ instructions, inquiry, observations, choices, signal, model, onScore = () => {} }) {
    if (signal?.aborted || model !== this.model || !choices.length || choices.length > 20) return null;
    let worker;
    let timer;
    let onAbort;
    try {
      worker = this.instance ??= this.worker();
      const scores = await new Promise((resolve, reject) => {
        onAbort = () => reject(new Error("Model cancelled"));
        signal?.addEventListener("abort", onAbort, { once: true });
        timer = setTimeout(() => reject(new Error("Model budget elapsed")), this.timeout);
        const streamed = [];
        worker.onmessage = ({ data }) => {
          if (data.error) reject(new Error(data.error));
          else if (data.done) resolve(streamed);
          else if (Number.isFinite(data.score) && Number.isInteger(data.index) && data.index === streamed.length && data.index < choices.length) {
            streamed.push(data.score);
            onScore(choices[data.index].label);
          } else reject(new Error("Invalid score stream"));
        };
        worker.onerror = reject;
        worker.postMessage({ instructions, inquiry, observations, choices: choices.map(({ label, description }) => ({ label, description })), model: this.model });
      });
      if (scores.length !== choices.length) throw new Error("Invalid scores");
      return scores.indexOf(Math.max(...scores));
    } catch {
      worker?.terminate();
      this.instance = undefined;
      return null;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }
}
