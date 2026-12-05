// Sample contracts and the exchange table.
//
// Both samples are fictional. No person, agency or employer named here exists. The first
// is a composite of practices that workers report (fees above the ceiling, deposits,
// passports kept); the second is a contract with nothing to raise. Each clause has the
// Vietnamese text an agent reads and an English rendering for readers who need one.
//
// `reading` is how a careful reader fills in the terms. The page's keyless demo uses it
// in place of a model, and says so; with a key, a model reads the text itself and the
// page checks every number it reports against the clause it cites.

// Exchange rates: units of each currency per 1 JPY, read once from the source below.
// They are used only to compare a fee in one currency with a limit in another, and the
// page shows the rate next to every converted figure.
export const FX = {
  base: "JPY",
  per: { USD: 0.006222, VND: 162.246973 },
  date: "2026-12-05",
  source: "exchangerate-api.com (open.er-api.com), base JPY",
};

export const SAMPLES = [
  {
    id: "offer-with-problems",
    label: { en: "An offer with problems", vi: "Một hợp đồng có vấn đề" },
    title: {
      en: "Contract for technical intern training in Japan (fictional sample)",
      vi: "Hợp đồng đưa người lao động đi thực tập kỹ năng tại Nhật Bản (mẫu hư cấu)",
    },
    lang: "vi",
    names: [
      { value: "Lê Văn Khoa", tag: "WORKER" },
      { value: "Công ty Cổ phần Cung ứng Nhân lực Bến Mới", tag: "AGENCY" },
      { value: "Bến Mới", tag: "AGENCY" },
      { value: "Công ty TNHH Cơ khí Hoshizora", tag: "EMPLOYER" },
      { value: "Hoshizora", tag: "EMPLOYER" },
    ],
    clauses: [
      { id: "c1",
        text: "Điều 1. Các bên. Bên A: Công ty Cổ phần Cung ứng Nhân lực Bến Mới (doanh nghiệp dịch vụ). Bên B: Ông Lê Văn Khoa, sinh ngày 14/08/2003, hộ chiếu số C7654321, điện thoại 090 555 0142.",
        en: "Article 1. Parties. Party A: Bến Mới Manpower Supply JSC (the sending enterprise). Party B: Mr Lê Văn Khoa, born 14/08/2003, passport no. C7654321, telephone 090 555 0142." },
      { id: "c2",
        text: "Điều 2. Chương trình. Bên B đi thực tập kỹ năng tại Nhật Bản theo chương trình thực tập sinh kỹ năng, thời hạn hợp đồng 36 tháng, tại Công ty TNHH Cơ khí Hoshizora, tỉnh Aichi. Công việc: gia công cơ khí.",
        en: "Article 2. Program. Party B goes to Japan under the technical intern training program for a contract term of 36 months, at Hoshizora Machining Co., Ltd., Aichi Prefecture. Work: metal machining." },
      { id: "c3",
        text: "Điều 3. Tiền lương. Tiền lương cơ bản là 180.000 yên/tháng, trả vào ngày 25 hằng tháng.",
        en: "Article 3. Wage. The basic wage is 180,000 yen per month, paid on the 25th of each month." },
      { id: "c4",
        text: "Điều 4. Thời giờ làm việc. 44 giờ/tuần, từ thứ Hai đến thứ Bảy.",
        en: "Article 4. Working hours. 44 hours per week, Monday to Saturday." },
      { id: "c5",
        text: "Điều 5. Làm thêm giờ. Giờ làm thêm được trả bằng 110% tiền lương giờ thông thường.",
        en: "Article 5. Overtime. Overtime hours are paid at 110% of the normal hourly wage." },
      { id: "c6",
        text: "Điều 6. Tiền dịch vụ. Bên B nộp cho Bên A tiền dịch vụ 4.800 USD trước ngày xuất cảnh.",
        en: "Article 6. Service charge. Party B pays Party A a service charge of 4,800 USD before departure." },
      { id: "c7",
        text: "Điều 7. Tiền môi giới. Bên B nộp tiền môi giới 1.500 USD để Bên A chi trả cho bên giới thiệu.",
        en: "Article 7. Brokerage fee. Party B pays a brokerage fee of 1,500 USD, which Party A passes to the introducer." },
      { id: "c8",
        text: "Điều 8. Tiền ký quỹ. Bên B nộp tiền ký quỹ 3.000 USD bằng tiền mặt cho Bên A. Khoản này được hoàn trả khi Bên B hoàn thành hợp đồng.",
        en: "Article 8. Deposit. Party B pays Party A a deposit of 3,000 USD in cash. It is returned when Party B completes the contract." },
      { id: "c9",
        text: "Điều 9. Bảo đảm. Gia đình Bên B giao cho Bên A giữ giấy chứng nhận quyền sử dụng đất làm bảo đảm cho đến khi Bên B về nước.",
        en: "Article 9. Security. Party B's family hands Party A their land-use right certificate to hold as security until Party B returns home." },
      { id: "c10",
        text: "Điều 10. Bồi thường. Theo quy định của nơi tiếp nhận, nếu thực tập sinh bỏ việc trước thời hạn thì phải bồi thường 500.000 yên.",
        en: "Article 10. Compensation. Under the receiving company's rules, a trainee who leaves before the end of the term must pay 500,000 yen in compensation." },
      { id: "c11",
        text: "Điều 11. Giấy tờ. Nơi tiếp nhận giữ hộ chiếu và thẻ cư trú của thực tập sinh để quản lý trong suốt thời gian thực tập.",
        en: "Article 11. Documents. The receiving company keeps the trainee's passport and residence card for safekeeping throughout the training." },
      { id: "c12",
        text: "Điều 12. Tiết kiệm. Mỗi tháng nơi tiếp nhận trích 20.000 yên tiền lương để gửi tiết kiệm bắt buộc, trả lại khi thực tập sinh về nước.",
        en: "Article 12. Savings. Each month the receiving company withholds 20,000 yen of wages as compulsory savings, returned when the trainee goes home." },
      { id: "c13",
        text: "Điều 13. Nhà ở. Tiền nhà ở là 15.000 yên/tháng; điện, nước tính theo thực tế sử dụng.",
        en: "Article 13. Housing. Rent is 15,000 yen per month; electricity and water are charged as used." },
      { id: "c14",
        text: "Điều 14. Bảo hiểm. Thực tập sinh được tham gia bảo hiểm xã hội và bảo hiểm y tế theo quy định của Nhật Bản.",
        en: "Article 14. Insurance. The trainee is enrolled in social insurance and health insurance as Japanese rules require." },
    ],
    reading: {
      program: "titp",
      contract_months: { value: 36, clause: "c2" },
      monthly_wage: { amount: 180000, currency: "JPY", clause: "c3" },
      weekly_hours: { value: 44, clause: "c4" },
      overtime_premium_percent: { value: 10, clause: "c5" },
      fees: [
        { kind: "service", amount: 4800, currency: "USD", clause: "c6" },
        { kind: "brokerage", amount: 1500, currency: "USD", clause: "c7" },
        { kind: "deposit", amount: 3000, currency: "USD", clause: "c8" },
      ],
      practices: [
        { kind: "other_security", clause: "c9" },
        { kind: "penalty_for_quitting", clause: "c10" },
        { kind: "passport_held", clause: "c11" },
        { kind: "forced_savings", clause: "c12" },
      ],
    },
  },
  {
    id: "clean-offer",
    label: { en: "An offer with nothing to raise", vi: "Một hợp đồng không có gì phải hỏi lại" },
    title: {
      en: "Contract for technical intern training in Japan (fictional sample)",
      vi: "Hợp đồng đưa người lao động đi thực tập kỹ năng tại Nhật Bản (mẫu hư cấu)",
    },
    lang: "vi",
    names: [
      { value: "Phạm Thị Hòa", tag: "WORKER" },
      { value: "Công ty TNHH Nhân lực Sông Lam", tag: "AGENCY" },
      { value: "Sông Lam", tag: "AGENCY" },
      { value: "Công ty Thực phẩm Minato", tag: "EMPLOYER" },
      { value: "Minato", tag: "EMPLOYER" },
    ],
    clauses: [
      { id: "c1",
        text: "Điều 1. Các bên. Bên A: Công ty TNHH Nhân lực Sông Lam (doanh nghiệp dịch vụ). Bên B: Bà Phạm Thị Hòa, sinh ngày 02/11/2002, hộ chiếu số C2468135.",
        en: "Article 1. Parties. Party A: Sông Lam Manpower Co., Ltd. (the sending enterprise). Party B: Ms Phạm Thị Hòa, born 02/11/2002, passport no. C2468135." },
      { id: "c2",
        text: "Điều 2. Chương trình. Bên B đi thực tập kỹ năng tại Nhật Bản theo chương trình thực tập sinh kỹ năng, thời hạn hợp đồng 36 tháng, tại Công ty Thực phẩm Minato, tỉnh Shizuoka. Công việc: chế biến thực phẩm.",
        en: "Article 2. Program. Party B goes to Japan under the technical intern training program for a contract term of 36 months, at Minato Foods, Shizuoka Prefecture. Work: food processing." },
      { id: "c3",
        text: "Điều 3. Tiền lương. Tiền lương cơ bản là 185.000 yên/tháng, trả đầy đủ, trực tiếp cho thực tập sinh.",
        en: "Article 3. Wage. The basic wage is 185,000 yen per month, paid in full and directly to the trainee." },
      { id: "c4",
        text: "Điều 4. Thời giờ làm việc. 40 giờ/tuần, 8 giờ/ngày, nghỉ thứ Bảy và Chủ nhật.",
        en: "Article 4. Working hours. 40 hours per week, 8 hours per day, Saturdays and Sundays off." },
      { id: "c5",
        text: "Điều 5. Làm thêm giờ. Giờ làm thêm được trả bằng 125% tiền lương giờ thông thường.",
        en: "Article 5. Overtime. Overtime hours are paid at 125% of the normal hourly wage." },
      { id: "c6",
        text: "Điều 6. Tiền dịch vụ. Bên B nộp cho Bên A tiền dịch vụ 555.000 yên sau khi hợp đồng này được ký.",
        en: "Article 6. Service charge. Party B pays Party A a service charge of 555,000 yen after this contract is signed." },
      { id: "c7",
        text: "Điều 7. Các khoản khác. Bên A không thu tiền môi giới, không yêu cầu ký quỹ và không giữ tài sản bảo đảm nào của Bên B hay gia đình.",
        en: "Article 7. Other amounts. Party A collects no brokerage fee, asks for no deposit and holds no security from Party B or the family." },
      { id: "c8",
        text: "Điều 8. Giấy tờ. Thực tập sinh tự giữ hộ chiếu và thẻ cư trú của mình.",
        en: "Article 8. Documents. The trainee keeps their own passport and residence card." },
      { id: "c9",
        text: "Điều 9. Nhà ở. Tiền nhà ở là 18.000 yên/tháng; điện, nước tính theo thực tế sử dụng.",
        en: "Article 9. Housing. Rent is 18,000 yen per month; electricity and water are charged as used." },
      { id: "c10",
        text: "Điều 10. Bảo hiểm. Thực tập sinh được tham gia bảo hiểm xã hội và bảo hiểm y tế theo quy định của Nhật Bản.",
        en: "Article 10. Insurance. The trainee is enrolled in social insurance and health insurance as Japanese rules require." },
    ],
    reading: {
      program: "titp",
      contract_months: { value: 36, clause: "c2" },
      monthly_wage: { amount: 185000, currency: "JPY", clause: "c3" },
      weekly_hours: { value: 40, clause: "c4" },
      overtime_premium_percent: { value: 25, clause: "c5" },
      fees: [{ kind: "service", amount: 555000, currency: "JPY", clause: "c6" }],
      practices: [],
    },
  },
];

export function sampleById(id) {
  return SAMPLES.find((sample) => sample.id === id) || null;
}
