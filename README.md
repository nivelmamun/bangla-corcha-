# বাংলা চর্চা — এইচএসসি ২০২৭ ও ২০২৮ অনুশীলন অ্যাপ

জাতীয় শিক্ষাক্রম ও পাঠ্যপুস্তক বোর্ড (NCTB) নির্ধারিত **২০২৬–২০২৭ পরিমার্জিত সাহিত্যপাঠ ও সহপাঠ (HSC 2027 ও 2028)** এবং **বাংলা ২য় পত্র (ব্যাকরণ)** সিলেবাসের ওপর ভিত্তি করে নির্মিত পূর্ণাঙ্গ MCQ ও ব্যাকরণ অনুশীলন ওয়েব অ্যাপ।

এটি সরাসরি **GitHub Pages**-এ স্ট্যাটিক সাইট হিসেবে হোস্ট করা যায় এবং **Supabase**-এর সাথে সিঙ্ক হয়।

---

## ১. GitHub Pages-এ লাইভ করার নিয়ম
1. এই ফোল্ডারের ফাইলগুলো (`.nojekyll`, `index.html`, `admin.html`, `css/`, `js/`, `supabase/`) আপনার GitHub রিপোজিটরিতে Push করুন *(চাইলে `data/` ফোল্ডারের বড় PDF ফাইলগুলো `.gitignore`-এ রেখে শুধু অ্যাপ ও JSON/SQL আপলোড করুন)*।
2. GitHub Repository → **Settings → Pages** → **Source: Deploy from a branch** → **Branch: `main` / `(root)`** সিলেক্ট করে Save করুন।
3. ১–২ মিনিটের মধ্যে আপনার সাইট `https://<username>.github.io/<repo>/` (শিক্ষার্থী অ্যাপ) এবং `https://<username>.github.io/<repo>/admin.html` (শিক্ষক প্যানেল) ঠিকানায় লাইভ হয়ে যাবে!

---

## ২. Supabase-এর সাথে লাইভ সিঙ্ক সেটআপ
1. [Supabase](https://supabase.com/)-এ একটি ফ্রি প্রজেক্ট তৈরি করুন।
2. **SQL Editor**-এ গিয়ে ধারাবাহিকভাবে এই ৪টি ফাইল রান করুন:
   1. `supabase/01_schema.sql` (সব টেবিল ও ইনডেক্স)
   2. `supabase/02_rls.sql` (RLS ও `admin_claim` নিরাপত্তা)
   3. `supabase/03_rpcs.sql` (শিক্ষার্থী ও শিক্ষকের সব PostgREST RPC ফাংশন)
   4. `supabase/04_seed.sql` (HSC 2027–2028 সিলেবাস ও প্রারম্ভিক প্রশ্নব্যাংক)
3. Supabase **Authentication → Users → Add User**-এ গিয়ে শিক্ষকের ইমেইল ও পাসওয়ার্ড তৈরি করুন।
4. Supabase **Settings → API** থেকে `Project URL` এবং `anon / publishable key` কপি করে [`js/config.js`](js/config.js) ফাইলে বসান (অথবা সরাসরি `admin.html` → **সেটিংস ও Supabase** ট্যাব থেকে সেভ করুন)।
5. `admin.html`-এ প্রথমবার লগইন করলেই ওই অ্যাকাউন্টটি স্বয়ংক্রিয়ভাবে `admin_users` টেবিলে শিক্ষক অ্যাডমিন হিসেবে যুক্ত হয়ে যাবে।

> **লোকাল মোড:** Supabase URL না দেওয়া পর্যন্ত অ্যাপটি ব্রাউজারের `localStorage`-এ স্বয়ংক্রিয়ভাবে কাজ করবে—তাই কোনো সার্ভার ছাড়াই সাথে সাথে ব্যবহার করা যায়।
