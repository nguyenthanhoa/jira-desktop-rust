# Jira Desktop (Tauri 2 + Rust)

Ứng dụng desktop Windows để log work lên Jira: Log nhanh, Lịch theo sprint, Log work, Công việc (kanban), Ghi chú tạm, Cài đặt, nhắc log và phím tắt toàn cục. Giao diện lấy từ mockup trong `design/`, dữ liệu/ghi chú thiết kế trong `graphify-out/` và các file `.md` đi kèm.

## Chạy nhanh

```powershell
# Cài Rust (stable, MSVC) + WebView2 (Windows 10/11 đã có sẵn)
cargo run                # chạy bản debug (cửa sổ hiện ngay)
cargo build --release    # tạo target\release\jira-desktop.exe
```

- Lần đầu mở app ở màn **Đăng nhập**: nhập `https://jira.congty.vn` + Personal Access Token (Bearer), hoặc bấm **Dùng thử với dữ liệu mẫu (Demo)** để xem toàn bộ luồng mà không cần Jira.
- Token được mã hoá bằng DPAPI của Windows và lưu tại `%APPDATA%\vn.jiradesktop.app\token.bin`; dữ liệu khác (cài đặt, dữ liệu demo, cache Jira) ở `config.json` cùng thư mục. Đặt biến môi trường `JIRA_DESKTOP_DATA_DIR` để dùng thư mục khác (dev/test).
- Jira nội bộ dùng chứng chỉ tự ký: tích **Bỏ qua chứng chỉ TLS tự ký** ở màn đăng nhập (cờ này lưu cho lần sau).

## Cửa sổ desktop

- Titlebar tự vẽ (kéo cửa sổ bằng vùng titlebar), 3 nút thu nhỏ / phóng to / đóng ở góc phải. **Đóng cửa sổ = ẩn xuống khay hệ thống** để nhắc log vẫn chạy; thoát hẳn bằng menu chuột phải khay → **Thoát**.
- Khay hệ thống: *Mở Jira Desktop*, *Ghi chú nhanh…* (mở popup nhắc), *Thoát*. Nháy đúp icon khay cũng mở cửa sổ. Mở lại app khi đang chạy chỉ hiện cửa sổ cũ (single instance).
- Kích thước tối thiểu 1024×640, không cuộn trang ngoài — chỉ danh sách bên trong cuộn.
- Sidebar thu gọn còn 60px (nút ở góc dưới sidebar). Khung giờ, avatar, phím tắt hoạt động ngoài app bằng global shortcut.

## Các màn

| Màn | Chức năng |
|---|---|
| **Log nhanh** | Chọn task/sub-task (combobox tìm không dấu), nhập thời gian (`1h30`, `90p`, `2.5`), ngày (popup ngày dùng chung), ghi chú. Dải tuần T2–T6 của ngày đang chọn bấm để đổi ngày. Đủ 8h/ngày thì báo đủ. |
| **Lịch** | Khối sprint: thanh sprint → các ô ngày → sprint kế. Chấm xanh trong popup ngày = ngày thuộc sprint đang chạy, chấm đen = hôm nay. Panel ngày có "Xem thêm"; nút **Log cho ngày này** mở popup log nhanh: chọn task → tuỳ chọn sub-task có sẵn hoặc tạo sub-task mới → không chọn thì log thẳng vào task. |
| **Log work** | Lọc theo sprint (mặc định sprint đang chạy của project mặc định) + tìm kiếm; cây task/sub-task → từng log. Bấm bất kỳ log nào mở popup **Sửa log work**: thời gian, ngày, ghi chú, **Xoá log**. |
| **Công việc** | 4 cột trạng thái Cần làm / Đang làm / Đang chờ / Xong. Kéo thẻ sang cột khác để đổi trạng thái (Jira transition). Chọn checkbox từng thẻ hoặc cả cột → thanh "Chuyển sang" đổi hàng loạt. Chế độ Theo trạng thái / Theo ngày / Theo sprint; loại Task / Sub-task. Panel chi tiết có **Tạo sub-task**, **Log work** từng sub-task, lịch sử log (bấm để sửa/xoá), link **Mở trong Jira**. |
| **Ghi chú tạm** | Nhắc log / ghi chú nhanh lưu ở đây. **Gán sub-task**: chọn task cha, tiền tố, tên; tuỳ chọn tạo sub-task & log luôn (mặc định 30p, sửa được). |
| **Cài đặt** | Project mặc định, nhắc log (theo giờ / theo phút trong khung from–to, chỉ ngày làm việc, kiểu hiện: giữa màn hình / 4 góc / Dynamic Island, phím tắt toàn cục, nút **Thử hiện nhắc**), tiền tố sub-task (giữ đúng chữ hoa/thường, chọn tiền tố mặc định), nguồn sprint (Tự động từ Jira Agile / Nhập tay sửa ngày từng sprint). |

## Nhắc log

- Bật nhắc → app ghi khoá `JiraDesktop` vào `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` để khởi động cùng Windows (**chỉ bản release**; bản debug bỏ qua để không làm bẩn registry). Tắt nhắc hoặc đăng xuất → xoá khoá.
- Đến giờ: app hiện cửa sổ, bắn thông báo Windows và mở popup nhắc theo kiểu hiển thị đã chọn. Ghi chú lưu vào **Ghi chú tạm** (tự nhận tiền tố nếu gõ `dev: …`).
- Phím tắt toàn cục (mặc định `Ctrl+Alt+L`) mở popup nhắc từ bất kỳ đâu, kể cả khi tắt nhắc tự động. Đổi phím tắt trong Cài đặt → đăng ký lại ngay; nếu tổ hợp không đăng ký được, app báo và giữ phím tắt cũ.
- Đăng xuất tắt phím tắt và autostart.

## Hoàn tác

Mọi thao tác ghi đều có toast **Hoàn tác** (6 giây): thêm/xoá/sửa log, đổi trạng thái (kể cả hàng loạt), tạo sub-task, gán ghi chú, lưu/xoá ghi chú. Ở chế độ Jira, hoàn tác gọi API ngược lại (xoá log vừa tạo, thêm lại log đã xoá với nội dung cũ, đổi trạng thái về cột cũ, xoá sub-task vừa tạo…). Chế độ Demo thao tác trên dữ liệu cục bộ.

## Jira REST dùng trong app

- Xác thực: `GET /rest/api/2/myself` với `Authorization: Bearer <PAT>`; 401 → thông báo token hết hạn.
- Đồng bộ (`cmd_sync`, nút **Đồng bộ** trên titlebar / menu tài khoản / Cài đặt):
  - `GET /rest/api/2/project`
  - `GET /rest/agile/1.0/board?projectKeyOrId=<P>&type=scrum` → `GET /rest/agile/1.0/board/{boardId}/sprint?state=active,future,closed`
  - `GET /rest/api/2/field` để tìm field Sprint (`customfield_…` gh-sprint)
  - `GET /rest/api/2/search?jql=project in (...) ORDER BY updated DESC&fields=summary,status,timeoriginalestimate,timeestimate,timespent,parent,issuetype,worklog,<sprintField>&maxResults=400`
  - `GET /rest/api/2/issue/{key}/worklog` cho các issue có worklog (lọc theo đúng người dùng hiện tại).
- Ghi: `POST/PUT/DELETE /rest/api/2/issue/{key}/worklog[/{id}]`, `POST /rest/api/2/issue` (tìm loại sub-task qua `/rest/api/2/issue/createmeta`), `DELETE /rest/api/2/issue/{key}`, `GET/POST /rest/api/2/issue/{key}/transitions` (chọn transition theo `statusCategory`: done → cột Xong, new → Cần làm, indeterminate → Đang làm / Đang chờ theo tên trạng thái).
- Trạng thái Jira được quy về 4 cột cố định: `done→Xong`, `new→Cần làm`, tên chứa chờ/wait/hold/block/pending/review → `Đang chờ`, còn lại `Đang làm`.
- Lịch gọi Agile REST mỗi lần đồng bộ; khi Nhập tay, ngày sprint sửa trong app được ưu tiên (lưu `sprint_overrides`). Ngày sprint đóng do Jira quyết định — app chỉ đọc.

## Cấu trúc mã

```
src/
  main.rs        điểm vào
  lib.rs         Tauri builder, cửa sổ, khay, phím tắt toàn cục, vòng lặp nhắc, commands
  model.rs       struct dữ liệu (serde camelCase) trả cho JS
  state.rs       AppState: lưu config/token, demo, đồng bộ, mọi thao tác ghi/undo
  jira.rs        client Jira REST (reqwest, rustls)
  demo.rs        dữ liệu mẫu sinh quanh ngày hôm nay
  dpapi.rs       mã hoá token bằng Windows DPAPI
  autostart.rs   khoá Run của HKCU
  shortcut.rs    "Ctrl+Alt+L" → "ctrl+alt+KeyL" cho global-hotkey
  util.rs        ngày giờ, format giờ Jira, id…
ui/              frontend tĩnh (index.html, app.js, app.css, ui.css, icons.js, fonts, icons)
  app.js         toàn bộ render + gọi window.__TAURI__.core.invoke(cmd) và nghe event
design/          mockup gốc (tham khảo, không được bundle)
graphify-out/    đồ thị tri thức của mockup (tham khảo)
capabilities/default.json   quyền cửa sổ cho webview
```

## Ghi chú phát triển

- Chạy thử với dữ liệu tách biệt: `JIRA_DESKTOP_DATA_DIR=.\data cargo run`.
- Debug WebView2: đặt `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9222` rồi mở `http://127.0.0.1:9222/json/list` để gắn CDP.
- Bản release: `cargo build --release` (LTO, opt-level "s", strip) → `target\release\jira-desktop.exe`. Icon trong `icons/`.
