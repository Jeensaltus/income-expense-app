# Deploy with GitHub JSON Storage

แผนนี้ใช้ Vercel เป็น frontend/API host และใช้ GitHub repo แยกเป็นที่เก็บ `db.json`.

## 1. สร้าง repo data

สร้าง GitHub repository ใหม่ เช่น:

```text
income-expense-data
```

นำไฟล์ `db.json` ปัจจุบันไปไว้ที่ root ของ repo:

```text
db.json
```

แนะนำให้ตั้ง repo เป็น private.

## 2. สร้าง GitHub token

สร้าง Fine-grained personal access token โดยให้สิทธิ์เฉพาะ repo data:

```text
Repository access: Only selected repositories
Repository: income-expense-data
Permissions:
- Contents: Read and write
```

ห้ามนำ token ไปใส่ใน frontend code. ให้ใส่เฉพาะใน Vercel Environment Variables.

## 3. ตั้งค่า Environment Variables ใน Vercel

ตั้งค่าที่ Vercel project:

```env
GITHUB_TOKEN=github_pat_xxx
GITHUB_OWNER=your-github-username
GITHUB_REPO=income-expense-data
GITHUB_BRANCH=main
GITHUB_DB_PATH=db.json
VITE_API_URL=/api
```

ถ้าต้องการจำกัด CORS เพิ่มเติม สามารถตั้ง:

```env
CORS_ORIGIN=https://your-app.vercel.app
```

ถ้าไม่ตั้ง `CORS_ORIGIN` ระบบจะใช้ `*`.

## 4. Deploy frontend/API ไป Vercel

Vercel settings:

```text
Framework Preset: Vite
Build Command: npm run build
Output Directory: dist
```

โปรเจกต์นี้มี Vercel API Functions ในโฟลเดอร์ `api/` แล้ว:

```text
api/admin.ts
api/users/index.ts
api/users/[id].ts
api/transactions/index.ts
api/transactions/[id].ts
```

## 5. ทดสอบหลัง deploy

ทดสอบตามลำดับ:

```text
1. Login
2. Register user
3. Verify admin password
4. Add transaction
5. Delete transaction
6. Delete user
7. เปิด repo data แล้วดูว่า db.json ถูก commit กลับจริง
```

## Local development

ถ้าไม่ได้ตั้ง `VITE_API_URL` frontend จะ fallback ไปที่:

```text
http://localhost:3000
```

ดังนั้น local ยังใช้คำสั่งเดิมได้:

```bash
npm run json-server
npm run dev
```
