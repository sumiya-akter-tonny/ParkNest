# ParkNest — Smart Campus Parking Management System

ParkNest হলো university campus-এর parking slot, vehicle entry/exit, parking fee, payment এবং violation record পরিচালনার একটি web application। এটি তোমার presentation-এর stack অনুযায়ী তৈরি: HTML/CSS/JavaScript, Node.js + Express এবং MySQL 8। UI responsive, mobile-friendly এবং ছোট animation-সহ তৈরি।

## ZIP-এর ভেতরে কী আছে?

- `public/` — Login/setup screen, dashboard, live parking map, vehicle directory, parking history, payments, violations, reports, responsive CSS এবং animation।
- `backend/server.js` — Express API এবং business logic।
- `backend/db.js` — MySQL connection pool।
- `backend/auth.js` — JWT login verification এবং role access control।
- `database/schema.sql` — ৮টি relational table, sample zones/slots এবং double-booking guard triggers।
- `.env.example` — database connection configuration-এর template।

## ১. প্রয়োজনীয় software

1. **Node.js** (তোমার Node v24 থাকলে ঠিক আছে)। যাচাই: `node -v`
2. **MySQL Server 8.0** এবং MySQL Workbench। Workbench শুধু GUI; MySQL Server-ও install/running থাকতে হবে।
3. **VS Code**

## ২. ZIP extract ও project open

1. `ParkNest.zip` extract করো।
2. VS Code → **File → Open Folder** → extracted `ParkNest` folder select করো।
3. VS Code-এ **Terminal → New Terminal** খুলবে। Terminal-এর current directory যেন ParkNest folder হয়।

## ৩. Database তৈরি

1. MySQL Server চালু করো এবং MySQL Workbench খুলে local connection-এ connect করো।
2. `database/schema.sql` ফাইলটি Workbench-এ open করো।
3. পুরো script execute করো (lightning icon)। `parknest` database এবং প্রয়োজনীয় tables তৈরি হবে।
4. Script-এর শেষে trigger-ও তৈরি হবে। SQL error এলে MySQL Server version এবং error message দেখে ঠিক করো; শুধু Workbench install থাকলে হবে না।

## ৪. Environment file তৈরি

Project root-এ `.env.example`-এর copy করে নাম দাও `.env` (নামের শুরুতে dot থাকবে)। `.env` খুলে নিজের MySQL password বসাও:

```env
PORT=3000
JWT_SECRET=এখানে-লম্বা-এবং-আলাদা-secret-দাও
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=তোমার_MySQL_password
DB_NAME=parknest
```

`DB_PASSWORD`-এ তোমার MySQL root password বসবে। MySQL-এ password না দিয়ে setup করলে value ফাঁকা রাখতে পারো। `JWT_SECRET`-এর জন্য production-এ শক্তিশালী random secret ব্যবহার করবে। `.env` কাউকে share করবে না।

## ৫. Dependencies install ও app run

VS Code terminal-এ project root থেকে:

```bash
npm install
npm start
```

তারপর browser-এ **http://localhost:3000** খোলো। Server চালু থাকা terminal বন্ধ করলে app বন্ধ হয়ে যাবে। Development-এর সময় auto-restart চাইলে `npm run dev` চালাতে পারো।

### Windows PowerShell-এ `npm.ps1 cannot be loaded` এলে

তোমার PowerShell execution policy `npm.ps1` block করতে পারে। Policy বদলানো ছাড়াই নিচের command ব্যবহার করো:

```powershell
npm.cmd -v
npm.cmd install
npm.cmd start
```

অথবা Windows Command Prompt (cmd) terminal-এ `npm install` এবং `npm start` চালাও। শুধু এই error-এর জন্য security policy পরিবর্তন করার দরকার নেই।

## ৬. প্রথম admin account

1. প্রথমবার `http://localhost:3000` খুলে **Set up admin** চাপো।
2. নাম, email এবং অন্তত ৮ অক্ষরের password দিয়ে **Create workspace** করো।
3. এরপর ওই email/password দিয়ে sign in করো। Setup endpoint কেবল তখনই কাজ করবে যখন database-এ কোনো user নেই।

## ৭. Demo কীভাবে দেখাবে

1. **Vehicles → Add vehicle**: plate, vehicle type, owner name/email দাও। Plate number unique হতে হবে।
2. **Live parking → green slot** অথবা **Record entry**: registered vehicle-এর plate এবং free slot বেছে entry record করো।
3. Slot লাল/occupied দেখাবে। Dashboard-এ occupancy update হবে।
4. Occupied slot-এ click করে payment method বেছে **Record exit** করো। Fee zone-এর hourly rate অনুযায়ী পূর্ণ ঘণ্টা হিসেবে গণনা হবে (সর্বনিম্ন এক ঘণ্টার rate)। Payment record তৈরি হবে এবং slot আবার free হবে।
5. **Parking history / Payments**-এ records দেখো; CSV export করা যায়।
6. **Violations**-এ registered vehicle-এর violation ও fine যোগ করা যায়। **Reports** admin role-এ দেখা যাবে।

## ৮. Database-এ থাকা table

- `users` — login, role এবং password hash
- `vehicle_owners` — owner profile
- `vehicles` — plate number ও vehicle details
- `parking_zones` — zone ও hourly rate
- `parking_slots` — slot ও zone relation
- `parking_sessions` — entry, exit, duration, fee ও status
- `payments` — payment method, amount ও status
- `violations` — violation details ও fine

## ৯. User role

- **admin**: dashboard, vehicles, parking, payments, violations, reports এবং vehicle delete
- **guard**: vehicle register, parking entry/exit এবং violation record
- **owner**: বর্তমান build-এ login role আছে, কিন্তু owner-এর আলাদা self-service dashboard/vehicle CRUD screen এখনো তৈরি করা হয়নি।

## ১০. Troubleshooting

- **`mysql` is not recognized**: Windows-এ MySQL CLI PATH-এ নেই হতে পারে। Workbench দিয়ে `schema.sql` চালাতে পারো; CLI দরকার নেই।
- **Database disconnected**: MySQL Server service চালু আছে কি না দেখো, `.env`-এর password/database name যাচাই করো, `parknest` database তৈরি হয়েছে কি না নিশ্চিত করো।
- **Port 3000 already in use**: `.env`-এ `PORT=3001` করে server restart করো, তারপর `http://localhost:3001` খোলো।
- **Cannot register duplicate plate**: একই plate number একবারই register করা যাবে।
- **Slot already occupied**: আগে ওই session-এর exit record করতে হবে। Database trigger-ও double booking আটকায়।
- **`npm.ps1` blocked**: `npm.cmd install` এবং `npm.cmd start` ব্যবহার করো।

## Project status / important note

এটি একটি runnable academic project starter; frontend ও API বাস্তব MySQL data ব্যবহার করে। তবে production deployment-এর আগে rate limiting, password reset/email verification, audit logging, automated tests, HTTPS, stricter validation, backup strategy এবং real campus payment integration যোগ করা উচিত। Owner role-এর পূর্ণ self-service portal এবং zone/slot management UI-ও future enhancement হিসেবে রাখা হয়েছে।
