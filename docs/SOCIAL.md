# Posts for X, Telegram and Facebook

Ready to paste. Each post names the card to attach (`docs/media/social/`). The sites already
carry these cards as link previews, so a bare link also shows the card on X, Telegram,
Facebook and Slack.

Every figure here is sourced
in [RESEARCH.md](RESEARCH.md) or measured in [TEST_REPORT.md](TEST_REPORT.md); change a
number only together with its source.

## X: a thread of four (English)

**1/4** · attach `soi.png`

> 605,906 Vietnamese work in Japan, the largest group of foreign workers there. Many pay far more than the rules allow before they leave.
>
> I built Soi: hold a work-abroad contract up to the light before you sign.
>
> https://soi-light-table.pages.dev

**2/4** · attach `desk-vn.png`

> An agent in your own browser reads the contract. Names and passport numbers become tags first.
>
> Then it asks independent rules desks on other websites what Vietnam and Japan publish. A card shows the exact words before anything leaves.

**3/4** · attach `agency.png`

> It also asks the agency's own assistant what a worker pays, and the agency never sees the question.
>
> In the sample, its assistant says 3,600 USD. Its contract says 6,300.
>
> The model only reads. Code does every comparison.

**4/4** · attach `desk-jp.png`

> The desks are built with Desk Kit, open source: anyone who can quote a rule can publish one that any agentic website can ask.
>
> Demo: https://youtu.be/cOQUxIO8oA0
> Code: https://github.com/duongnq2798/soi-light-table
>
> Built for the Open Agentic Web Challenge.

## X: one post (English)

attach `soi.png`

> Is this contract safe to sign?
>
> Soi reads a work-abroad contract in your browser, asks independent rules desks what Vietnam and Japan publish, and marks every term that differs. The agency never learns you checked.
>
> https://soi-light-table.pages.dev · demo https://youtu.be/cOQUxIO8oA0

## Telegram or Facebook (Tiếng Việt)

attach `soi.png`

> **Hợp đồng này có an toàn để ký không?**
>
> Theo Bộ Y tế, Lao động và Phúc lợi Nhật Bản, có 605.906 lao động Việt Nam đang làm việc ở Nhật (tháng 10/2025), đông nhất trong các nước. Theo khảo sát năm 2022 của Cơ quan Quản lý Xuất nhập cảnh Nhật Bản, thực tập sinh Việt Nam đã trả trung bình 688.143 yên cho công ty phái cử hoặc môi giới trước khi sang Nhật.
>
> Mình làm **Soi** (soi hợp đồng dưới đèn): một trang web đọc hợp đồng ngay trong trình duyệt của bạn, hỏi hai bàn quy định độc lập xem luật Việt Nam và Nhật Bản viết gì, rồi đánh dấu từng điều khoản khác với quy định đã công bố. Tên và số hộ chiếu được thay bằng nhãn trước khi gửi đi đâu. Công ty phái cử không biết bạn đã kiểm tra.
>
> Kết quả là một trang câu hỏi bằng tiếng Việt để hỏi trước khi ký, in ra được.
>
> Dùng thử, không cần đăng ký: https://soi-light-table.pages.dev
> Video: https://youtu.be/cOQUxIO8oA0
>
> Soi không phải tư vấn pháp lý. Hai bàn quy định là bản cộng đồng, không chính thức; mỗi quy định đều trích nguyên văn và có đường dẫn đến nguồn.

## Telegram (English, for developer groups)

attach `desk-vn.png`

> Soi is my entry for the Open Agentic Web Challenge: four static sites on four origins that work together in one browser tab.
>
> • Soi, the light table: reads a contract with a real model, and refuses any number not written in the clause it cites.
> • Two rules desks, Vietnam and Japan, built with Desk Kit: one JSON file of sourced rules becomes a callable agentic website.
> • A fictional agency whose own assistant runs in the worker's tab, so it never sees who asked.
>
> Every request to another site goes through a consent card that shows the exact words. Code, not the model, compares and settles the negotiation.
>
> Live: https://soi-light-table.pages.dev
> Code: https://github.com/duongnq2798/soi-light-table
> Demo: https://youtu.be/cOQUxIO8oA0

## Card sizes

All four are 2400 × 1260 PNG (1200 × 630 at 2×), under X's 5 MB limit. Redraw them with
`node tools/cards.mjs` after the data they show changes.
