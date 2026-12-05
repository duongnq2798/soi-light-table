// Takes the people out of a contract before any model reads it.
//
// The page keeps the original text. Everything an agent, a model provider or another site
// can see goes through here first: names the visitor marked, document numbers, phone
// numbers, e-mail addresses and dates of birth become neutral tags such as [WORKER].
// Pure code, so a test can show exactly what leaves and what stays.

export class Redactor {
  // Order matters: longer, more specific patterns first.
  static PATTERNS = [
    { tag: "EMAIL", re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
    // Passport / ID / residence-card style numbers: a letter block followed by 6+ digits, or 9-12 digits alone.
    { tag: "ID-NUMBER", re: /\b[A-Z]{1,2}\d{6,9}\b/g },
    // Digits-only document numbers count only after a document label, so that money
    // amounts written without separators are never mistaken for them.
    { tag: "ID-NUMBER", re: /((?:hộ chiếu|passport|CCCD|CMND|căn cước|旅券|在留カード)[^\d\n]{0,24})(\d{8,12})\b/giu, keep: 1 },
    // Phone numbers: +84 / 0-leading groups. Never starts in the middle of a number.
    { tag: "PHONE", re: /(?<![\d.,])(?:\+\d{1,3}[\s.-]?)?(?:\(?0\d{1,3}\)?[\s.-]?)\d{3,4}[\s.-]?\d{3,4}\b/g },
    // Dates of birth written after a birth label (Vietnamese, English, Japanese).
    { tag: "BIRTH-DATE", re: /((?:sinh ngày|ngày sinh|date of birth|born on|生年月日)[:：]?\s*)(\d{1,4}[\/.\-年]\d{1,2}[\/.\-月]\d{1,4}日?)/gi, keep: 1 },
  ];

  /**
   * Redact one text.
   *
   * :param text: The original text.
   * :param names: [{value, tag}] strings the visitor's contract names, such as the worker
   *     and the agency, each with the tag that replaces it.
   * :return: {text, removed: [{tag, count}]}.
   */
  static redact(text, names = []) {
    let out = String(text);
    const counts = new Map();
    const bump = (tag) => counts.set(tag, (counts.get(tag) || 0) + 1);
    // Longest names first, so "Nguyễn Văn An" goes before "An".
    const sorted = [...names].filter((n) => n.value && n.value.trim().length >= 2)
      .sort((a, b) => b.value.length - a.value.length);
    for (const name of sorted) {
      const re = new RegExp(Redactor.escape(name.value.trim()), "giu");
      out = out.replace(re, () => { bump(name.tag); return `[${name.tag}]`; });
    }
    for (const pattern of Redactor.PATTERNS) {
      out = out.replace(pattern.re, (...match) => {
        bump(pattern.tag);
        return pattern.keep ? `${match[pattern.keep]}[${pattern.tag}]` : `[${pattern.tag}]`;
      });
    }
    return { text: out, removed: [...counts].map(([tag, count]) => ({ tag, count })) };
  }

  /**
   * Say whether a text that is about to leave the page still carries something private.
   *
   * :param text: The outgoing text, such as a request to another site.
   * :param names: The same list redact() takes.
   * :return: The first reason it must not leave, or null when it is clean.
   */
  static leak(text, names = []) {
    const value = String(text);
    for (const name of names) {
      if (name.value && name.value.trim().length >= 2 && value.toLocaleLowerCase().includes(name.value.trim().toLocaleLowerCase())) {
        return `it contains ${Redactor.article(name.tag)}`;
      }
    }
    for (const pattern of Redactor.PATTERNS) {
      pattern.re.lastIndex = 0;
      if (pattern.re.test(value)) {
        pattern.re.lastIndex = 0;
        return `it contains ${Redactor.article(pattern.tag)}`;
      }
    }
    return null;
  }

  static article(tag) {
    const words = {
      "WORKER": "the worker's name", "AGENCY": "the agency's name", "EMPLOYER": "the employer's name",
      "EMAIL": "an e-mail address", "ID-NUMBER": "a document number", "PHONE": "a phone number", "BIRTH-DATE": "a date of birth",
    };
    return words[tag] || "a private detail";
  }

  static escape(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
}
