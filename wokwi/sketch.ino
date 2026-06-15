#include <WiFi.h>
#include <HTTPClient.h>
#include <DHT.h>

#define DHT_PIN 15
#define DHT_TYPE DHT22

#define SOIL_A_PIN 34
#define SOIL_B_PIN 35
#define WATER_LEVEL_PIN 32
#define EC_PIN 33

#define PUMP_LED_PIN 26
#define VALVE_A_LED_PIN 27
#define VALVE_B_LED_PIN 14

const char *wifiSsid = "Wokwi-GUEST";
const char *wifiPassword = "";

// Khi dung Wokwi Private IoT Gateway, ESP32 goi backend local qua host.wokwi.internal.
// Neu deploy backend online, doi thanh URL public cua backend.
const char *backendUrl = "http://host.wokwi.internal:3001";

DHT dht(DHT_PIN, DHT_TYPE);

bool pump = false;
bool valveA = false;
bool valveB = false;

unsigned long lastSensorPostAt = 0;
unsigned long lastCommandFetchAt = 0;
const unsigned long sensorPostIntervalMs = 3000;
const unsigned long commandFetchIntervalMs = 2000;

float mapAnalogPercent(int pin) {
  int raw = analogRead(pin);
  return constrain((raw / 4095.0) * 100.0, 0, 100);
}

float mapEcValue(int pin) {
  int raw = analogRead(pin);
  return 0.5 + (raw / 4095.0) * 2.5;
}

void connectWiFi() {
  Serial.print("Connecting to WiFi");
  WiFi.begin(wifiSsid, wifiPassword);

  while (WiFi.status() != WL_CONNECTED) {
    delay(300);
    Serial.print(".");
  }

  Serial.println();
  Serial.print("WiFi connected: ");
  Serial.println(WiFi.localIP());
}

String apiUrl(const char *path) {
  return String(backendUrl) + path;
}

void applyCommands(bool nextPump, bool nextValveA, bool nextValveB) {
  pump = nextPump;
  valveA = nextValveA;
  valveB = nextValveB;

  digitalWrite(PUMP_LED_PIN, pump ? HIGH : LOW);
  digitalWrite(VALVE_A_LED_PIN, valveA ? HIGH : LOW);
  digitalWrite(VALVE_B_LED_PIN, valveB ? HIGH : LOW);

  Serial.printf("Commands -> pump=%s valveA=%s valveB=%s\n", pump ? "ON" : "OFF", valveA ? "ON" : "OFF", valveB ? "ON" : "OFF");
}

bool jsonBool(String payload, const char *key) {
  payload.toLowerCase();
  payload.replace(" ", "");
  payload.replace("\n", "");
  payload.replace("\r", "");
  return payload.indexOf(String("\"") + key + "\":true") >= 0 || payload.indexOf(String("\"") + key + "\":1") >= 0;
}

void fetchCommands() {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  http.setTimeout(4000);
  http.begin(apiUrl("/api/iot/commands"));

  int statusCode = http.GET();
  if (statusCode == 200) {
    String response = http.getString();
    applyCommands(jsonBool(response, "pump"), jsonBool(response, "valveA"), jsonBool(response, "valveB"));
    Serial.println(response);
  } else {
    Serial.printf("GET commands failed, status=%d\n", statusCode);
  }

  http.end();
}

void postSensorData() {
  if (WiFi.status() != WL_CONNECTED) return;

  float temperature = dht.readTemperature();
  float airHumidity = dht.readHumidity();
  float soilA = mapAnalogPercent(SOIL_A_PIN);
  float soilB = mapAnalogPercent(SOIL_B_PIN);
  float waterLevel = mapAnalogPercent(WATER_LEVEL_PIN);
  float ecValue = mapEcValue(EC_PIN);

  if (isnan(temperature)) temperature = 0;
  if (isnan(airHumidity)) airHumidity = 0;

  char payload[420];
  snprintf(
    payload,
    sizeof(payload),
    "{\"temperature\":%.1f,\"airHumidity\":%.1f,\"waterLevel\":%.1f,\"phValue\":6.5,\"ecValue\":%.2f,\"zones\":[{\"zoneId\":1,\"soilMoisture\":%.1f},{\"zoneId\":2,\"soilMoisture\":%.1f}]}",
    temperature,
    airHumidity,
    waterLevel,
    ecValue,
    soilA,
    soilB
  );

  HTTPClient http;
  http.setTimeout(4000);
  http.begin(apiUrl("/api/iot/sensor-data"));
  http.addHeader("Content-Type", "application/json");

  int statusCode = http.POST((uint8_t *)payload, strlen(payload));
  Serial.print("POST sensor-data: ");
  Serial.println(payload);
  Serial.printf("Backend status=%d\n", statusCode);

  if (statusCode > 0) {
    Serial.println(http.getString());
  }

  http.end();
}

void setup() {
  Serial.begin(115200);

  pinMode(PUMP_LED_PIN, OUTPUT);
  pinMode(VALVE_A_LED_PIN, OUTPUT);
  pinMode(VALVE_B_LED_PIN, OUTPUT);
  applyCommands(false, false, false);

  dht.begin();
  connectWiFi();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }

  unsigned long now = millis();

  if (now - lastSensorPostAt >= sensorPostIntervalMs) {
    lastSensorPostAt = now;
    postSensorData();
  }

  if (now - lastCommandFetchAt >= commandFetchIntervalMs) {
    lastCommandFetchAt = now;
    fetchCommands();
  }
}
