export const criteria = {
  category: { label: "Donation type", meaning: "accepted categories of food and types of donations", words: /food|category|accept|ingredient|type/ },
  quantity: { label: "Portion limit", meaning: "maximum quantity, number of servings and portion capacity", words: /quantity|portions?|servings?|capacity|limit|amount/ },
  hours: { label: "Receiving window", meaning: "arrival time, opening hours, late evening closing time and schedule", words: /time|hour|open|clos|late|early|schedule|arriv/ },
  transport: { label: "Transport", meaning: "cold transportation, insulated cooler and delivery equipment", words: /cold|cooler|chill|transport|vehicle|ice/ }
};

export class BrowserInference {
  constructor({ model, timeout = 16000, worker = () => new Worker(new URL("./inference.worker.js", import.meta.url), { type: "module" }) }) {
    this.model = model;
    this.timeout = timeout;
    this.worker = worker;
  }

  async rank(question, instant = false, signal, model = this.model, onScore = () => {}) {
    const keys = Object.keys(criteria);
    const fallback = () => ({
      focus: keys.find((key) => criteria[key].words.test(question.toLowerCase())) ?? "category",
      mode: instant ? "Instant rules" : "Rules fallback"
    });
    if (instant || signal?.aborted || model !== this.model) return fallback();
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
          else if (Number.isFinite(data.score) && Number.isInteger(data.index) && data.index === streamed.length && data.index < keys.length) {
            streamed.push(data.score);
            onScore("Scored " + criteria[keys[data.index]].label.toLowerCase());
          } else reject(new Error("Invalid score stream"));
        };
        worker.onerror = reject;
        worker.postMessage({ prompt: question, labels: keys.map((key) => criteria[key].meaning), model: this.model });
      });
      if (!Array.isArray(scores) || scores.length !== keys.length || !scores.every(Number.isFinite)) throw new Error("Invalid scores");
      return { focus: keys[scores.indexOf(Math.max(...scores))], mode: "Browser AI" };
    } catch {
      worker?.terminate();
      this.instance = undefined;
      return fallback();
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }
}
