# bot-vang-btc-eth

Bot PAPER (lệnh giả) cho vàng, BTC, ETH trên dữ liệu Binance Futures. Không đặt lệnh thật.

## Phần nào miễn phí

- Biểu đồ, 23 chỉ báo, tự chọn chỉ báo, **bot tự học (máy học)**: chạy ngay trên điện thoại, không tốn tiền.
- Nút và bot **AI đọc biểu đồ**: dùng AI miễn phí của Cloudflare (Workers AI), không cần thẻ, không cần khoá. Hết lượt trong ngày thì báo lỗi, có lượt mới lúc 00:00 UTC.

## Bot tự học làm gì

Học từ khoảng 4.500 nến của từng mã, từng khung: trong 23 chỉ báo (và vài đặc điểm nến) cái nào nên theo, cái nào nên làm ngược. Nó chỉ báo lệnh khi phần nến chưa học vẫn có lãi sau phí. Kết quả quá khứ không bảo đảm tương lai.

## Cài đặt trên Cloudflare (Settings → Variables and Secrets)

| Tên | Loại | Dùng để |
| --- | --- | --- |
| PASS | Secret | Mật khẩu mở trang |
| TG_TOKEN, TG_CHAT | Secret | Gửi Telegram |
| AI_LIMIT | Variable, không bắt buộc | Số lần hỏi AI tối đa mỗi ngày, mặc định 30 |
| ANTHROPIC_KEY | Secret, không bắt buộc | Muốn dùng Claude (trả phí) thay cho AI miễn phí |

Không chép khoá hay mật khẩu vào mã nguồn.
