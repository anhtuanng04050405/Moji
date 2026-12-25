# Hướng dẫn Deploy Frontend Moji lên Vercel

Tài liệu này hướng dẫn từng bước triển khai frontend React/Vite của ứng dụng chat **Moji** lên **Vercel** từ repository GitHub:
`https://github.com/anhtuanng04050405/Moji`

---

## 1. Checklist trước khi push lên GitHub

Trước khi commit và push code, kiểm tra chắc chắn **KHÔNG** có file `.env` hay `.env.production` bị staged/tracked:

1. Mở terminal tại thư mục gốc của repo (`Moji/`) và chạy:
   ```bash
   git status
   ```
   Xác nhận danh sách file thay đổi/untracked **không** chứa `.env`, `.env.local`, `.env.production`, v.v.

2. Kiểm tra danh sách file `.env` đang được Git theo dõi:
   ```powershell
   # Windows PowerShell
   git ls-files | Select-String -Pattern '\.env'
   ```
   ```bash
   # macOS / Linux / Git Bash
   git ls-files | grep -E '\.env'
   ```
   Kết quả hợp lệ chỉ được phép gồm:
   - `backend/.env.example`
   - `frontend/.env.example`

3. Xác nhận file `frontend/vercel.json` đã tồn tại để cấu hình SPA fallback rewrite (giúp các route React Router như `/signin`, `/signup`, `/profile` không bị lỗi `404` khi reload trực tiếp).

4. Push code sạch lên repository:
   `https://github.com/anhtuanng04050405/Moji`

---

## 2. Import dự án vào Vercel

1. Đăng nhập [Vercel Dashboard](https://vercel.com/dashboard).
2. Chọn **Add New…** → **Project**.
3. Chọn repository GitHub `anhtuanng04050405/Moji` và bấm **Import**.
4. Điền thông số cấu hình dự án:

| Thiết lập | Giá trị |
|---|---|
| **Root Directory** | **`frontend`** *(nếu Git repo root là `Moji/` — khớp với hiện trạng `.git` nằm trong `Moji/`)*<br>hoặc **`Moji/frontend`** *(nếu Git repo root là thư mục cha chứa `Moji/`)* |
| **Framework Preset** | `Vite` |
| **Build Command** | `npm run build` *(chạy `tsc -b && vite build`)* |
| **Output Directory** | `dist` |

> **Lưu ý:** Giữ nguyên file `frontend/vercel.json` để Vercel tự áp dụng rewrite `/(.*) -> /index.html` cho toàn bộ route client-side (`/signin`, `/signup`, `/profile`, ...).

---

## 3. Cấu hình Environment Variables trên Vercel

Trong bước cấu hình trước khi bấm Deploy (hoặc vào **Project Settings → Environment Variables**), thêm chính xác 2 biến môi trường sau cho môi trường **Production** (và **Preview** nếu cần):

| Name | Value |
|---|---|
| `VITE_API_URL` | `https://moji-backend-bzoq.onrender.com/api` |
| `VITE_SOCKET_URL` | `https://moji-backend-bzoq.onrender.com` |

> - Không thêm dấu `/` ở cuối `VITE_API_URL` hay `VITE_SOCKET_URL`.
> - **TUYỆT ĐỐI không** đưa `SUPABASE_SERVICE_ROLE_KEY`, `MONGODB_CONNECTIONSTRING`, hoặc `ACCESS_TOKEN_SECRET` lên Vercel/frontend.
> - Sau khi thêm/sửa biến môi trường `VITE_*`, bắt buộc **Redeploy** vì Vite nhúng biến lúc build.

Bấm **Deploy** và chờ Vercel build xong. Ghi lại domain production được cấp, ví dụ: `https://<ten-app-cua-ban>.vercel.app`.

---

## 4. Bắt buộc sau khi Vercel deploy xong: Cập nhật `CLIENT_URL` trên Render

Để backend trên Render cho phép **CORS** và gửi/nhận **HttpOnly cookie `refreshToken` cross-domain** từ frontend Vercel:

1. Mở [Render Dashboard](https://dashboard.render.com/) → chọn Web Service backend (`moji-backend-bzoq`).
2. Vào mục **Environment**.
3. Cập nhật biến **`CLIENT_URL`** thành:
   ```text
   http://localhost:5173,https://<ten-app-cua-ban>.vercel.app
   ```
   *(Thay `<ten-app-cua-ban>` bằng tên domain thực tế của bạn; **không có dấu `/` ở cuối** và **không có khoảng trắng** dư thừa quanh dấu phẩy.)*
4. Bấm **Save Changes** để Render tự động redeploy backend với cấu hình CORS mới.

> Đảm bảo trên Render vẫn đang đặt `NODE_ENV=production` để cookie `refreshToken` dùng `sameSite: "none"` và `secure: true`.

---

## 5. Xác minh sau deploy & Lưu ý Third-Party Cookie

### Checklist kiểm tra nhanh
1. Truy cập `https://<ten-app-cua-ban>.vercel.app`.
2. Reload trực tiếp tại các route `/signin`, `/signup`, `/profile` (bấm `F5`) → không bị trang `404` của Vercel.
3. Đăng nhập tài khoản → mở DevTools (**Network**) kiểm tra request API gọi tới `https://moji-backend-bzoq.onrender.com/api/...` không bị lỗi CORS và cookie `refreshToken` được lưu/gửi.
4. Kiểm tra kết nối **Socket.IO** tới `https://moji-backend-bzoq.onrender.com` hoạt động bình thường (nhắn tin realtime, trạng thái online).

### Lưu ý về trình duyệt chặn Third-Party Cookie
- Khi frontend (`*.vercel.app`) và backend (`*.onrender.com`) nằm trên **2 root domain khác nhau**, trình duyệt coi cookie `refreshToken` là **third-party cookie**.
- Một số trình duyệt/chế độ như **Safari (ITP)**, **Brave**, hoặc **Chrome Incognito** (bật chặn third-party cookies) có thể chặn gửi lại cookie `refreshToken`, khiến người dùng bị đăng xuất sau khi hết hạn `accessToken` hoặc tải lại trang.
- **Hướng khắc phục khi chạy production lâu dài:** Gắn **custom subdomain cùng root domain** cho cả hai dịch vụ (ví dụ `app.yourdomain.com` trỏ về Vercel và `api.yourdomain.com` trỏ về Render) để cookie trở thành first-party cookie.

### Lưu ý Cold Start
- Nếu backend đang chạy gói Render Free, lần truy cập đầu tiên sau 15 phút không hoạt động có thể mất **30–60 giây** để server thức dậy.
