// Published figures the page quotes beside its photos, each with its source, and the people
// who took the photos. Figures come from docs/RESEARCH.md section 5 ("Verified from primary"
// or from a government copy); the page formats them, never retypes them.

export const FACTS = {
  vn_workers_in_japan: {
    value: 605906,
    source: {
      en: "Ministry of Health, Labour and Welfare (Japan): foreign workers at the end of October 2025, released January 2026",
      vi: "Bộ Y tế, Lao động và Phúc lợi Nhật Bản: lao động nước ngoài đến cuối tháng 10/2025, công bố tháng 1/2026",
    },
  },
  vn_intern_fee_average: {
    value: 688143,
    currency: "JPY",
    respondents: 659,
    source: {
      en: "Immigration Services Agency of Japan, survey of technical intern trainees, July 2022",
      vi: "Cục Quản lý Xuất nhập cảnh Nhật Bản, khảo sát thực tập sinh kỹ năng, tháng 7/2022",
    },
  },
};

// Free licences (Pexels License, Unsplash License). Credit is not required; it is given.
export const PHOTOS = [
  { file: "worker", by: "Mikhail Nilov", site: "Pexels", url: "https://www.pexels.com/photo/a-woman-holding-white-printer-paper-6963856/" },
  { file: "family", by: "Oanh MJ", site: "Unsplash", url: "https://unsplash.com/photos/8uhVTxlbBd4" },
  { file: "grid-flower-woman", by: "Felix Schickel", site: "Pexels", url: "https://www.pexels.com/photo/vietnamese-woman-in-flower-garden-smiling-36838405/" },
  { file: "grid-flower-farmer", by: "Felix Schickel", site: "Pexels", url: "https://www.pexels.com/photo/vietnamese-flower-farmer-amid-yellow-blossoms-36838401/" },
  { file: "grid-embroidery", by: "Hussain Badshah", site: "Pexels", url: "https://www.pexels.com/photo/skilled-vietnamese-artisan-in-da-nang-workshop-39122835/" },
  { file: "grid-textile", by: "Quang Nguyen Vinh", site: "Pexels", url: "https://www.pexels.com/photo/asian-woman-working-in-textile-factory-setting-up-threads-33326541/" },
  { file: "grid-metal", by: "Yulia Rozanova", site: "Pexels", url: "https://www.pexels.com/photo/woman-cutting-metal-2982146/" },
  { file: "grid-workshop", by: "Ryan Le", site: "Unsplash", url: "https://unsplash.com/photos/fhg7cdsfDOE" },
];
