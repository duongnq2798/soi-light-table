// The desk's rules and the one question it answers: which published rules apply?
// The page, the page's assistant and the action bridge (other sites) all use this module,
// so they give the same answer. It reads rules.json, the same public file anyone can fetch.
import { TOPICS } from "./desk-config.js";

export class RulesStore {
  static URL = new URL("../rules.json", import.meta.url).href;
  static MAX_RESULTS = 12;
  static cache = null;

  /**
   * Load the published rules once.
   *
   * :return: A promise of {desk, rules}.
   * :raises Error: When rules.json cannot be read.
   */
  static async load() {
    if (!RulesStore.cache) {
      const response = await fetch(RulesStore.URL);
      if (!response.ok) throw new Error(`rules.json answered ${response.status}.`);
      RulesStore.cache = await response.json();
    }
    return RulesStore.cache;
  }

  /**
   * Pick the rules for a topic and a program. Pure: the data is passed in.
   *
   * :param data: {desk, rules} as published.
   * :param query: {topic, program}. topic "all" and program "any" do not filter.
   * :return: {ok, desk, as_of, count, rules} or {ok: false, reason}.
   */
  static find(data, query = {}) {
    const topic = query.topic || "all";
    const program = query.program || "any";
    if (topic !== "all" && !TOPICS.includes(topic)) {
      return { ok: false, reason: `This desk has no topic "${topic}". Topics: ${TOPICS.join(", ")}.`, field: "topic" };
    }
    // A program this desk has no special rule for still gets its general rules.
    const rules = data.rules
      .filter((rule) => topic === "all" || rule.topic === topic)
      .filter((rule) => program === "any" || rule.programs.includes(program) || rule.programs.includes("any"))
      .slice(0, RulesStore.MAX_RESULTS)
      .map(RulesStore.brief);
    return {
      ok: true,
      desk: data.desk.name,
      as_of: data.desk.as_of,
      note: data.desk.disclaimer,
      count: rules.length,
      rules,
    };
  }

  /**
   * The short form of a rule that an agent reads: its id, what it says, the source's own
   * words and where they are published.
   */
  static brief(rule) {
    return {
      id: rule.id,
      topic: rule.topic,
      says: rule.plain.en,
      quote: rule.quote,
      quote_lang: rule.quote_lang,
      source: `${rule.source.title}, ${rule.source.locator}`,
      url: rule.source.url,
      status: rule.source.status,
    };
  }
}
