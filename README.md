# TikTok LIVE KPI Studio — Phân Tích KPI Từng Ngày & Từng Tháng

Ứng dụng quản trị & phân tích KPI chuyên biệt cho đại lý TikTok LIVE (`[VN] 2026 Fee Policy`), được nạp sẵn dữ liệu thực tế tháng 11/2026 của đại lý `samedia2312` (`$509.96` | `708,191 KC`).

## Tính năng chính
1. **Tổng quan & Giải pháp tự động**: Tính chính xác 7 Quỹ thưởng khích lệ theo chính sách VN 2026, tự động quét các điểm cận ngưỡng (Tăng bậc, Năng động, Hiệu ứng Domino Quỹ 3 Doanh thu, Ngôi sao) và tạo sẵn tin nhắn nhắc Idol.
2. **Phân tích Từng Ngày**: Biểu đồ Kim cương/PK/Giờ LIVE theo ngày, tính tốc độ (Pace) cần đạt mỗi ngày để chạm mốc 80%/90%/100%, **Bản đồ chuyên cần 30 ngày** (chuỗi ngày hợp lệ & 20 ngày Ngôi sao), và bảng nhập nhật ký ngày tự động cập nhật lại toàn bộ thưởng tháng.
3. **Phân tích Từng Tháng**: So sánh đa tháng (Tháng 10 → 11 → 12/2026+), Ma trận phong độ Idol MoM, và nút **Tạo tháng kế tiếp** tự động chuyển Bậc nền sang tháng sau.
4. **Mô phỏng "What-If"**: 3 kịch bản chốt thưởng 1-click (Sprint 48h Cấp 2, Đột phá Cấp 3, Full 100%) + tùy chỉnh từng Idol để xem ngay thưởng tăng thêm & ROI.
5. **Dữ liệu & Excel**: Nhập/Xuất file Excel (`.xlsx`, 4 sheet báo cáo), Dán nhanh dữ liệu từ TikTok Backstage (hỗ trợ cả chế độ số cộng dồn tự tính chênh lệch ngày hôm nay), và sao lưu JSON.

## Cách chạy
- Nhấn đúp file `start-app.bat`, hoặc chạy lệnh:
```bash
npm run dev
```
Sau đó mở trình duyệt tại `http://127.0.0.1:5178`.
