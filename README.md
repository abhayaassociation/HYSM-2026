# हल्बा युवा शक्ति महोत्सव 2026 (Halba Mahotsav Android App)

**हल्बा युवा शक्ति महोत्सव 2026** के खेल एवं सांस्कृतिक प्रतियोगिताओं के पुरस्कार प्रदाताओं, भुगतान स्थिति और रिक्त पुरस्कारों के प्रबंधन हेतु Android (Kotlin + Jetpack Compose + Firebase Firestore) एप्लिकेशन।

## मुख्य विशेषताएँ (Features)
- **83 आधिकारिक खेल पुरस्कार पहले से दर्ज:** प्रथम स्थान (21), द्वितीय स्थान (21), तृतीय स्थान (21) एवं हाफ मैराथन पुरुष/महिला (20) — कुल पुरस्कार राशि **₹1,85,083**।
- **सारांश डैशबोर्ड (Dashboard):** कुल पुरस्कार राशि, प्राप्त नकद, शेष राशि, श्रेणीवार प्रगति और प्रमुख पुरस्कार प्रदाताओं की सूची।
- **रिक्त पुरस्कार (Vacant Prizes):** सभी रिक्त खेलों की अलग सूची, तुरंत नया प्रदाता जोड़ने की सुविधा और WhatsApp / शेयर बटन।
- **प्रदाता सूची (Sponsors Directory):** खेल, प्रदाता नाम या स्मृति विवरण द्वारा खोज और श्रेणी/भुगतान स्थिति के अनुसार फ़िल्टर।
- **भुगतान हिसाब (Payments Ledger):** 1-टैप *"भुगतान पूर्ण दर्ज करें"* और आंशिक भुगतान प्रबंधन।
- **Firebase Firestore + Google Sign-In:** सुरक्षित क्लाउड बैकअप और रियल-टाइम सिंक।

## प्रोजेक्ट संरचना (Repository Structure)
- `app/src/main/java/com/example/` — Kotlin एवं Jetpack Compose सोर्स कोड (`MainActivity`, `auth`, `data`, `ui`)
- `app/src/main/res/` — कस्टम ऐप आइकन, हिंदी फ़ॉन्ट (`Noto Sans Devanagari`, `Poppins`), और स्ट्रिंग संसाधन
- `firestore.rules` — Firebase Firestore Security Rules
- `firestore.test.js` — लोकल Firestore Emulator के लिए Security Rules टेस्ट
- `firebase-blueprint.json` — Firestore डेटा स्कीमा ब्लूप्रिंट
- `firebase.json` — Firebase Emulator कॉन्फ़िगरेशन

## Android Studio में बिल्ड और रन करें
1. रिपॉज़िटरी को क्लोन करें और **Android Studio** में खोलें।
2. Gradle Sync पूरा होने दें।
3. `app/google-services.json` एवं `app/src/main/res/values/firebase_applet_config.xml` को अपने Firebase प्रोजेक्ट से सत्यापित करें।
4. Debug APK बनाने के लिए चलाएँ:
   ```bash
   ./gradlew :app:assembleDebug
   ```
5. Firestore Security Rules टेस्ट करने के लिए:
   ```bash
   FIRESTORE_EMULATOR_HOST="127.0.0.1:8085" node --test firestore.test.js
   ```
