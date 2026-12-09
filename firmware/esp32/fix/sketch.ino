/*
  TB CARE BOX - ESP32 DevKit V1
  Hardware: RC522 + LCD I2C 16x2 + SG90 + Active Buzzer

  MQTT: EMQX Cloud Serverless (TLS + Auth)

  Fitur:
    - Granted (akses valid)     : 1x beep pendek
    - Denied (akses ditolak)    : 3x beep
    - Alarm pengingat obat      : 4x beep berulang setiap 30 detik
    - Admin UID bebas akses     : untuk taruh obat
    - LCD info jadwal berikutnya

  Libraries: MFRC522, LiquidCrystal_I2C, ESP32Servo,
             PubSubClient, ArduinoJson, WiFiManager
  Board: ESP32 Dev Module
*/

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiManager.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <SPI.h>
#include <MFRC522.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <ESP32Servo.h>
#include <time.h>

// ======================= PIN CONFIG =======================
#define RC522_SS_PIN     5
#define RC522_RST_PIN    4
#define I2C_SDA_PIN      21
#define I2C_SCL_PIN      22
#define SERVO_PIN        13
#define BUZZER_PIN       25
#define BOOT_BUTTON_PIN  0
#define LED_BUILTIN_PIN  2

// ======================= CONSTANTS ========================
#define SERVO_CLOSED_DEG        0
#define SERVO_OPEN_DEG          90
#define DOOR_OPEN_MS            5000
#define UNLOCK_EARLY_MS         (2UL * 60UL * 1000UL)    // 2 menit sebelum jadwal
#define UNLOCK_LATE_MS          (5UL * 60UL * 1000UL)    // 5 menit sesudah jadwal

// ======================= ADMIN UID ========================
// UID yang bisa akses tanpa validasi jadwal (untuk taruh obat)
const char* ADMIN_UIDS[] = {
  "590F033A"    // ← Admin
};
const uint8_t ADMIN_UID_COUNT = sizeof(ADMIN_UIDS) / sizeof(ADMIN_UIDS[0]);

// ======================= WIFI MANAGER =====================
#define WIFI_AP_NAME        "TBCareBox-Setup"
#define WIFI_AP_PASSWORD    "tbcare123"
#define WIFI_PORTAL_TIMEOUT 180
#define WIFI_RESET_HOLD_MS  5000

// ======================= MQTT CONFIG (EMQX Cloud) =========
const char*    MQTT_SERVER    = "r1166a60.aka.eu-central-1.emqxsl.com";
const uint16_t MQTT_PORT      = 8883;
const char*    MQTT_CLIENT_ID = "TBBOX-001";
const char*    FIRMWARE_VER   = "1.0.0";

const char*    MQTT_USER      = "esp32_box";
const char*    MQTT_PASS      = "tbcare123";

const char* TOPIC_STATUS       = "carebox/pasien/status";
const char* TOPIC_REQUEST      = "carebox/pasien/request";
const char* TOPIC_SYNC         = "carebox/pasien/sync";
const char* TOPIC_LOG_ACCESS   = "carebox/pasien/access";
const char* TOPIC_LOG_DENIED   = "carebox/pasien/denied";
const char* TOPIC_SCAN_RESULT  = "carebox/pasien/scan_result";

const char* TZ_INFO = "WIB-7";

// ======================= CA CERTIFICATE ===================
static const char ROOT_CA[] PROGMEM = R"EOF(
-----BEGIN CERTIFICATE-----
xxxxxxxxx
MrY=
-----END CERTIFICATE-----
)EOF";

// ======================= GLOBALS ==========================
WiFiClientSecure secureClient;
PubSubClient     mqtt(secureClient);
WiFiManager      wifiManager;

MFRC522          rfid(RC522_SS_PIN, RC522_RST_PIN);
LiquidCrystal_I2C lcd(0x27, 16, 2);
Servo            doorServo;

bool wifiConnected = false;
bool mqttConnected = false;
bool timeSynced    = false;
bool doorIsOpen    = false;
bool scanMode      = false;
unsigned long doorOpenedAt      = 0;
unsigned long bootBtnPressedAt  = 0;
unsigned long scanModeStartedAt = 0;

unsigned long ledOffAt = 0;
bool ledIsOn = false;

String lcdLine2Default = "Tap your card";

// ======================= DATA CACHE =======================
struct Patient {
  String uid;
  String name;
  String patientId;
  bool   active;
};
struct Schedule {
  String patientId;
  String scheduleId;
  time_t startUnix;
  time_t endUnix;
  String medicine;
  bool   taken;
  bool   alarmActive;
  unsigned long lastAlarmMs;
};

Patient  patients[32];
uint8_t  patientCount = 0;
Schedule schedules[64];
uint8_t  scheduleCount = 0;

// ======================= LED HELPERS ======================
void ledOn(unsigned long durationMs = 500) {
  digitalWrite(LED_BUILTIN_PIN, HIGH);
  ledIsOn = true;
  ledOffAt = millis() + durationMs;
}
void ledUpdate() {
  if (ledIsOn && millis() >= ledOffAt) {
    digitalWrite(LED_BUILTIN_PIN, LOW);
    ledIsOn = false;
  }
}
void ledBlink(int times, int ms = 100) {
  for (int i = 0; i < times; i++) {
    digitalWrite(LED_BUILTIN_PIN, HIGH);
    delay(ms);
    digitalWrite(LED_BUILTIN_PIN, LOW);
    delay(ms);
  }
}

// ======================= BUZZER ===========================
void beepSuccess() {
  digitalWrite(BUZZER_PIN, HIGH); delay(150);
  digitalWrite(BUZZER_PIN, LOW);
}
void beepDenied() {
  for (int i = 0; i < 3; i++) {
    digitalWrite(BUZZER_PIN, HIGH); delay(120);
    digitalWrite(BUZZER_PIN, LOW);  delay(120);
  }
}
void beepReminder() {
  for (int i = 0; i < 4; i++) {
    digitalWrite(BUZZER_PIN, HIGH); delay(120);
    digitalWrite(BUZZER_PIN, LOW);  delay(120);
  }
}
void beep(int times) {
  for (int i = 0; i < times; i++) {
    digitalWrite(BUZZER_PIN, HIGH); delay(100);
    digitalWrite(BUZZER_PIN, LOW);  delay(100);
  }
}

// ======================= PROTOTYPES =======================
void initWiFi();
void initMQTT();
void mqttReconnect();
void mqttCallback(char* topic, byte* payload, unsigned int len);
void syncTime();
void handleBootButton();
void showLCD(const String& l1, const String& l2);
void openDoor();
void closeDoor();
void logAccess(const String& uid, const String& patientId, const String& name,
               bool granted, const String& reason, bool isAdmin = false);
void logAccessWithSchedule(const String& uid, const String& patientId, const String& name,
                           const String& scheduleId);
void processRFID();
void handleScanMode(const String& uid);
bool findPatientByUID(const String& uid, Patient& out);
bool isAdminUID(const String& uid);
int  findScheduleIndexForPatient(const String& patientId, int64_t now);
void publishStatus();
void publishScanResult(const String& uid);
String generateEventId();
void checkReminderAlarm();
void updateLCDDefault();

// ============================================================
// SETUP
// ============================================================
void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== TB CARE BOX BOOT ===");

  pinMode(LED_BUILTIN_PIN, OUTPUT);
  digitalWrite(LED_BUILTIN_PIN, LOW);
  ledBlink(2);

  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(BOOT_BUTTON_PIN, INPUT_PULLUP);

  doorServo.attach(SERVO_PIN);
  doorServo.write(SERVO_CLOSED_DEG);
  doorIsOpen = false;

  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN);
  lcd.init();
  lcd.backlight();
  showLCD("TB CARE BOX", "Booting...");

  SPI.begin();
  rfid.PCD_Init();

  beep(1);
  initWiFi();

  if (wifiConnected) {
    syncTime();
    initMQTT();
  } else {
    showLCD("WiFi OFFLINE", "Running local");
    delay(1500);
  }

  showLCD("TB CARE BOX", lcdLine2Default);
  Serial.println("[OK] System ready");
}

// ============================================================
// WIFI
// ============================================================
void initWiFi() {
  Serial.println("[WIFI] Starting WiFiManager...");
  showLCD("WiFi Setup", "AP: TBCareBox");
  delay(800);

  wifiManager.setConfigPortalTimeout(WIFI_PORTAL_TIMEOUT);
  wifiManager.setDebugOutput(true);

  bool connected = wifiManager.autoConnect(WIFI_AP_NAME, WIFI_AP_PASSWORD);

  if (connected) {
    wifiConnected = true;
    Serial.printf("[WIFI] Connected SSID=%s IP=%s\n",
                  WiFi.SSID().c_str(),
                  WiFi.localIP().toString().c_str());
    showLCD("WiFi Connected", WiFi.localIP().toString());
    delay(1000);
  } else {
    wifiConnected = false;
    Serial.println("[WIFI] Portal timeout -> offline");
    showLCD("WiFi OFFLINE", "Local mode");
    delay(1500);
  }
}

void handleBootButton() {
  bool pressed = (digitalRead(BOOT_BUTTON_PIN) == LOW);
  unsigned long now = millis();

  if (pressed && bootBtnPressedAt == 0) {
    bootBtnPressedAt = now;
  } else if (!pressed) {
    bootBtnPressedAt = 0;
  } else if (bootBtnPressedAt > 0 && (now - bootBtnPressedAt) >= WIFI_RESET_HOLD_MS) {
    Serial.println("[WIFI] BOOT held -> reset WiFi");
    showLCD("Reset WiFi...", "");
    beep(2);
    wifiManager.resetSettings();
    delay(500);
    ESP.restart();
  }
}

// ============================================================
// TIME
// ============================================================
void syncTime() {
  configTzTime(TZ_INFO, "pool.ntp.org", "time.nist.gov");
  Serial.print("[TIME] Syncing NTP");
  time_t now = 0;
  for (int i = 0; i < 20; i++) {
    now = time(nullptr);
    if (now > 1600000000) break;
    Serial.print(".");
    delay(500);
  }
  if (now > 1600000000) {
    timeSynced = true;
    Serial.printf("\n[TIME] OK: %s", ctime(&now));
  } else {
    timeSynced = false;
    Serial.println("\n[TIME] FAILED");
  }
}

// ============================================================
// MQTT
// ============================================================
void initMQTT() {
  secureClient.setCACert(ROOT_CA);
  mqtt.setServer(MQTT_SERVER, MQTT_PORT);
  mqtt.setKeepAlive(30);
  mqtt.setBufferSize(4096);
  mqtt.setCallback(mqttCallback);
}

void mqttReconnect() {
  if (mqtt.connected() || !wifiConnected) return;

  Serial.printf("[MQTT] Connecting to %s:%u ...\n", MQTT_SERVER, MQTT_PORT);
  String cid = String(MQTT_CLIENT_ID) + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);

  if (mqtt.connect(cid.c_str(), MQTT_USER, MQTT_PASS)) {
    mqttConnected = true;
    Serial.println("[MQTT] ✅ Connected to EMQX Cloud");
    ledBlink(3, 80);
    mqtt.subscribe(TOPIC_SYNC);
    mqtt.subscribe(TOPIC_REQUEST);
    Serial.printf("[MQTT] Subscribed: %s, %s\n", TOPIC_SYNC, TOPIC_REQUEST);
    publishStatus();
  } else {
    mqttConnected = false;
    Serial.printf("[MQTT] ❌ FAIL rc=%d\n", mqtt.state());
  }
}

void publishStatus() {
  if (!mqtt.connected()) return;
  StaticJsonDocument<384> doc;
  doc["device"]     = MQTT_CLIENT_ID;
  doc["online"]     = true;
  doc["ip"]         = WiFi.localIP().toString();
  doc["rssi"]       = WiFi.RSSI();
  doc["firmware"]   = FIRMWARE_VER;
  doc["timeSynced"] = timeSynced;
  doc["patients"]   = patientCount;
  doc["schedules"]  = scheduleCount;
  doc["doorOpen"]   = doorIsOpen;
  doc["scanMode"]   = scanMode;
  doc["uptime"]     = millis() / 1000;

  char buf[384];
  size_t n = serializeJson(doc, buf, sizeof(buf));
  mqtt.publish(TOPIC_STATUS, buf, n);
  Serial.printf("[STATUS] patients=%u schedules=%u timeSynced=%d\n",
                patientCount, scheduleCount, timeSynced);
}

// ============================================================
// MQTT CALLBACK
// ============================================================
void mqttCallback(char* topic, byte* payload, unsigned int len) {
  Serial.printf("\n[MQTT] <- %s (%u bytes)\n", topic, len);
  ledOn(2000);

  if (strcmp(topic, TOPIC_REQUEST) == 0) {
    StaticJsonDocument<256> doc;
    DeserializationError err = deserializeJson(doc, payload, len);
    if (!err && doc.containsKey("action")) {
      const char* action = doc["action"];
      if (strcmp(action, "scan_rfid") == 0) {
        scanMode = true;
        scanModeStartedAt = millis();
        showLCD("Scan Mode", "Tap card...");
        beep(2);
        Serial.println("[SCAN] Scan mode ON");
      } else if (strcmp(action, "sync_config") == 0) {
        publishStatus();
      }
    } else {
      publishStatus();
    }
    return;
  }

  if (strcmp(topic, TOPIC_SYNC) == 0) {
    Serial.println("[SYNC] Memproses payload sync...");
    ledOn(5000);

    DynamicJsonDocument doc(8192);
    DeserializationError err = deserializeJson(doc, payload, len);
    if (err) {
      Serial.printf("[SYNC] ❌ Parse error: %s\n", err.c_str());
      showLCD("Sync Error", "Bad JSON");
      beepDenied();
      return;
    }
    Serial.println("[SYNC] ✅ JSON valid");

    if (doc.containsKey("patients")) {
      patientCount = 0;
      for (JsonObject p : doc["patients"].as<JsonArray>()) {
        if (patientCount >= 32) break;
        patients[patientCount].uid       = p["uid"].as<String>();
        patients[patientCount].name      = p["name"].as<String>();
        patients[patientCount].patientId = p["patientId"].as<String>();
        patients[patientCount].active    = p["active"] | true;
        patients[patientCount].uid.toUpperCase();
        patientCount++;
      }
      Serial.printf("[SYNC] ✅ Patients loaded: %u\n", patientCount);
    }

    if (doc.containsKey("schedules")) {
      scheduleCount = 0;
      for (JsonObject s : doc["schedules"].as<JsonArray>()) {
        if (scheduleCount >= 64) break;
        schedules[scheduleCount].patientId   = s["patientId"].as<String>();
        schedules[scheduleCount].scheduleId  = s["schedule_id"].as<String>();
        schedules[scheduleCount].startUnix   = (time_t)(s["startUnix"] | 0);
        schedules[scheduleCount].endUnix     = (time_t)(s["endUnix"]   | 0);
        schedules[scheduleCount].medicine    = s["medicine"].as<String>();
        schedules[scheduleCount].taken       = false;
        schedules[scheduleCount].alarmActive = false;
        schedules[scheduleCount].lastAlarmMs = 0;
        scheduleCount++;
      }
      Serial.printf("[SYNC] ✅ Schedules loaded: %u\n", scheduleCount);
      time_t now = time(nullptr);
      for (uint8_t i = 0; i < scheduleCount; i++) {
        long diffMin = (long)((long)schedules[i].startUnix - (long)now) / 60;
        Serial.printf("  [S%u] patientId=%s id=%s diff=%ld min med=%s\n",
                      i, schedules[i].patientId.c_str(),
                      schedules[i].scheduleId.c_str(),
                      diffMin, schedules[i].medicine.c_str());
      }
    }

    if (patientCount > 0 && scheduleCount > 0) {
      updateLCDDefault();
      showLCD("Sync OK", lcdLine2Default);
      beepSuccess();
    }
    publishStatus();
  }
}

// ============================================================
// LOOKUP
// ============================================================
bool findPatientByUID(const String& uid, Patient& out) {
  for (uint8_t i = 0; i < patientCount; i++) {
    if (patients[i].uid.equalsIgnoreCase(uid)) {
      out = patients[i];
      return true;
    }
  }
  return false;
}

bool isAdminUID(const String& uid) {
  for (uint8_t i = 0; i < ADMIN_UID_COUNT; i++) {
    if (uid.equalsIgnoreCase(ADMIN_UIDS[i])) return true;
  }
  return false;
}

int findScheduleIndexForPatient(const String& patientId, int64_t now) {
  for (uint8_t i = 0; i < scheduleCount; i++) {
    if (schedules[i].patientId != patientId) continue;
    int64_t early = (int64_t)schedules[i].startUnix * 1000LL - (int64_t)UNLOCK_EARLY_MS;
    int64_t late  = (int64_t)schedules[i].startUnix * 1000LL + (int64_t)UNLOCK_LATE_MS;
    int64_t tnow  = now * 1000LL;
    if (tnow >= early && tnow <= late) return i;
  }
  return -1;
}

// ============================================================
// LCD INFO JADWAL
// ============================================================
void updateLCDDefault() {
  if (!timeSynced || scheduleCount == 0) {
    lcdLine2Default = "Tap your card";
    return;
  }

  time_t now = time(nullptr);
  int nearestIdx = -1;
  long nearestDiff = LONG_MAX;

  for (uint8_t i = 0; i < scheduleCount; i++) {
    if (schedules[i].taken) continue;
    long diff = (long)schedules[i].startUnix - (long)now;
    if (diff < -(long)(UNLOCK_LATE_MS / 1000)) continue;
    if (diff < nearestDiff) {
      nearestDiff = diff;
      nearestIdx  = i;
    }
  }

  if (nearestIdx < 0) {
    lcdLine2Default = "No schedule";
    return;
  }

  time_t t = schedules[nearestIdx].startUnix;
  struct tm* tm_info = localtime(&t);
  char timeBuf[6];
  strftime(timeBuf, sizeof(timeBuf), "%H:%M", tm_info);

  if (nearestDiff < 0) {
    lcdLine2Default = String(timeBuf) + " (now)";
  } else if (nearestDiff < 3600) {
    lcdLine2Default = String(timeBuf) + " in " + String(nearestDiff / 60) + "m";
  } else {
    String med = schedules[nearestIdx].medicine;
    lcdLine2Default = String(timeBuf) + " " + med.substring(0, 9);
  }
}

// ============================================================
// ALARM PENGINGAT
// ============================================================
void checkReminderAlarm() {
  if (!timeSynced) return;
  time_t now = time(nullptr);
  unsigned long nowMs = millis();

  for (uint8_t i = 0; i < scheduleCount; i++) {
    if (schedules[i].taken) continue;

    int64_t early = (int64_t)schedules[i].startUnix * 1000LL - (int64_t)UNLOCK_EARLY_MS;
    int64_t late  = (int64_t)schedules[i].startUnix * 1000LL + (int64_t)UNLOCK_LATE_MS;
    int64_t tnow  = (int64_t)now * 1000LL;
    bool inWindow = (tnow >= early && tnow <= late);

    if (inWindow) {
      if (!schedules[i].alarmActive ||
          (nowMs - schedules[i].lastAlarmMs > 30000UL)) {
        Serial.printf("[ALARM] 🔔 Pengingat obat untuk %s\n", schedules[i].patientId.c_str());
        beepReminder();
        schedules[i].alarmActive = true;
        schedules[i].lastAlarmMs = nowMs;
        showLCD("Minum Obat!", schedules[i].medicine.substring(0, 16));
      }
    } else {
      schedules[i].alarmActive = false;
    }
  }
}

// ============================================================
// DOOR
// ============================================================
void openDoor() {
  if (doorIsOpen) return;
  doorServo.write(SERVO_OPEN_DEG);
  doorIsOpen = true;
  doorOpenedAt = millis();
  Serial.println("[DOOR] OPEN");
  beepSuccess();
  publishStatus();
}
void closeDoor() {
  if (!doorIsOpen) return;
  doorServo.write(SERVO_CLOSED_DEG);
  doorIsOpen = false;
  Serial.println("[DOOR] CLOSED");
  publishStatus();
}

// ============================================================
// RFID
// ============================================================
void processRFID() {
  if (!rfid.PICC_IsNewCardPresent()) return;
  if (!rfid.PICC_ReadCardSerial())   return;

  String uid = "";
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (rfid.uid.uidByte[i] < 0x10) uid += "0";
    uid += String(rfid.uid.uidByte[i], HEX);
  }
  uid.toUpperCase();
  Serial.printf("\n[RFID] Kartu: %s\n", uid.c_str());
  ledOn(300);

  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();

  if (scanMode) { handleScanMode(uid); return; }

  if (!timeSynced) {
    showLCD("System Error", "No time sync");
    logAccess(uid, "", "", false, "invalid_time");
    beepDenied();
    delay(1500);
    showLCD("TB CARE BOX", lcdLine2Default);
    return;
  }

  // ⭐ ADMIN UID
  if (isAdminUID(uid)) {
    Serial.println("[RFID] 🔑 ADMIN — akses bebas");
    showLCD("Admin Access", "Welcome!");
    logAccess(uid, "ADMIN", "Administrator", true, "admin_access", true);
    openDoor();
    delay(2000);
    showLCD("TB CARE BOX", lcdLine2Default);
    return;
  }

  // Patient validation
  if (patientCount == 0 || scheduleCount == 0) {
    showLCD("System Error", "Data not synced");
    logAccess(uid, "", "", false, "configuration_unavailable");
    beepDenied();
    delay(1500);
    showLCD("TB CARE BOX", lcdLine2Default);
    return;
  }

  Patient p;
  if (!findPatientByUID(uid, p)) {
    showLCD("Access Denied", "Unknown card");
    logAccess(uid, "", "", false, "unknown_card");
    beepDenied();
    delay(1500);
    showLCD("TB CARE BOX", lcdLine2Default);
    return;
  }
  Serial.printf("[RFID] ✅ Pasien: %s (%s)\n", p.name.c_str(), p.patientId.c_str());

  if (!p.active) {
    showLCD("Access Denied", p.name.substring(0, 16));
    logAccess(uid, p.patientId, p.name, false, "inactive_patient");
    beepDenied();
    delay(1500);
    showLCD("TB CARE BOX", lcdLine2Default);
    return;
  }

  time_t now = time(nullptr);
  int schedIdx = findScheduleIndexForPatient(p.patientId, (int64_t)now);

  if (schedIdx < 0) {
    Serial.printf("[RFID] ❌ Tidak ada jadwal match\n");
    showLCD(p.name.substring(0, 16), "Out of schedule");
    logAccess(uid, p.patientId, p.name, false, "outside_schedule");
    beepDenied();
    delay(1500);
    showLCD("TB CARE BOX", lcdLine2Default);
    return;
  }

  // GRANTED
  schedules[schedIdx].taken       = true;
  schedules[schedIdx].alarmActive = false;

  showLCD(p.name.substring(0, 16), "Welcome!");
  logAccessWithSchedule(uid, p.patientId, p.name, schedules[schedIdx].scheduleId);

  openDoor();
  delay(2000);
  updateLCDDefault();
  showLCD("TB CARE BOX", lcdLine2Default);
}

void handleScanMode(const String& uid) {
  showLCD("Card Detected", uid);
  beepSuccess();
  publishScanResult(uid);
  scanMode = false;
  delay(2000);
  showLCD("TB CARE BOX", lcdLine2Default);
}

void publishScanResult(const String& uid) {
  if (!mqtt.connected()) return;
  StaticJsonDocument<256> doc;
  doc["device"] = MQTT_CLIENT_ID;
  doc["uid"]    = uid;
  doc["ts"]     = (uint32_t)time(nullptr);
  char buf[256];
  size_t n = serializeJson(doc, buf, sizeof(buf));
  mqtt.publish(TOPIC_SCAN_RESULT, buf, n);
  Serial.printf("[SCAN] Result: %s\n", buf);
}

// ============================================================
// LOG
// ============================================================
String generateEventId() {
  return String(MQTT_CLIENT_ID) + "-" + String(millis()) + "-" + String(random(1000, 9999));
}

void logAccess(const String& uid, const String& patientId, const String& name,
               bool granted, const String& reason, bool isAdmin) {
  if (!mqtt.connected()) {
    Serial.println("[LOG] MQTT down, skip");
    return;
  }

  StaticJsonDocument<640> doc;
  doc["event_id"]     = generateEventId();
  doc["device_id"]    = MQTT_CLIENT_ID;
  doc["device"]       = MQTT_CLIENT_ID;
  doc["uid"]          = uid;
  doc["rfid_uid"]     = uid;
  doc["patient_id"]   = patientId;
  doc["patientId"]    = patientId;
  doc["patient_name"] = name;
  doc["name"]         = name;
  doc["granted"]      = granted;
  doc["status"]       = granted ? "granted" : "denied";
  doc["reason"]       = reason;
  doc["is_admin"]     = isAdmin;
  doc["role"]         = isAdmin ? "admin" : "patient";
  doc["notes"]        = granted
    ? (isAdmin ? "Admin akses - taruh obat" : "Akses berhasil - obat diambil")
    : "Akses ditolak";
  doc["ts"]           = (uint32_t)time(nullptr);
  doc["timestamp"]    = (uint32_t)time(nullptr);

  char buf[640];
  size_t n = serializeJson(doc, buf, sizeof(buf));
  const char* topic = granted ? TOPIC_LOG_ACCESS : TOPIC_LOG_DENIED;
  mqtt.publish(topic, buf, n);
  Serial.printf("[LOG] %s: %s | %s\n",
                granted ? "GRANTED" : "DENIED",
                reason.c_str(),
                isAdmin ? "ADMIN" : "PATIENT");
}

void logAccessWithSchedule(const String& uid, const String& patientId, const String& name,
                           const String& scheduleId) {
  if (!mqtt.connected()) return;

  StaticJsonDocument<640> doc;
  doc["event_id"]     = generateEventId();
  doc["device_id"]    = MQTT_CLIENT_ID;
  doc["device"]       = MQTT_CLIENT_ID;
  doc["uid"]          = uid;
  doc["rfid_uid"]     = uid;
  doc["patient_id"]   = patientId;
  doc["patientId"]    = patientId;
  doc["patient_name"] = name;
  doc["name"]         = name;
  doc["granted"]      = true;
  doc["status"]       = "granted";
  doc["reason"]       = "valid_schedule";
  doc["is_admin"]     = false;
  doc["role"]         = "patient";
  doc["schedule_id"]  = scheduleId;
  doc["notes"]        = "Akses berhasil - obat diambil";
  doc["ts"]           = (uint32_t)time(nullptr);
  doc["timestamp"]    = (uint32_t)time(nullptr);

  char buf[640];
  size_t n = serializeJson(doc, buf, sizeof(buf));
  mqtt.publish(TOPIC_LOG_ACCESS, buf, n);
  Serial.printf("[LOG] GRANTED: valid_schedule (schedule_id=%s)\n", scheduleId.c_str());
}

// ============================================================
// LCD
// ============================================================
void showLCD(const String& l1, const String& l2) {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print(l1.substring(0, 16));
  lcd.setCursor(0, 1);
  lcd.print(l2.substring(0, 16));
}

// ============================================================
// LOOP
// ============================================================
void loop() {
  unsigned long now = millis();
  ledUpdate();
  handleBootButton();

  static unsigned long lastWifiCheck = 0;
  if (now - lastWifiCheck > 10000) {
    lastWifiCheck = now;
    bool isConn = (WiFi.status() == WL_CONNECTED);
    if (isConn != wifiConnected) {
      wifiConnected = isConn;
      if (wifiConnected) syncTime();
    }
  }

  if (wifiConnected) {
    if (!mqtt.connected()) {
      static unsigned long lastRetry = 0;
      if (now - lastRetry > 5000) {
        lastRetry = now;
        mqttReconnect();
      }
    } else {
      mqtt.loop();
    }
  }

  if (doorIsOpen && (now - doorOpenedAt >= DOOR_OPEN_MS)) closeDoor();

  if (scanMode && (now - scanModeStartedAt > 30000)) {
    scanMode = false;
    showLCD("TB CARE BOX", lcdLine2Default);
  }

  // Alarm reminder
  static unsigned long lastAlarmCheck = 0;
  if (now - lastAlarmCheck >= 1000) {
    lastAlarmCheck = now;
    checkReminderAlarm();
  }

  // Refresh LCD info jadwal tiap 5 detik
  static unsigned long lastLcdUpdate = 0;
  if (now - lastLcdUpdate >= 5000) {
    lastLcdUpdate = now;
    updateLCDDefault();
    if (!scanMode && !doorIsOpen) {
      lcd.setCursor(0, 1);
      lcd.print("                ");
      lcd.setCursor(0, 1);
      lcd.print(lcdLine2Default.substring(0, 16));
    }
  }

  processRFID();

  static unsigned long lastStatus = 0;
  if (now - lastStatus > 30000) {
    lastStatus = now;
    publishStatus();
  }

  delay(50);
}
