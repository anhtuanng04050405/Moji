# Hướng dẫn Deploy Backend Moji lên Render

Tài liệu này hướng dẫn từng bước triển khai backend Node.js/Express của ứng dụng chat **Moji** lên **Render** từ repository GitHub:
`https://github.com/anhtuanng04050405/Moji`

---

## 1. Checklist trước khi push lên GitHub

Trước khi commit/push, bắt buộc kiểm tra để đảm bảo **không có file `.env` hay secret nào** bị đưa lên Git:

1. Mở terminal tại thư mục gốc của repo (`Moji/`) và kiểm tra trạng thái:
   ```bash
   git status
   ```
   Xác nhận danh sách file staged/untracked **KHÔNG** chứa `.env`, `.env.local`, `.env.production` hay khóa bí mật.

2. Kiểm tra danh sách file đang được Git theo dõi:
   ```bash
   git ls-files | grep -E '\.env'
   ```
   *(Trên Windows PowerShell:)*
   ```powershell
   git ls-files | Select-String -Pattern '\.env'
   ```
   Kết quả hợp lệ **chỉ được phép** có:
   - `backend/.env.example`
   - `frontend/.env.example`

3. Xác nhận các file `.gitignore` đã loại trừ đầy đủ:
   - `Moji/.gitignore`: `node_modules/`, `dist/`, `build/`, `.env`, `.env.*`, `!.env.example`
   - `Moji/backend/.gitignore`: `node_modules/`, `.env`, `.env.*`, `!.env.example`
   - `Moji/frontend/.gitignore`: `node_modules/`, `dist/`, `.env`, `.env.*`, `!.env.example`

4. Sau khi đã kiểm tra an toàn, commit và push code lên nhánh chính của repo:
   `https://github.com/anhtuanng04050405/Moji`

---

## 2. Tạo Web Service trên Render

1. Đăng nhập [Render Dashboard](https://dashboard.render.com/).
2. Chọn **New +** → **Web Service**.
3. Kết nối repository GitHub `anhtuanng04050405/Moji` và chọn branch cần deploy (thường là `main`).
4. Cấu hình thông tin cơ bản:
   - **Name**: ví dụ `moji-backend`
   - **Region**: chọn gần người dùng/MongoDB Atlas nhất (ví dụ **Singapore** cho khu vực Việt Nam).
   - **Root Directory** (quan trọng đối với cấu trúc monorepo):
     - **Trường hợp 1 (Khớp với repo hiện tại — `.git` nằm ngay trong `Moji/`)**: điền **`backend`**
     - **Trường hợp 2 (Nếu sau này bạn đưa `.git` ra thư mục cha chứa `Moji/`)**: điền **`Moji/backend`**
     > Cách nhận biết nhanh: mở repo trên GitHub; nếu thấy ngay hai thư mục `backend/` và `frontend/` ở cấp gốc thì dùng `backend`. Nếu thấy thư mục `Moji/` trước rồi mới vào `backend/` thì dùng `Moji/backend`.

5. Chọn môi trường chạy (**Language / Runtime**):

### Tùy chọn A — **Docker** (Khuyến nghị)
- Render sẽ **tự động phát hiện** file `Dockerfile` nằm trong **Root Directory** (`backend/Dockerfile`).
- Image sử dụng `node:22-alpine`, cài dependency production bằng `npm ci --omit=dev`, chạy bằng non-root user `node`.
- **Docker Build Context Directory** để mặc định (trùng với Root Directory).
- Không cần điền Build Command hay Start Command.

### Tùy chọn B — **Node**
Nếu không dùng Docker, chọn runtime **Node** và cấu hình:
- **Build Command**: `npm install`
- **Start Command**: `npm start`

6. Chọn gói **Instance Type**: gói **Free** dùng tốt cho demo/đồ án (xem cảnh báo cold start ở mục 5).

---

## 3. Cấu hình Environment Variables trên Render

Vào mục **Environment** (hoặc **Environment Variables**) của Web Service và thêm đầy đủ các biến sau:

| Biến môi trường | Giá trị / Ví dụ | Ghi chú |
|---|---|---|
| `MONGODB_CONNECTIONSTRING` | `mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/moji?retryWrites=true&w=majority` | Connection string từ MongoDB Atlas. Nhớ mở **Network Access** cho `0.0.0.0/0` để Render kết nối được. |
| `ACCESS_TOKEN_SECRET` | `<chuỗi-hex-64-byte>` | Khóa ký JWT. Tạo ngẫu nhiên an toàn bằng lệnh bên dưới; **không dùng lại** secret dev. |
| `CLIENT_URL` | `https://your-moji-app.vercel.app` | URL frontend trên Vercel (không có dấu `/` cuối). Nếu có nhiều origin (ví dụ preview/domain phụ), phân tách bằng dấu phẩy `,` (VD: `https://moji.vercel.app,https://moji-staging.vercel.app`). |
| `NODE_ENV` | `production` | Bắt buộc đặt là `production` để cookie `refreshToken` bật `sameSite: "none"` và `secure: true` khi chạy cross-domain qua HTTPS. |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` | URL dự án Supabase dùng cho Storage. |
| `SUPABASE_SERVICE_ROLE_KEY` | `<your_service_role_key>` | **CHỈ dùng phía server.** TUYỆT ĐỐI không commit lên Git và không đưa vào biến `VITE_*` của frontend. |
| `SUPABASE_STORAGE_BUCKET` | `moji-uploads` | Tên bucket lưu trữ file upload/avatar trên Supabase Storage. |

### Cách tạo `ACCESS_TOKEN_SECRET` (64-byte hex)

Chạy một trong hai lệnh sau trên máy local để sinh chuỗi ngẫu nhiên:

```bash
# Dùng Node.js
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

```bash
# Hoặc dùng OpenSSL
openssl rand -hex 64
```

### Lưu ý về biến `PORT`
- **Không cần** tự đặt `PORT` thủ công trên Render.
- Render **tự động inject** biến `PORT` (thường là `10000`) vào container lúc chạy.
- Backend cần lắng nghe trên **`0.0.0.0`** và **`process.env.PORT`** để Render health check và định tuyến traffic vào service.
- Trong `Dockerfile`, `ENV PORT=5001` và `EXPOSE 5001` chỉ đóng vai trò giá trị mặc định khi chạy container ở máy local.

---

## 4. Health Check Path & Xác minh sau deploy

Trong phần **Settings → Health & Alerts** của Web Service trên Render:

- **Health Check Path**: `/api/health`
  - Endpoint trả về HTTP `200 OK` với body:
    ```json
    { "status": "ok" }
    ```

Sau khi deploy báo **Live**, kiểm tra nhanh các URL sau (thay `<render-url>` bằng domain Render cấp cho bạn, ví dụ `https://moji-backend.onrender.com`):

1. **Health check**: `GET <render-url>/api/health` → trả `200` và `{"status":"ok"}`.
2. **Swagger UI**: `<render-url>/api-docs` → hiển thị giao diện tài liệu API Moji.
3. **OpenAPI JSON**: `<render-url>/api-docs.json` → trả về JSON spec.
4. **Logs**: kiểm tra tab **Logs** trên Render không có lỗi kết nối MongoDB Atlas hay thiếu biến môi trường.

---

## 5. Cảnh báo Cold Start & Lưu ý Cross-Domain (CORS / Cookie / Socket.IO)

### Cảnh báo Cold Start (Render Free Tier)
- Trên gói **Free**, Render sẽ tự động đưa service vào trạng thái ngủ (*spin down*) sau khoảng **15 phút** không có request.
- Request đầu tiên sau khi ngủ sẽ mất khoảng **30–60 giây** để khởi động lại (*cold start*). Trong thời gian đó, frontend có thể tạm thời thấy timeout hoặc chậm tải tin nhắn/đăng nhập.
- Để tránh ảnh hưởng khi demo/production thực tế, có thể nâng lên gói trả phí (*Starter*) để service luôn chạy liên tục.

### Lưu ý Cookie & CORS Cross-Domain (Vercel ↔ Render)
- Frontend (Vercel) và Backend (Render) nằm trên **2 domain khác nhau** (`*.vercel.app` vs `*.onrender.com`), vì vậy:
  - Phải đặt **`NODE_ENV=production`** trên Render để cookie `refreshToken` được set với `httpOnly: true`, `secure: true`, `sameSite: "none"`.
  - Cả hai phía đều bắt buộc chạy **HTTPS** (Vercel và Render cung cấp sẵn).
  - Giá trị **`CLIENT_URL`** trên Render phải khớp **chính xác** origin của frontend Vercel (scheme + domain, không có dấu `/` ở cuối). Không dùng `*` khi bật `credentials: true`.
  - Trên frontend, Axios/fetch cần bật `withCredentials: true` (hoặc `credentials: "include"`).
  - Lưu ý: một số trình duyệt/chế độ ẩn danh (Safari, Brave, Chrome chặn third-party cookie) có thể hạn chế gửi cookie cross-site `*.onrender.com` ↔ `*.vercel.app`. Khi dùng production lâu dài, nên cấu hình custom subdomain cùng root domain (ví dụ `app.yourdomain.com` và `api.yourdomain.com`).

### Lưu ý về Socket.IO
- Khi triển khai tính năng realtime với Socket.IO trên Render:
  - Cấu hình CORS của Socket.IO phải khớp với danh sách `CLIENT_URL` và bật `credentials: true`.
  - Đảm bảo backend gắn Socket.IO vào cùng `http.Server` đang lắng nghe trên `0.0.0.0:${PORT}`.
  - Khi service vừa ngủ dậy do cold start trên gói Free, client Socket.IO nên bật cơ chế tự động kết nối lại (*reconnection*).

---

## 6. Kiểm tra nhanh Docker ở máy local (Tùy chọn)

Nếu máy bạn có cài Docker Desktop, có thể build và kiểm tra image trước khi đẩy lên Render:

```bash
cd backend
docker build -t moji-backend .
docker run --rm -p 5001:5001 --env-file .env moji-backend
```

Sau đó mở trình duyệt tại `http://localhost:5001/api/health` và `http://localhost:5001/api-docs` để xác nhận container chạy ổn định.

*(Lưu ý: không bao giờ `COPY` file `.env` vào Dockerfile; chỉ truyền biến môi trường lúc runtime qua `--env-file` hoặc giao diện Environment của Render.)*
