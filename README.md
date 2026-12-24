# bot-vang-btc-eth

Bot PAPER (lệnh giả) cho vàng, BTC, ETH trên dữ liệu Binance Futures. Không đặt lệnh thật.

## Cài đặt trên Cloudflare (Settings → Variables and Secrets)

| Tên | Loại | Dùng để |
| --- | --- | --- |
| PASS | Secret | Mật khẩu mở trang |
| TG_TOKEN, TG_CHAT | Secret | Gửi Telegram |
| ANTHROPIC_KEY | Secret | Nút và bot "AI đọc biểu đồ" (tính tiền theo lượt gọi) |
| AI_LIMIT | Variable, không bắt buộc | Số lần hỏi AI tối đa mỗi ngày, mặc định 30 |

Không chép khoá hay mật khẩu vào mã nguồn.
