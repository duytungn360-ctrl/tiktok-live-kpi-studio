# 🚀 Hướng Dẫn Đẩy TikTok LIVE KPI Studio Lên VPS & Bật Báo Cáo Zalo 08:00 Sáng

## 🛡️ Cam kết an toàn tuyệt đối với dự án `tiktok-idol-manager`
Ứng dụng này được thiết kế **tách biệt hoàn toàn**:
- **Thư mục riêng trên VPS:** `/root/tiktok_kpi_studio` (không đụng `/root/tiktok_studio`).
- **Cổng riêng:** `5178` (không đụng cổng `8080`, `5055`, hay `5000`).
- **Service riêng:** `tiktok-kpi-studio.service` (script cài đặt **không restart và không sửa** `tiktok-web`, `tiktok-tracker`, hay `zalo-gateway`).
- **Dùng chung Zalo Gateway (Port `5055`) an toàn:**
  - Không đăng nhập Zalo lần thứ 2 → **không gây văng phiên / đá WebSocket** của Bot Zalo cũ.
  - Chỉ gọi HTTP read-only `GET /api/zalo/health`, `GET /api/zalo/groups/:companyId` để lấy danh sách nhóm.
  - Gửi tin qua `POST /api/zalo/send` kèm **`strict_group: true`** → chỉ gửi vào **đúng 1 nhóm anh chỉ định**, tuyệt đối không rơi nhầm sang nhóm AGC/Idol khác.
  - Tin nhắn báo cáo **không bắt đầu bằng dấu `#`** → bộ lắng nghe tự động (`selfListen`) của `zalo-gateway` bỏ qua ngay, không kích hoạt bất kỳ lệnh Bot nào.

---

## ⚡ 3 Bước Cài Đặt Trên VPS Linux (Mất ~1 phút)

### Bước 1: Upload gói `tiktok_kpi_studio_vps.zip` lên VPS
Tải file `tiktok_kpi_studio_vps.zip` (đã đóng gói sẵn ngay trong thư mục dự án) lên `/root/` trên VPS bằng WinSCP / MobaXterm / Termius, hoặc chạy lệnh:
```powershell
scp tiktok_kpi_studio_vps.zip root@<IP_VPS>:/root/
```

### Bước 2: Giải nén vào thư mục riêng và chạy script cài đặt
Đăng nhập SSH vào VPS và chạy:
```bash
mkdir -p /root/tiktok_kpi_studio
unzip -o /root/tiktok_kpi_studio_vps.zip -d /root/tiktok_kpi_studio
cd /root/tiktok_kpi_studio
chmod +x deploy_vps_linux.sh
bash deploy_vps_linux.sh
```
*(Nếu anh upload zip ở `/root/tiktok_kpi_studio_vps.zip` thì dùng đúng đường dẫn đó.)*

### Bước 3: Mở giao diện Web & Bật Báo Cáo Tự Động 08:00 Sáng
1. Mở trình duyệt vào: **`http://<IP_VPS>:5178`**
2. Vào tab **`Báo cáo Zalo 08:00`**.
3. Kiểm tra ô trạng thái Zalo Gateway đã hiện **xanh (`Đang hoạt động`)**.
4. Nhấn **"Tải danh sách nhóm từ Zalo"** → Chọn **đúng Nhóm Zalo** anh muốn nhận báo cáo KPI mỗi sáng (hoặc gõ Group ID / Tên nhóm).
5. Bật công tắc **`ĐANG BẬT TỰ ĐỘNG`**, kiểm tra giờ gửi là **`08:00`** (tự tính theo múi giờ **`Asia/Ho_Chi_Minh UTC+7`**, không bị lệch kể cả khi VPS chạy giờ UTC).
6. Nhấn **"Lưu cấu hình lịch 08:00"** → Nhấn **"Gửi thử ngay vào Zalo"** để test nhận tin ngay lập tức!

---

## 🔧 Các lệnh quản trị nhanh trên VPS
```bash
# Kiểm tra service đang chạy
sudo systemctl status tiktok-kpi-studio

# Xem log gửi báo cáo 08:00 sáng
sudo journalctl -u tiktok-kpi-studio -f

# Khởi động lại riêng KPI Studio (0 ảnh hưởng tới tiktok-idol-manager)
sudo systemctl restart tiktok-kpi-studio
```

> **Dữ liệu của app được lưu cố định trên VPS tại:** `/root/tiktok_kpi_studio/data/` (`datasets.json`, `zalo_report_config.json`, `zalo_report_state.json`). Khi cập nhật code sau này, chỉ cần giải nén đè rồi `systemctl restart tiktok-kpi-studio`, toàn bộ dữ liệu KPI và cấu hình Zalo được giữ nguyên 100%.
