# Hệ Thống Chăm Bón Cây Tự Động Cho Vườn Rau Sạch

Demo mô phỏng hệ thống IoT chăm sóc vườn rau tự động gồm ESP32 trên Wokwi, backend Node.js + Express.js + SQLite và web dashboard React + Vite + TypeScript.

## Kiến Trúc Hệ Thống

- **Wokwi ESP32** đọc cảm biến DHT22 và 4 biến trở mô phỏng độ ẩm đất, mực nước, EC/TDS.
- **Backend Node.js** cung cấp REST API, lưu dữ liệu bằng SQLite, chạy thuật toán tưới tự động và trả lệnh điều khiển cho ESP32.
- **React Dashboard** gọi REST API để hiển thị dữ liệu, biểu đồ, lịch sử và điều khiển tưới.

## Công Nghệ Sử Dụng

- ESP32 Arduino C++ trên Wokwi.
- Node.js, Express.js, CORS.
- SQLite qua `node:sqlite`.
- React, Vite, TypeScript.
- Tailwind CSS.
- Recharts.

## Sơ Đồ Luồng Dữ Liệu

```txt
ESP32 Wokwi
  -> POST /api/iot/sensor-data
Backend Node.js + SQLite
  -> lưu sensor_history, system_status, zones
  -> chạy thuật toán tưới tự động
ESP32 Wokwi
  <- GET /api/iot/commands
Web Dashboard
  <-> REST API backend
```

## Cấu Trúc Thư Mục

```txt
project-root/
  client/   React + Vite + TypeScript + Tailwind + Recharts
  server/   Node.js + Express.js + SQLite + REST API
  wokwi/    sketch.ino, diagram.json, libraries.txt, README.md
  README.md
```

## Cài Đặt

Yêu cầu Node.js 24 trở lên vì backend dùng SQLite tích hợp `node:sqlite`.

```powershell
cd C:\Users\Admin\OneDrive\Desktop\IoT
npm --prefix server install
npm --prefix client install
```

## Chạy Backend

```powershell
npm --prefix server run dev
```

Backend chạy tại:

```txt
http://localhost:3001
```

Kiểm tra nhanh:

```txt
http://localhost:3001/health
http://localhost:3001/api/dashboard
```

## Chạy Frontend

Mở terminal khác:

```powershell
npm --prefix client run dev
```

Dashboard chạy tại:

```txt
http://localhost:5173
```

Nếu backend đổi cổng hoặc deploy online, tạo `client/.env`:

```txt
VITE_API_URL=http://localhost:3001
```

## Mở Mạch Trên Wokwi

1. Tạo project ESP32 Arduino trên Wokwi.
2. Dán nội dung `wokwi/sketch.ino` vào file sketch.
3. Dán nội dung `wokwi/diagram.json` vào diagram.
4. Thêm thư viện trong `wokwi/libraries.txt`:

```txt
DHT sensor library
Adafruit Unified Sensor
```

5. Start simulation và mở Serial Monitor.

## Cấu Hình URL Backend Trong ESP32

Trong `wokwi/sketch.ino`, đổi:

```cpp
const char *backendUrl = "http://host.wokwi.internal:3001";
```

Nếu chạy Node.js local với Wokwi web, cần **Wokwi Private IoT Gateway** hoặc cần deploy backend ra URL công khai. Khi dùng Private Gateway, đặt `backendUrl` thành:

```cpp
const char *backendUrl = "http://host.wokwi.internal:3001";
```

Không dùng `localhost` trong ESP32, vì `localhost` là chính thiết bị ESP32 mô phỏng.

Tài liệu Wokwi Private IoT Gateway: https://docs.wokwi.com/guides/esp32-wifi#the-private-gateway

## API Chính

- `GET /api/dashboard`
- `POST /api/iot/sensor-data`
- `GET /api/iot/commands`
- `GET /api/zones`
- `PUT /api/zones/:id`
- `GET /api/plant-types`
- `PUT /api/plant-types/:id`
- `GET /api/sensors/latest`
- `GET /api/sensors/history`
- `POST /api/control/auto`
- `POST /api/control/water/:zoneId`
- `POST /api/control/stop-all`
- `POST /api/control/refill-water`
- `POST /api/control/add-nutrient`
- `GET /api/logs`

## Thuật Toán Tưới Tự Động

Khi `auto_mode = true`:

- Nếu mực nước dưới 5%, backend tắt toàn bộ bơm và van.
- Nếu mực nước dưới 15%, backend ghi cảnh báo bồn nước sắp cạn.
- Nếu độ ẩm đất của khu thấp hơn ngưỡng tối thiểu, backend bật van khu đó và bật bơm.
- Nếu độ ẩm đất đạt ngưỡng tối đa, backend tắt van khu đó.
- Nếu không còn van nào bật, backend tắt bơm.

## Dữ Liệu Mẫu

Loại cây:

- Rau cải: 45% - 70%, dinh dưỡng 5ml/lít.
- Xà lách: 50% - 75%, dinh dưỡng 4ml/lít.
- Rau muống: 60% - 85%, dinh dưỡng 6ml/lít.
- Cà chua: 40% - 65%, dinh dưỡng 8ml/lít.

Khu vực:

- Khu A: Rau cải.
- Khu B: Xà lách.

## Hướng Dẫn Demo Trước Giảng Viên

1. Chạy backend và frontend.
2. Mở dashboard tại `http://localhost:5173`.
3. Mở Wokwi, chỉnh đúng `backendUrl`, start simulation.
4. Xoay biến trở độ ẩm đất Khu A hoặc Khu B xuống thấp hơn ngưỡng.
5. Quan sát dashboard chuyển trạng thái `Cần tưới` hoặc `Đang tưới`.
6. Quan sát LED bơm/van trên Wokwi bật theo lệnh backend.
7. Bấm trang Điều khiển để bật/tắt tự động, tưới thủ công từng khu hoặc dừng toàn bộ.
8. Mở trang Biểu đồ để xem lịch sử cảm biến.
9. Mở trang Lịch sử để xem log tưới, cảnh báo và bổ sung dinh dưỡng.

## Tiêu Chí Hoàn Thành Hiện Có

- Backend chạy bằng `npm --prefix server install` và `npm --prefix server run dev`.
- Frontend chạy bằng `npm --prefix client install` và `npm --prefix client run dev`.
- Wokwi có ESP32, DHT22, 4 biến trở và 3 LED.
- ESP32 gửi dữ liệu cảm biến bằng HTTP POST.
- ESP32 lấy lệnh bằng HTTP GET.
- Web hiển thị dashboard, điều khiển, cấu hình, biểu đồ và lịch sử.
- SQLite lưu trạng thái, lịch sử cảm biến, lệnh và log hoạt động.
