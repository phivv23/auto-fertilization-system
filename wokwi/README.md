# Mạch Wokwi ESP32

Mạch mô phỏng hệ thống chăm bón cây tự động:

- ESP32 DevKit V1.
- DHT22 đo nhiệt độ và độ ẩm không khí.
- Potentiometer GPIO 34: độ ẩm đất Khu A.
- Potentiometer GPIO 35: độ ẩm đất Khu B.
- Potentiometer GPIO 32: mực nước bồn.
- Potentiometer GPIO 33: EC/TDS dinh dưỡng.
- LED GPIO 26: máy bơm nước.
- LED GPIO 27: van tưới Khu A.
- LED GPIO 14: van tưới Khu B.

## Cấu Hình Backend URL

Trong `sketch.ino`, đổi dòng:

```cpp
const char *backendUrl = "http://host.wokwi.internal:3001";
```

Nếu backend chạy local, bật Wokwi Private IoT Gateway rồi dùng `host.wokwi.internal`. Nếu không dùng Private Gateway, deploy backend ra một URL công khai rồi thay URL đó vào `backendUrl`.

## Luồng ESP32

- Kết nối Wi-Fi `Wokwi-GUEST`.
- Gửi `POST /api/iot/sensor-data` mỗi 3 giây.
- Gọi `GET /api/iot/commands` mỗi 2 giây.
- Bật/tắt LED bơm, van A, van B theo lệnh backend trả về.
- In payload và response ra Serial Monitor.
