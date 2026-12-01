#!/bin/bash
# ══════════════════════════════════════════════════════════════════════
# SCRIPT CÀI ĐẶT TIKTOK LIVE KPI STUDIO LÊN VPS LINUX (CỔNG 5178)
#
# CAM KẾT CÁCH LY TUYỆT ĐỐI:
#   - Chạy độc lập trong thư mục riêng (VD: /root/tiktok_kpi_studio)
#   - Service riêng: tiktok-kpi-studio.service (Port 5178)
#   - KHÔNG đụng chạm, KHÔNG sửa, KHÔNG restart:
#       + tiktok-web.service (Port 8080)
#       + tiktok-tracker.service
#       + zalo-gateway.service (Port 5055)
#   - Chỉ gọi HTTP API tới http://127.0.0.1:5055 để đọc nhóm & gửi tin báo cáo 08:00
# ══════════════════════════════════════════════════════════════════════

set -e

APP_DIR=$(pwd)
SERVICE_NAME="tiktok-kpi-studio"
PORT="${PORT:-5178}"
ZALO_GW_URL="${ZALO_GATEWAY_URL:-http://127.0.0.1:5055}"

echo "======================================================================"
echo "  🚀 CÀI ĐẶT TIKTOK LIVE KPI STUDIO (PORT ${PORT})"
echo "  📂 Thư mục: ${APP_DIR}"
echo "  📱 Zalo Gateway dùng chung (chỉ đọc/gửi HTTP): ${ZALO_GW_URL}"
echo "======================================================================"

echo "[1/5] Kiểm tra Node.js..."
if ! command -v node &> /dev/null; then
    echo "  -> Đang cài Node.js 20 LTS..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs
fi
NODE_PATH=$(which node)
echo "  -> Node: $(node -v) (${NODE_PATH})"

echo "[2/5] Cài đặt thư viện production cho KPI Studio..."
if [ -f "dist-server/server.mjs" ] && [ -d "dist" ]; then
    npm install --omit=dev
else
    npm install
    npm run build
fi

mkdir -p "${APP_DIR}/data"

echo "[3/5] Tạo Systemd Service độc lập: ${SERVICE_NAME}.service..."
SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"
sudo bash -c "cat > ${SERVICE_FILE}" <<EOL
[Unit]
Description=TikTok LIVE KPI Studio (Daily/Monthly Analytics & 08:00 Zalo Report)
After=network.target

[Service]
Type=simple
User=$(whoami)
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
Environment=PORT=${PORT}
Environment=HOST=0.0.0.0
Environment=TZ=Asia/Ho_Chi_Minh
Environment=ZALO_GATEWAY_URL=${ZALO_GW_URL}
ExecStart=${NODE_PATH} ${APP_DIR}/dist-server/server.mjs
Restart=always
RestartSec=3
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOL

echo "[4/5] Mở cổng tường lửa ${PORT} (nếu dùng UFW)..."
if command -v ufw > /dev/null; then
    sudo ufw allow ${PORT}/tcp || true
fi

echo "[5/5] Kích hoạt & khởi chạy ${SERVICE_NAME}.service..."
sudo systemctl daemon-reload
sudo systemctl enable "${SERVICE_NAME}.service"
sudo systemctl restart "${SERVICE_NAME}.service"
sleep 2

echo ""
echo "🔍 Kiểm tra nhanh (chỉ đọc) Zalo Gateway hiện có tại ${ZALO_GW_URL}:"
if curl -fsS --max-time 3 "${ZALO_GW_URL}/api/zalo/health" > /dev/null 2>&1; then
    echo "  ✅ Zalo Gateway (Port 5055) đang ONLINE — Sẵn sàng gửi báo cáo 08:00 sáng!"
else
    echo "  ⚠️ Chưa thấy Zalo Gateway phản hồi ở ${ZALO_GW_URL} (hãy kiểm tra dịch vụ zalo-gateway)."
fi

PUB_IP=$(curl -s --max-time 3 ifconfig.me || curl -s --max-time 3 icanhazip.com || echo "VPS_IP")
echo ""
echo "======================================================================"
echo "  🎉 CÀI ĐẶT THÀNH CÔNG TIKTOK LIVE KPI STUDIO!"
echo "  🌐 Truy cập Web:     http://${PUB_IP}:${PORT}"
echo "  📱 Cài đặt Zalo 8h:  Mở tab 'Báo cáo Zalo 08:00' -> Chọn nhóm -> Bật tự động"
echo "----------------------------------------------------------------------"
echo "  Xem trạng thái: sudo systemctl status ${SERVICE_NAME}"
echo "  Xem log 08:00:  sudo journalctl -u ${SERVICE_NAME} -f"
echo "  Khởi động lại:  sudo systemctl restart ${SERVICE_NAME}"
echo "======================================================================"
