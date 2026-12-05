// Renders the published rules for people. Text from rules.json goes in as text nodes only.
import { RulesStore } from "./rules-store.js";

const STATUS_LABEL = {
  "verified-primary": "Checked against the primary source",
  "verified-official-translation": "Checked against an official translation",
  "full-text-on-database": "Full text read on a legal database; compare with the official gazette",
  "secondary": "From a secondary source; check the original",
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function ruleCard(rule) {
  const card = el("article", "rule");
  card.id = rule.id;
  const head = el("header", "rule-head");
  head.append(el("h3", "", rule.plain.en), el("code", "rule-id", rule.id));
  const quote = el("blockquote", "rule-quote", rule.quote);
  quote.lang = rule.quote_lang;
  const source = el("p", "rule-source");
  const link = el("a", "", `${rule.source.title}, ${rule.source.locator}`);
  link.href = rule.source.url;
  link.rel = "noopener noreferrer";
  source.append(link, el("span", `rule-status rule-status-${rule.source.status}`, STATUS_LABEL[rule.source.status] || rule.source.status));
  card.append(head, quote);
  if (rule.note) card.append(el("p", "rule-note", rule.note));
  if (rule.quote_en) card.append(el("p", "rule-translation", `In English (${rule.quote_en_official ? "official translation" : "unofficial translation"}): ${rule.quote_en}`));
  card.append(source);
  return card;
}

async function render() {
  const mount = document.querySelector("#rules");
  try {
    const data = await RulesStore.load();
    const groups = new Map();
    for (const rule of data.rules) {
      if (!groups.has(rule.topic)) groups.set(rule.topic, []);
      groups.get(rule.topic).push(rule);
    }
    mount.replaceChildren();
    for (const [topic, rules] of groups) {
      const section = el("section", "topic");
      section.append(el("h2", "", topic.replace(/_/g, " ")));
      for (const rule of rules) section.append(ruleCard(rule));
      mount.append(section);
    }
    document.querySelector("#as-of").textContent = data.desk.as_of;
  } catch (error) {
    mount.replaceChildren(el("p", "rules-error", `The rules could not be loaded (${error.message}). Reload the page, or open rules.json directly.`));
  }
}

render();
