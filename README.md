# มีผล (MeePhol / MeePhon)

สมุดบันทึกสวนสำหรับชาวสวนผลไม้ไทย ใช้งานออฟไลน์ในสวนได้ 100% (PWA ติดตั้งลงหน้าจอโฮมมือถือได้) พร้อมระบบสมัครสมาชิกฟรี (Google / อีเมล) เพื่อซิงก์ข้อมูลข้ามเครื่อง ชั่งผลผลิตดูพร้อมกัน 2 จอแบบเรียลไทม์ และชุมชนชาวสวนสำหรับพูดคุยและลงประกาศ

- **เว็บจริง (HTTPS):** `https://meephol.com` (โดเมนสำรองเดิม: `https://meephol.toktor16.workers.dev`)
- **GitHub Repository:** `https://github.com/sakarin-16/Meephol`
- **Supabase Project:** `meephon` (Ref: `uepbehynfqhdvdkulvdg`, Org: `MeePhol`, Region: `ap-southeast-1` Singapore)
- **Cloudflare Deployment:** Cloudflare Workers Static Assets (`wrangler.jsonc` → `dist/`)
- **รุ่นปัจจุบัน:** `0.7.4` (ประทับรหัสวัน-เวลาบิลด์ตามเวลาไทยอัตโนมัติใน `vite.config.js`)

---

## ฟีเจอร์ทั้งหมดที่มีแล้ว (v0.6.2)

| ส่วน | สิ่งที่ทำได้ |
|---|---|
| **วันนี้** | บันทึกงานประจำวัน (รดน้ำ ใส่ปุ๋ย พ่นยา …) เลือกแปลง ตัดสต็อกอัตโนมัติ แนบรูปได้ · ประวัติงาน · ปฏิทินรายปี/เดือน/วัน · แถบวิวสวนทุเรียน · แถบประกาศจากผู้ดูแล (เมื่อมีประกาศปักหมุด) · แถบแนะนำสมัครฟรีในโหมดทดลอง |
| **แปลง** | วาดขอบแปลงบนภาพดาวเทียม Esri World Imagery คิดพื้นที่เป็นไร่-งาน-ตร.วา · ค้นหาด้วยชื่อสถานที่หรือวางพิกัด · แก้ปัญหาซูมใกล้แล้วขึ้นช่องเทาแล้ว |
| **สต็อก** | สินค้า (หน่วย กก. / กรัม / ลิตร / มล.) · **เพิ่มหมวดสินค้าเองได้** (`+ เพิ่มหมวด` นอกจาก ปุ๋ย / ยาและสารเคมี / อื่น ๆ) · **ถ่ายรูป/เลือกรูปสินค้า** (ย่ออัตโนมัติ ≤640px, ดูรูปเต็มจอได้) · ซื้อเข้า ปรับยอด คิดต้นทุนราคาเฉลี่ยเคลื่อนที่และคำนวณย้อนหลังใหม่ทั้งหมด |
| **รายงาน** | ต้นทุนต่อแปลง บาท/ไร่ รายเดือน (รองรับหมวดสินค้าที่เพิ่มเองด้วย) ประวัติราคาซื้อ จำนวนครั้งของงาน |
| **ชั่ง** | ชั่งผลผลิต หักเข่ง แยกเกรด กรอบตัวเลขพื้นหลังสวนทุเรียน ออกบิล PDF/รูปภาพ เปลี่ยนโลโก้หัวบิลได้ · **ชั่งดูพร้อมกัน 2 จอแบบเรียลไทม์ (`/weigh/live/:code`)** ผ่าน Supabase Realtime พร้อม QR Code + รหัสห้อง 6 หลัก + นับจำนวนผู้ชม + เสียงอ่านภาษาไทย (คู่ค้าดูได้ทันทีไม่ต้องสมัคร) |
| **ชุมชนชาวสวน (`/posts`)** | ปุ่ม `โพสต์` บนแถบหัว (และแถบข้างบนจอคอม) · ผู้เยี่ยมชมอ่านประกาศ กระทู้ และคอมเมนต์ได้ทันที · เข้าสู่ระบบเพื่อตั้งโพสต์ แนบรูป กดถูกใจ และคอมเมนต์ · **สิทธิ์แอดมิน** สำหรับ `toktor16@gmail.com` ลงหมวด `ประกาศ`, ปักหมุดไว้บนสุด และลบโพสต์/คอมเมนต์ได้ |
| **บัญชี & โปรไฟล์** | ลองใช้ก่อนได้เลย (Guest-First) · เข้าสู่ระบบด้วย **Google (Gmail)** หรือ **อีเมล/รหัสผ่าน** · ซิงก์ข้อมูลออฟไลน์ขึ้นคลาวด์อัตโนมัติ (Last-Write-Wins) · **แก้ไขชื่อที่แสดงและรูปโปรไฟล์** (อัปเดตทั้งโพสต์/คอมเมนต์เดิมทันที) · ออกจากระบบจะซิงก์ข้อมูลล่าสุดขึ้นคลาวด์ก่อนแล้วล้างแคชในเครื่องสะอาด (กันข้อมูลค้างและกันปนข้ามบัญชี) |
| **ตั้งค่า & PWA** | โหมดสว่าง/มืด · ชื่อสวน · สำรอง/กู้คืน JSON · ประเภทงาน · คู่มือทีละขั้น · ปุ่ม **ตรวจหาอัปเดตเวอร์ชันใหม่** + ระบบอัปเดต PWA อัตโนมัติบน iPhone (`public/_headers` + `pwaUpdate.js`) · ปุ่ม **แอดไลน์ติดต่อผู้ดูแล** ขนาดใหญ่ (`https://line.me/ti/p/Nm1LJdqUxF`) |

---

## ระบบดีไซน์ (Crisp Field — แบบ A)

- **ลบสวิตช์สลับหน้าตา iOS / แบบเดิมออกถาวร** เหลือหน้าตาโมเดิร์นชุดเดียวทั้งแอป (มือถือ `<960px` เป็นแถบเมนูล่างติดขอบ 5 แท็บ + แถบหัวโปร่งแสง · จอคอม `≥960px` เป็นเมนูแถบซ้าย)
- **สีแบรนด์จาก `design/brand/brand-profile.webp`:**
  - เขียวป่า `#163D18` · เขียวใบไม้ `#83B928` · ทองทุเรียน `#B58A35` · ครีมแบรนด์ `#FAF3E5`
  - พื้นหลังขาวอมเทาคลีน `#F5F7F3` · การ์ดขาว `#FFFFFF` ขอบบางคมชัด · โหมดมืด `#0E1510` / `#162019`
- **ฟอนต์:** `@fontsource/noto-sans-thai` (400–800) ฝังออฟไลน์ในแอป พร้อม `tabular-nums`
- **ภาพประกอบออฟไลน์:** `public/art/today-orchard.jpg` (วิวสวนหน้าวันนี้) และ `public/art/weigh-orchard.jpg` (พื้นหลังกรอบตัวเลขหน้าชั่ง)
- **หลัก UX/UI:** ออกแบบเพื่อชาวสวนและผู้สูงอายุ ปุ่มหลัก ≥48px มีคำไทยคู่ไอคอนชัดเจน คอนทราสต์สูงกลางแดด

---

## คำสั่งพัฒนา

ต้องมี **Node.js 22 ขึ้นไป**

```bash
npm install
npm run dev              # เปิด http://localhost:5173
npm run dev -- --host    # เปิดให้มือถือใน Wi-Fi เดียวกันเข้าได้
npm test                 # รันชุดเทสต์ Vitest (tests/*.test.js)
npm run build            # บิลด์ dist/ พร้อม Service Worker (PWA)
npm run preview          # ทดสอบไฟล์ที่ build แล้ว
```

---

## โครงสร้างโฟลเดอร์สำคัญ

```
src/
  main.jsx, App.jsx, routes.jsx   จุดเริ่มแอป แถบหัว (ปุ่มโพสต์ + โปรไฟล์) เส้นทางหน้า
  config.js                       แหล่งแผนที่, APP_VERSION + APP_BUILD อัตโนมัติ, ลิงก์ LINE ผู้ดูแล
  styles.css                      ระบบดีไซน์ Crisp Field ทั้งหมด (Light / Dark / Desktop)
  theme.js                        สลับโหมดมืด/สว่าง และสี meta theme-color
  db/
    db.js                         ตาราง IndexedDB (Dexie) ชื่อ meephon
    repo.js                       ฟังก์ชันเขียนข้อมูล + ตัวแจ้งเตือน auto-sync (onDbWrite)
    hooks.js                      React hooks อ่านข้อมูลสดจาก Dexie
  lib/
    supabase.js                   Supabase client (อ่านจาก VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY)
    sync.js, syncMerge.js         ซิงก์ออฟไลน์-คลาวด์ (LWW) + resetLocalDataForGuest() ตอนออกจากระบบ
    liveWeigh.js                  รหัสห้อง 6 หลัก และ payload ชั่งสด 2 จอ
    community.js                  API โพสต์/ประกาศ/คอมเมนต์/ถูกใจ/เช็กสิทธิ์แอดมิน
    productPhoto.js               ย่อรูปสินค้า (≤640px) และครอปรูปโปรไฟล์สี่เหลี่ยม (240×240)
    pwaUpdate.js                  ตรวจหาอัปเดต Service Worker อัตโนมัติบน iOS/Android
    stock.js, costs.js, allocate.js, weigh.js, area.js, coords.js, geocode.js, imagery.js, backup.js, calendar.js, format.js, share.js, logo.js, uuid.js, install.js
  components/                     ListGroup (Group/Row/Switch), Sheet, Icon, BottomNav, ui, DateField, BlobImg
  features/
    auth/                         AuthContext, AuthModal (Google + Email), ProfileSheet
    community/                    PostsPage, PostComposerSheet, PostCommentsSheet
    today/                        TodayPage (+ แถบประกาศผู้ดูแล), ActivityForm, CalendarPage, HistoryPage
    plots/                        PlotsPage, PlotMap, PlotForm, PlotSheet
    stock/                        StockPage (รูปย่อ + หมวดเพิ่มเอง), ProductForm, ProductDetail, PurchaseForm, AdjustForm
    reports/                      ReportsPage (รองรับหมวดสินค้าที่เพิ่มเอง), Bars
    weigh/                        WeighPage (3 โหมด), LiveShareSheet (QR), LiveWeighPage (2 จอ), useLiveBroadcast, Keypad, SummaryPage, BillView, BillsPage
    settings/                     SettingsPage (บัญชี/โปรไฟล์/ซิงก์/สวน/สำรอง), AppTab (อัปเดต + LINE ใหญ่)
    tour/                         คู่มือแนะนำแต่ละหน้า
public/
  art/                            today-orchard.jpg, weigh-orchard.jpg
  brand/, icons/                  โลโก้และไอคอน PWA
  _headers                        Cache-Control: no-cache สำหรับ sw.js / index.html บน Cloudflare
wrangler.jsonc                    ตั้งค่า Cloudflare Workers Static Assets (SPA fallback)
.env.production                   ค่า Public Supabase URL + Publishable Key สำหรับ Cloudflare build
tests/                            Unit tests (Vitest)
docs/                             เอกสารออกแบบ (design.md และ specs/)
```

---

## ฐานข้อมูล Supabase (Postgres + RLS)

เปิดใช้งาน **Row Level Security (RLS)** ครบทุกตาราง (ตรวจผ่าน Supabase Security Advisors):

- **ข้อมูลสวน & ซิงก์คลาวด์ (ส่วนตัวเฉพาะเจ้าของบัญชี):**
  - `public.profiles` (`id`, `display_name`, `avatar_url`)
  - `public.gardens` (`id`, `owner_id`, `name`, `data`, `created_at_ms`, `updated_at_ms`, `deleted_at_ms`)
  - `public.garden_members` (เผื่อขยายระบบชวนคนในบ้าน/คนงานในอนาคต)
  - `public.garden_records` (เก็บทั้ง 9 คอลเลกชันของ Dexie เป็น JSONB พร้อม `updated_at_ms`)
  - `public.user_settings` (`theme`, `billLogo`, `weighVoice`, `productCategories`)
- **ชุมชนชาวสวน & แอดมิน:**
  - `public.app_admins` (อ่านได้อย่างเดียวจากฝั่งหน้าเว็บ — ปัจจุบันกำหนดสิทธิ์ให้ `toktor16@gmail.com`)
  - `public.community_posts` (`author_id`, `author_name`, `author_avatar`, `author_is_admin`, `category`, `body`, `photo_url`, `is_pinned`) — ทุกคนอ่านได้, ล็อกอินเพื่อโพสต์, เฉพาะแอดมินลง `ประกาศ` / ปักหมุด / ลบโพสต์คนอื่นได้
  - `public.community_comments` (`post_id`, `author_id`, `author_name`, `author_avatar`, `author_is_admin`, `body`)
  - `public.community_likes` (`post_id`, `user_id`)
- **Realtime:** ชั่งสด 2 จอใช้ **Supabase Realtime Broadcast + Presence** บน channel `weigh:live:<6-char-code>` (ไม่สร้างแถวใน DB, ไม่ต้องล็อกอินฝั่งผู้ซื้อ)

---

## การ Deploy ขึ้น Cloudflare Workers

1. โค้ดอยู่ที่ `sakarin-16/Meephol` (branch `main`)
2. Cloudflare Workers Build Settings:
   - **Root directory:** `/`
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
3. `.env.production` มีค่า Publishable Supabase อยู่แล้ว และ `wrangler.jsonc` เสิร์ฟ `dist/` พร้อม `not_found_handling: "single-page-application"`
4. เมื่อต่อโดเมนเองในอนาคต (เช่น `meephol.com`): เพิ่มโดเมนใน Cloudflare → `Domains → + Add Domain` และเพิ่ม URL ใน **Supabase → Authentication → URL Configuration** (`Site URL` & `Redirect URLs`) รวมถึง Google Cloud Console `Authorized JavaScript origins`

---

## กติกาที่ต้องรักษาไว้เมื่อทำต่อ

- **ไม่ลบจริงในข้อมูลสวน:** ทุกแถวใน Dexie ใช้ `deletedAt` เพื่อคำนวณต้นทุนย้อนหลังได้ถูกต้องเสมอ
- **ตรรกะเงิน สต็อก พื้นที่ ชั่ง ซิงก์:** เขียนเป็นฟังก์ชันล้วนใน `src/lib/` พร้อมเทสต์ใน `tests/` และรัน `npm test && npm run build` ให้ผ่านก่อน push
- **ห้ามใช้ฟอนต์/ไอคอนของ Apple (SF Pro / SF Symbols)** และห้ามใส่ `service_role` key ฝั่งหน้าเว็บเด็ดขาด

---

## ไอเดียงานต่อยอดในอนาคต

- กำไรต่อแปลงต่อฤดู (เชื่อมรายได้จากบิลชั่งกับต้นทุนจากสต็อก)
- ชื่อร้าน ที่อยู่ เบอร์โทรบนหัวบิล + จำรายชื่อผู้ซื้อและราคาแต่ละเกรดจากครั้งก่อน
- ชวนคนในบ้าน/คนงานเข้าสวนเดียวกัน (ต่อยอดจากตาราง `garden_members` ที่มีอยู่แล้ว)
- ระบบเตือนรอบใส่ปุ๋ย/พ่นยา และแจ้งเตือนเมื่อมีคนมาคอมเมนต์ตอบโพสต์ของเรา
- ย้ายโดเมนเป็นโดเมนหลัก (เช่น `meephol.com`)
