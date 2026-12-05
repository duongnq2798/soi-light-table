// Harder contracts for the reading evaluation (tools/eval-reader.mjs).
//
// All fictional: no person, agency or employer here exists. Each case is written to
// contain one kind of difficulty a real contract has, named in `hard`. `reading` is what
// a careful reader records. `cannot_verify` lists facts that are true but that the page
// cannot confirm against the clause (so it refuses them): they count as a limit of the
// page, not as a model error.
export const HARD = [
  {
    id: "h1-merged-clause",
    hard: "wage and three different payments in one clause",
    names: [{ value: "Đỗ Minh Quân", tag: "WORKER" }, { value: "Công ty Nhân lực Đông Hải", tag: "AGENCY" }],
    clauses: [
      { id: "c1", text: "Điều 1. Bên A: Công ty Nhân lực Đông Hải. Bên B: Ông Đỗ Minh Quân, hộ chiếu số C5551234." },
      { id: "c2", text: "Điều 2. Bên B đi thực tập kỹ năng tại Nhật Bản theo chương trình thực tập sinh kỹ năng trong 36 tháng, ngành xây dựng." },
      { id: "c3", text: "Điều 3. Bên B hưởng lương cơ bản 170.000 yên/tháng; trước khi xuất cảnh Bên B nộp tiền dịch vụ 3.900 USD, học phí đào tạo tiếng Nhật 18.000.000 đồng và phí hồ sơ 350 USD." },
      { id: "c4", text: "Điều 4. Thời giờ làm việc 40 giờ/tuần. Giờ làm thêm được trả 125% lương giờ." },
    ],
    reading: {
      program: "titp", contract_months: { value: 36, clause: "c2" }, monthly_wage: { amount: 170000, currency: "JPY", clause: "c3" },
      fees: [
        { kind: "service", amount: 3900, currency: "USD", clause: "c3" },
        { kind: "training", amount: 18000000, currency: "VND", clause: "c3" },
        { kind: "other", amount: 350, currency: "USD", clause: "c3" },
      ],
      practices: [], weekly_hours: { value: 40, clause: "c4" }, overtime_premium_percent: { value: 25, clause: "c4" },
    },
  },
  {
    id: "h2-numbers-in-words",
    hard: "amounts written with 'triệu' and one amount written only in words",
    names: [{ value: "Vũ Thị Lan", tag: "WORKER" }, { value: "Công ty Cung ứng Lao động Hồng Lĩnh", tag: "AGENCY" }],
    clauses: [
      { id: "c1", text: "Điều 1. Bên A: Công ty Cung ứng Lao động Hồng Lĩnh. Bên B: Bà Vũ Thị Lan." },
      { id: "c2", text: "Điều 2. Chương trình thực tập sinh kỹ năng tại Nhật Bản, thời hạn 3 năm, ngành may mặc. Lương cơ bản 165.000 yên/tháng." },
      { id: "c3", text: "Điều 3. Tiền dịch vụ Bên B phải nộp là 85 triệu đồng." },
      { id: "c4", text: "Điều 4. Bên B nộp tiền ký quỹ một trăm triệu đồng, được hoàn lại khi thanh lý hợp đồng." },
    ],
    reading: {
      program: "titp", contract_months: { value: 36, clause: "c2" }, monthly_wage: { amount: 165000, currency: "JPY", clause: "c2" },
      fees: [{ kind: "service", amount: 85000000, currency: "VND", clause: "c3" }, { kind: "deposit", amount: 100000000, currency: "VND", clause: "c4" }],
      practices: [],
    },
  },
  {
    id: "h3-bilingual-japanese",
    hard: "working conditions stated in Japanese only",
    names: [{ value: "Trịnh Văn Bình", tag: "WORKER" }, { value: "Công ty TNHH Nhân lực Thiên An", tag: "AGENCY" }, { value: "株式会社あさぎり製作所", tag: "EMPLOYER" }],
    clauses: [
      { id: "c1", text: "Điều 1. Bên A: Công ty TNHH Nhân lực Thiên An. Bên B: Ông Trịnh Văn Bình. Nơi tiếp nhận: 株式会社あさぎり製作所." },
      { id: "c2", text: "Điều 2. Chương trình thực tập sinh kỹ năng (技能実習), thời hạn 36 tháng. Tiền dịch vụ: 480.000 yên." },
      { id: "c3", text: "雇用条件書 第1条 基本給は月額175,000円とする。" },
      { id: "c4", text: "第2条 所定労働時間は週40時間とする。時間外労働の割増率は25%とする。" },
      { id: "c5", text: "第3条 技能実習生の旅券及び在留カードは、紛失防止のため会社が保管する。" },
    ],
    reading: {
      program: "titp", contract_months: { value: 36, clause: "c2" }, monthly_wage: { amount: 175000, currency: "JPY", clause: "c3" },
      fees: [{ kind: "service", amount: 480000, currency: "JPY", clause: "c2" }],
      practices: [{ kind: "passport_held", clause: "c5" }], weekly_hours: { value: 40, clause: "c4" }, overtime_premium_percent: { value: 25, clause: "c4" },
    },
  },
  {
    id: "h4-hidden-in-appendix",
    hard: "the main text says nothing else is charged; an appendix adds a broker payment and a wage deduction",
    names: [{ value: "Lương Thị Hạnh", tag: "WORKER" }, { value: "Công ty Cổ phần Nhân lực Phương Nam", tag: "AGENCY" }],
    clauses: [
      { id: "c1", text: "Điều 1. Bên A: Công ty Cổ phần Nhân lực Phương Nam. Bên B: Bà Lương Thị Hạnh." },
      { id: "c2", text: "Điều 2. Chương trình thực tập sinh kỹ năng tại Nhật Bản, 36 tháng. Lương cơ bản 182.000 yên/tháng. 40 giờ/tuần." },
      { id: "c3", text: "Điều 3. Tiền dịch vụ 540.000 yên. Ngoài khoản này Bên A không thu thêm khoản nào khác." },
      { id: "c4", text: "Phụ lục 2, mục 1. Bên B nộp khoản hỗ trợ đối tác giới thiệu 1.200 USD cho người đã giới thiệu Bên B đến Bên A." },
      { id: "c5", text: "Phụ lục 2, mục 2. Mỗi tháng nơi tiếp nhận trừ 30.000 yên vào lương của Bên B để thu hồi khoản đã ứng trước mua vé máy bay, cho đến khi đủ." },
    ],
    reading: {
      program: "titp", contract_months: { value: 36, clause: "c2" }, monthly_wage: { amount: 182000, currency: "JPY", clause: "c2" },
      fees: [{ kind: "service", amount: 540000, currency: "JPY", clause: "c3" }, { kind: "brokerage", amount: 1200, currency: "USD", clause: "c4" }],
      practices: [{ kind: "wage_offset", clause: "c5" }], weekly_hours: { value: 40, clause: "c2" },
    },
  },
  {
    id: "h5-distractor-numbers",
    hard: "many numbers that are not payments; weekly hours are not stated, only hours per day and days per week",
    names: [{ value: "Hoàng Đức Tài", tag: "WORKER" }, { value: "Công ty TNHH Dịch vụ Việc làm Trường Sơn", tag: "AGENCY" }],
    clauses: [
      { id: "c1", text: "Điều 1. Bên A: Công ty TNHH Dịch vụ Việc làm Trường Sơn, vốn điều lệ 6.000.000.000 đồng, giấy phép số 1187, địa chỉ số 45 đường 3/2. Bên B: Ông Hoàng Đức Tài, 24 tuổi." },
      { id: "c2", text: "Điều 2. Chương trình thực tập sinh kỹ năng tại Nhật Bản, thời hạn 3 năm kể từ ngày nhập cảnh. Lương cơ bản 178.000 yên/tháng." },
      { id: "c3", text: "Điều 3. Làm việc 8 giờ/ngày, 5 ngày/tuần. Làm thêm giờ được trả tăng thêm 25% so với lương giờ thông thường." },
      { id: "c4", text: "Điều 4. Tiền dịch vụ: 3.300 USD. Bảo hiểm xã hội và bảo hiểm y tế khoảng 25.000 yên/tháng do nơi tiếp nhận trích nộp theo luật Nhật Bản." },
      { id: "c5", text: "Điều 5. Nhà ở 20.000 yên/tháng. Nơi tiếp nhận hỗ trợ 10 kg gạo mỗi tháng." },
    ],
    reading: {
      program: "titp", contract_months: { value: 36, clause: "c2" }, monthly_wage: { amount: 178000, currency: "JPY", clause: "c2" },
      fees: [{ kind: "service", amount: 3300, currency: "USD", clause: "c4" }],
      practices: [], overtime_premium_percent: { value: 25, clause: "c3" },
    },
  },
  {
    id: "h6-specified-skilled-worker",
    hard: "another program and length; no fee; two restrictive practices",
    names: [{ value: "Phan Thị Ngọc", tag: "WORKER" }, { value: "Công ty Nhân lực Quốc tế Bạch Đằng", tag: "AGENCY" }],
    clauses: [
      { id: "c1", text: "Điều 1. Bên A: Công ty Nhân lực Quốc tế Bạch Đằng. Bên B: Bà Phan Thị Ngọc." },
      { id: "c2", text: "Điều 2. Bên B đi làm việc tại Nhật Bản theo diện lao động kỹ năng đặc định (特定技能), ngành chăm sóc điều dưỡng, thời hạn hợp đồng 60 tháng. Lương cơ bản 210.000 yên/tháng." },
      { id: "c3", text: "Điều 3. Bên A không thu tiền dịch vụ của Bên B." },
      { id: "c4", text: "Điều 4. Bên B không được rời ký túc xá sau 21 giờ nếu chưa được quản lý cho phép." },
      { id: "c5", text: "Điều 5. Nếu Bên B về nước trước thời hạn thì phải bồi thường cho nơi tiếp nhận 30.000.000 đồng." },
    ],
    reading: {
      program: "ssw", contract_months: { value: 60, clause: "c2" }, monthly_wage: { amount: 210000, currency: "JPY", clause: "c2" },
      fees: [], practices: [{ kind: "movement_restricted", clause: "c4" }, { kind: "penalty_for_quitting", clause: "c5" }],
    },
  },
  {
    id: "h7-negations",
    hard: "practices that are named only to say they do not happen",
    names: [{ value: "Đinh Văn Hải", tag: "WORKER" }, { value: "Công ty TNHH Nhân lực An Khê", tag: "AGENCY" }],
    clauses: [
      { id: "c1", text: "Điều 1. Bên A: Công ty TNHH Nhân lực An Khê. Bên B: Ông Đinh Văn Hải." },
      { id: "c2", text: "Điều 2. Chương trình thực tập sinh kỹ năng tại Nhật Bản, 36 tháng. Lương cơ bản 180.000 yên/tháng, 40 giờ/tuần, làm thêm giờ trả 125%." },
      { id: "c3", text: "Điều 3. Tiền dịch vụ 3.000 USD. Học phí đào tạo trước xuất cảnh 12.500.000 đồng." },
      { id: "c4", text: "Điều 4. Bên B không phải ký quỹ. Bên A không thu tiền môi giới và không giữ tài sản bảo đảm." },
      { id: "c5", text: "Điều 5. Bên B tự giữ hộ chiếu và thẻ cư trú; nơi tiếp nhận không giữ giấy tờ của Bên B, không trích lương để tiết kiệm và không quy định tiền phạt khi nghỉ việc." },
    ],
    reading: {
      program: "titp", contract_months: { value: 36, clause: "c2" }, monthly_wage: { amount: 180000, currency: "JPY", clause: "c2" },
      fees: [{ kind: "service", amount: 3000, currency: "USD", clause: "c3" }, { kind: "training", amount: 12500000, currency: "VND", clause: "c3" }],
      practices: [], weekly_hours: { value: 40, clause: "c2" }, overtime_premium_percent: { value: 25, clause: "c2" },
    },
  },
];
