<div align="center" dir="rtl">

<img src="assets/window-mentor-logo.jpg" alt="حكيم النوافذ — Window Mentor" width="128" style="border-radius: 24px;" />

# حكيم النوافذ — إضافة المتصفح
### Window Mentor Extension (v1.0.0 — Official Companion Extension)

**الإضافة الرسمية لمتصفح Brave (والمتصفحات المبنية على Chromium) للربط الفوري مع إضافة [حكيم النوافذ — Window Mentor v2.0.0](https://github.com/JadaanDev/WindowMentor) على Elgato Stream Deck.**

[![Release](https://img.shields.io/badge/Release-v1.0.0%20Stable-34D399?style=flat-square)](https://github.com/JadaanDev/Window-Mentor-Extension/releases)
[![Transport](https://img.shields.io/badge/Bridge-Local%20WebSocket%20%3C50ms-22D3EE?style=flat-square)](#)
[![Manifest](https://img.shields.io/badge/Manifest-V3-60A5FA?style=flat-square)](#)
[![License](https://img.shields.io/badge/License-MIT-FBBF24?style=flat-square)](./LICENSE)

</div>

---

## التثبيت السريع على Brave | Quick Install on Brave

1. تأكد من تثبيت وتشغيل إضافة **[حكيم النوافذ — Window Mentor v2.0.0](https://github.com/JadaanDev/WindowMentor/releases)** على Elgato Stream Deck.
2. حمّل آخر إصدار (`WindowMentorExtension-v1.0.0.zip`) وفك الضغط، أو استنسخ هذا المستودع.
3. افتح `brave://extensions` في متصفح Brave وفعّل **وضع المطوّر (Developer Mode)**.
4. اضغط **تحميل إضافة غير مضغوطة (Load unpacked)** واختر مجلد الإضافة.
5. اضغط أيقونة **حكيم النوافذ** في شريط Brave — ستقترن الإضافة تلقائياً عبر `ws://127.0.0.1:29055/ws/brave` ويمكنك فتح لوحة التحكم مباشرة من الزر الرسمي داخل النافذة المنبثقة.

---

## المزايا الرئيسية | Features

- **اتصال WebSocket محلي دائم (`<50ms`):** بدون خوادم خارجية، بدون تتبع، وبأقل صلاحيات ممكنة (لا يقرأ محتوى الصفحات أو الكوكيز).
- **نافذة منبثقة رسمية (`Popup`) موجهة للوحة التحكم:** زر مباشر لفتح `http://127.0.0.1:29055/#brave` مع عرض حالة الاتصال وزمن الاستجابة وإعدادات سريعة باللغة العربية (RTL) والإنجليزية (LTR).
- **13 وظيفة لأزرار Brave على Stream Deck:**
  - `brave_tab` — تبويبات حية (ثابتة / حديثة / مثبتة / مرتبطة بموقع) مع **أيقونات المواقع الحقيقية مفعّلة افتراضياً** وحرية التغيير إلى Monogram أو نص فقط.
  - `brave_audible_tab` و `brave_mute_active` و `brave_media_ctrl` — تحكم فوري بصوت وميديا أي تبويب دون مغادرة تطبيقك الحالي.
  - `brave_close_tab` / `brave_pin_tab` / `brave_new_tab` / `brave_nav` — إدارة سريعة للتبويبات والتراجع عن الإغلاق.
  - `brave_cycle_group` و `brave_workspace` — التنقل داخل Tab Groups وفتح مساحات عمل كاملة بضغطة زر.
  - `brave_panic_hide` و `brave_privacy_toggle` — درع خصوصية مخصص لبث وتسجيل OBS.
- **حرية كاملة لخصوصية التصفح الخفي (Incognito):** مخفي بالكامل افتراضياً، مع خيارات الإخفاء الكامل / إخفاء العنوان / العرض العادي + قفل الصوت والأوامر وحجب المواقع الحساسة.

---

## المستودعات المرتبطة | Companion Repositories

| المشروع | المستودع |
|---|---|
| **Window Mentor Extension** | [`JadaanDev/Window-Mentor-Extension`](https://github.com/JadaanDev/Window-Mentor-Extension) |
| **Window Mentor (Stream Deck Plugin)** | [`JadaanDev/WindowMentor`](https://github.com/JadaanDev/WindowMentor) |

---

راجع التفاصيل المعمارية الكاملة في [`PLAN.md`](./PLAN.md).
