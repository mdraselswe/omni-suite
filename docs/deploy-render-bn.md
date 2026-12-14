# OmniSuite ফ্রিতে চালানো: Render + Neon + Backblaze B2 (কার্ড ছাড়া)

এই গাইড শেষ করলে OmniSuite চলবে `https://omnisuite.shojashapta.com`-এ, মাসে ৳০ খরচে। অন্য ডোমেইন হলে সব জায়গায় শুধু ঠিকানাটা বদলে নেবেন।

| অংশ            | কোথায়                                 | ফ্রিতে কী পাবেন                  |
| -------------- | ------------------------------------- | ------------------------------- |
| অ্যাপ           | Render (free web service)             | ৫১২ MB RAM, মাসে ৭৫০ ঘণ্টা       |
| ডাটাবেস        | Neon (free)                           | ১ GB Postgres, মাসে ১০০ CU-ঘণ্টা |
| আপলোড করা ফাইল | Neon Object storage (বা Backblaze B2) | ৫ GB (B2: ১০ GB) ফ্রি            |
| ইমেইল          | Brevo (free)                          | দিনে ৩০০ ইমেইল                  |

**যা জেনে রাখবেন:**

- ১৫ মিনিট কেউ না ঢুকলে অ্যাপ ঘুমিয়ে পড়ে। পরে প্রথমবার খুলতে প্রায় ১ মিনিট লাগে।
- ঘুমিয়ে থাকার সময় background কাজ (রিমাইন্ডার, শিডিউল) চলে না। জেগে উঠলে চলে।
- Client-এর নিজস্ব ডোমেইন (portal.clientdomain.com) এখানে নিজে থেকে হয় না। প্রতিটা Render-এ হাতে যোগ করতে হয়।
- ফ্রি প্ল্যানের নিয়ম বদলাতে পারে। সাইনআপের সময় একবার মিলিয়ে নেবেন।

ধাপগুলো এই ক্রমেই করুন। প্রতিটা ধাপে যে মান পাবেন, একটা নোটে লিখে রাখুন। শেষে Render-এ সব বসাবেন।

---

## ১. কোড GitHub-এ রাখুন

Render কোড নেয় GitHub থেকে। আপনার রিপো `github.com/mdraselswe/omni-suite`-এ সর্বশেষ কোড push করা আছে কিনা দেখে নিন। Private রিপো হলেও চলবে।

## ২. Neon: ডাটাবেস

1. [neon.com](https://neon.com)-এ GitHub বা Google দিয়ে সাইনআপ করুন।
2. **New Project** খুলুন:
   - নাম: `omnisuite`
   - Region: **AWS Asia Pacific (Singapore)**। বাংলাদেশ আর অস্ট্রেলিয়া দুই জায়গা থেকেই এটা কাছে।
3. Dashboard-এ **Connect** চাপুন। **Connection pooling বন্ধ** রাখুন (পুরো ঠিকানায় `-pooler` থাকবে না)। তারপর connection string কপি করুন।
4. ঠিকানাটা এমন দেখাবে:
   ```
   postgresql://neondb_owner:XXXX@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```
   শেষে `?sslmode=require` আছে কিনা দেখুন।

→ নোটে লিখুন: **DATABASE_URL**

## ৩. ফাইল রাখার জায়গা

**সবচেয়ে সহজ: Neon-এর নিজের Object storage** (ফ্রিতে প্রতি project-এ ৫ GB, আলাদা অ্যাকাউন্ট লাগে না)। `omnisuite.shojashapta.com` এভাবেই চালানো হয়েছে।

1. Neon project তৈরির সময় **Object storage** চালু করে একটা **Private** bucket বানান (যেমন `omnisuite-files`)। পরে করতে চাইলে Project → **Object storage → Create bucket**।
2. **Object storage → Connect → .env** থেকে নিন:
   - `AWS_ENDPOINT_URL_S3` → **S3_ENDPOINT**
   - `AWS_REGION` → **S3_REGION** (Singapore হলে `ap-southeast-1`)
3. ওই জায়গাতেই credential generate করুন:
   - Access key ID → **S3_ACCESS_KEY_ID**
   - Secret → **S3_SECRET_ACCESS_KEY**

   Secret একবারই দেখায়, তাই সাথে সাথে কপি করুন।

Neon-এ না করতে চাইলে Backblaze B2 ব্যবহার করুন (নিচে)।

### বিকল্প: Backblaze B2

1. [backblaze.com](https://www.backblaze.com/sign-up/cloud-storage)-এ **B2 Cloud Storage**-এ সাইনআপ করুন।
2. **Buckets → Create a Bucket**:
   - নাম: ইউনিক কিছু, যেমন `shojashapta-omnisuite-files`
   - Files in Bucket: **Private**
   - Encryption: Enable
3. Bucket-এর পাশে **Endpoint** দেখাবে, যেমন `s3.us-east-005.backblazeb2.com`।
   - `S3_ENDPOINT` = `https://s3.us-east-005.backblazeb2.com`
   - `S3_REGION` = মাঝের অংশ, যেমন `us-east-005`
4. **Application Keys → Add a New Application Key**:
   - নাম: `omnisuite`
   - Allow access to: শুধু ওপরের bucket
   - Type of access: **Read and Write**
5. যে দুটো মান দেখাবে, সেগুলো **এখনই কপি করুন** (পরে আর দেখায় না):
   - `keyID` → **S3_ACCESS_KEY_ID**
   - `applicationKey` → **S3_SECRET_ACCESS_KEY**

→ নোটে লিখুন: **S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY**

**B2 কার্ড চাইলে বিকল্প হলো Supabase Storage।** নতুন project খুলুন (region Singapore) → Storage → New bucket (private) → Project Settings → Storage → **S3 Connection** থেকে endpoint ও region নিন → **New access key** বানান। Supabase-এর ফ্রি project এক সপ্তাহ ব্যবহার না হলে pause হয়ে যায়, তখন dashboard থেকে আবার চালু করতে হয়। এজন্যই প্রথম পছন্দ B2।

## ৪. Brevo: ইমেইল পাঠানো

Render-এর ফ্রি প্ল্যান সাধারণ ইমেইল port (25, 465, 587) বন্ধ রাখে। Brevo port **2525** দেয়, তাই এটা কাজ করে।

1. [brevo.com](https://www.brevo.com)-এ সাইনআপ করুন।
2. **Senders, Domains & Dedicated IPs → Domains → Add a domain** → `shojashapta.com`। Brevo যে DNS রেকর্ডগুলো (TXT, DKIM) দেখাবে, সেগুলো `shojashapta.com`-এর DNS-এ যোগ করে verify করুন। না করলে মেইল spam-এ যাবে।
3. **SMTP & API → SMTP** থেকে login (একটা ইমেইলের মতো দেখতে) আর **SMTP key** নিন।
4. Render-এ তিনটা ঘর:
   - `SMTP_URL` = `smtp://smtp-relay.brevo.com:2525` (blueprint নিজেই বসায়)
   - `SMTP_USER` = Brevo-র login (যেমন `abc@smtp-brevo.com`)
   - `SMTP_PASSWORD` = SMTP key (`xsmtpsib-...`), নিজের ঘরে, কোনো URL-encoding লাগে না

→ নোটে লিখুন: **SMTP_USER**, **SMTP_PASSWORD**, আর **MAIL_FROM** = `OmniSuite <no-reply@shojashapta.com>`

## ৫. Google Sign-in (OAuth)

1. [console.cloud.google.com](https://console.cloud.google.com) → **Google Auth Platform → Clients**। আগের client থাকলে সেটা খুলুন, না থাকলে **Create client** (Web application)।
2. **Authorised JavaScript origins**: `https://omnisuite.shojashapta.com`
3. **Authorised redirect URIs**:
   - `https://omnisuite.shojashapta.com/api/auth/callback/google`
   - `https://omnisuite.shojashapta.com/api/google/callback`
4. Drive backup ব্যবহার করলে **Google Drive API** আর **Google Sheets API** চালু রাখুন।

→ নোটে লিখুন: **GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET**

## ৬. Render: অ্যাপ চালু করা

1. [render.com](https://render.com)-এ **GitHub দিয়ে** সাইনআপ করুন, আর রিপোতে access দিন।
2. **New → Blueprint** → `omni-suite` রিপো বেছে নিন। Render নিজে থেকে রিপোর `render.yaml` পড়বে।
3. Render মানগুলো চাইবে। এভাবে বসান:

| Key                                                                                 | মান                                            |
| ----------------------------------------------------------------------------------- | ---------------------------------------------- |
| `APP_URL`                                                                           | `https://omnisuite.shojashapta.com`            |
| `NEXT_PUBLIC_SITE_URL`                                                              | `https://omnisuite.shojashapta.com`            |
| `DATABASE_URL`                                                                      | ধাপ ২                                          |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                                          | ধাপ ৫                                          |
| `PLATFORM_ADMIN_EMAILS`                                                             | আপনার ও পার্টনারের Google ইমেইল, কমা দিয়ে আলাদা |
| `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`                                           | ধাপ ৪                                          |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | ধাপ ৩                                          |
| `CUSTOM_DOMAIN_TARGET`                                                              | `omnisuite.shojashapta.com`                    |

`BETTER_AUTH_SECRET` আর `ENCRYPTION_KEY` Render নিজেই random বানাবে। **এগুলো পরে কখনো বদলাবেন না।** `ENCRYPTION_KEY` বদলালে সংরক্ষিত token আর পড়া যাবে না।

4. **Apply** চাপুন। প্রথম build-এ ১০-১৫ মিনিট লাগতে পারে। **Logs** ট্যাবে দেখবেন।
5. শেষ হলে `https://omnisuite-xxxx.onrender.com` ঠিকানা পাবেন। এখনই sign-in করবেন না, আগে ডোমেইন বসান (ধাপ ৭), কারণ Google sign-in শুধু আপনার ডোমেইনে কাজ করবে।

## ৭. ডোমেইন: omnisuite.shojashapta.com

1. Render-এ service → **Settings → Custom Domains → Add** → `omnisuite.shojashapta.com`।
2. Render একটা CNAME target দেখাবে (যেমন `omnisuite-xxxx.onrender.com`)।
3. `shojashapta.com`-এর DNS প্যানেলে (যেখান থেকে ডোমেইন কিনেছেন, বা Cloudflare) যোগ করুন:

   | Type  | Name        | Value                         |
   | ----- | ----------- | ----------------------------- |
   | CNAME | `omnisuite` | `omnisuite-xxxx.onrender.com` |

   Cloudflare হলে proxy বন্ধ রাখুন (grey cloud)।

4. Render-এ **Verify** চাপুন। কয়েক মিনিট থেকে কয়েক ঘণ্টা লাগতে পারে। HTTPS নিজে থেকেই চালু হবে।

## ৮. প্রথম sign-in

1. `https://omnisuite.shojashapta.com` খুলুন (ঘুমিয়ে থাকলে ১ মিনিট অপেক্ষা করুন)।
2. `PLATFORM_ADMIN_EMAILS`-এ দেওয়া Google অ্যাকাউন্ট দিয়ে sign in করুন।
3. `/onboarding` থেকে প্রথম business তৈরি করুন।
4. একটা ফাইল আপলোড করে দেখুন। তারপর B2 bucket-এ গিয়ে দেখুন ফাইলটা এসেছে কিনা।

## ৯. আপডেট

`main` branch-এ push করলেই Render নিজে থেকে নতুন build করে চালু করবে (`autoDeploy`)। Database migration server চালু হওয়ার সময় নিজেই চলে।

## ১০. ব্যাকআপ (জরুরি)

Neon-এর ফ্রি প্ল্যানে মাত্র কয়েক ঘণ্টার পুরোনো অবস্থায় ফেরত যাওয়া যায়। তাই:

- প্রতিটা business-এ **Settings → Backup**-এ Google Sheets/Drive ব্যাকআপ চালু রাখুন।
- মাসে একবার নিজের কম্পিউটার থেকে পুরো ডাটাবেসের কপি নিন:
  ```
  pg_dump "DATABASE_URL" -Fc -f omnisuite-YYYY-MM-DD.dump
  ```
- B2-এর ফাইলগুলো B2-তেই নিরাপদ থাকে। চাইলে bucket-এ "Keep all versions" চালু রাখুন।

## সমস্যা হলে (Render → Logs)

| Log-এ যা দেখবেন                          | কী করবেন                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `FILE_STORAGE=s3 needs S3_...`           | ধাপ ৩-এর মানগুলো Render-এর Environment-এ বসান                                                                        |
| `Database migration failed`              | `DATABASE_URL` ঠিক আছে কিনা, শেষে `?sslmode=require` আছে কিনা দেখুন                                                  |
| `S3 upload failed: 403`                  | B2 key-টা ওই bucket-এর জন্য Read and Write কিনা, আর `S3_REGION` endpoint-এর সাথে মেলে কিনা দেখুন                      |
| `Ran out of memory` বা বারবার restart    | ফ্রি ৫১২ MB যথেষ্ট হচ্ছে না। Render Starter প্ল্যান বা VPS-এ যান (`docs/deployment.md`)                                  |
| Google sign-in-এ `redirect_uri_mismatch` | ধাপ ৫-এর redirect URI হুবহু মিলিয়ে দেখুন                                                                               |
| ইমেইল যাচ্ছে না                           | `SMTP_URL`-এ port `2525` আছে কিনা, আর `SMTP_USER`/`SMTP_PASSWORD` ঠিক আছে কিনা দেখুন (log-এ `535` মানে key/login ভুল) |
