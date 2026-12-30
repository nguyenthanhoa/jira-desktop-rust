/* Dữ liệu minh hoạ cho bản mẫu giao diện. Ngày "hiện tại" của bản mẫu: Thứ Ba 29/12/2026. */
window.APP = (function () {
  const H = 3600;
  const statuses = [
    { id: 'todo', name: 'Cần làm', color: '#8a93a6' },
    { id: 'doing', name: 'Đang làm', color: '#2563eb' },
    { id: 'waiting', name: 'Đang chờ', color: '#c2831a' },
    { id: 'done', name: 'Xong', color: '#1f9d63' }
  ];
  const projects = [
    { key: 'OPS', name: 'Vận hành bán hàng' },
    { key: 'PAY', name: 'Thanh toán & đối soát' },
    { key: 'APP', name: 'App đại lý' },
    { key: 'HR', name: 'Nhân sự' }
  ];
  const sprints = [
    { id: 41, project: 'OPS', name: 'Sprint 41', start: '2026-11-30', end: '2026-12-11', state: 'closed' },
    { id: 42, project: 'OPS', name: 'Sprint 42', start: '2026-12-14', end: '2027-01-08', state: 'active' },
    { id: 43, project: 'OPS', name: 'Sprint 43', start: '2027-01-11', end: '2027-01-22', state: 'future' }
  ];
  // estimate tính bằng giờ
  const issues = [
    { key: 'OPS-214', summary: 'Sửa lỗi in hoá đơn khi áp mã giảm giá', status: 'doing', sprint: 42, estimate: 20 },
    { key: 'PAY-87', summary: 'Đối soát giao dịch lệch trên cổng VNPGate', status: 'doing', sprint: 42, estimate: 20 },
    { key: 'OPS-231', summary: 'Thêm cột "Kho xuất" vào báo cáo tồn', status: 'doing', sprint: 42, estimate: 13 },
    { key: 'APP-312', summary: 'Màn hình lịch sử đơn hàng cho đại lý', status: 'waiting', sprint: 42, estimate: 24 },
    { key: 'PAY-95', summary: 'Báo cáo phí giao dịch theo đại lý', status: 'waiting', sprint: 42, estimate: 8 },
    { key: 'PAY-99', summary: 'Tổng hợp phí theo kênh thanh toán', status: 'waiting', sprint: 42, estimate: 6 },
    { key: 'HR-56', summary: 'Tính thưởng Tết theo hệ số KPI', status: 'todo', sprint: 42, estimate: 12 },
    { key: 'APP-305', summary: 'Đăng nhập qua tài khoản Microsoft 365', status: 'todo', sprint: 42, estimate: 8 },
    { key: 'OPS-226', summary: 'Thêm bộ lọc "Hết hàng" ở màn tồn kho', status: 'todo', sprint: 42, estimate: 3 },
    { key: 'APP-318', summary: 'Hiện mã đại lý trên phiếu xuất', status: 'todo', sprint: 42, estimate: 2 },
    { key: 'OPS-240', summary: 'Viết tài liệu API xuất kho', status: 'todo', sprint: null, estimate: 4 },
    { key: 'PAY-79', summary: 'Tách cron đối soát theo ngày', status: 'done', sprint: 41, estimate: 64 },
    { key: 'OPS-198', summary: 'Tối ưu query danh sách phiếu xuất', status: 'done', sprint: 41, estimate: 112 },
    { key: 'APP-298', summary: 'Lỗi font tiếng Việt trên PDF hoá đơn', status: 'done', sprint: 41, estimate: 40 }
  ];
  // sub-task: key theo mẫu Jira (cha + số), tên bắt đầu bằng tiền tố (quy ước phía app)
  const subtasks = [
    { key: 'OPS-214-1', parent: 'OPS-214', summary: 'dev: Viết lại hàm làm tròn tiền tip', estimate: 8 },
    { key: 'OPS-214-2', parent: 'OPS-214', summary: 'test: Kịch bản test mã giảm giá', estimate: 4 },
    { key: 'PAY-87-1', parent: 'PAY-87', summary: 'dev: Truy vấn giao dịch lệch theo ngày', estimate: 10 },
    { key: 'PAY-87-2', parent: 'PAY-87', summary: 'review: Đối chiếu báo cáo cổng VNPGate', estimate: 3 },
    { key: 'OPS-231-1', parent: 'OPS-231', summary: 'dev: Thêm cột Kho xuất vào báo cáo tồn', estimate: 4 },
    { key: 'APP-312-1', parent: 'APP-312', summary: 'dev: API lịch sử đơn hàng', estimate: 16 }
  ];

  let seq = 0;
  const logs = [];
  // date, giờ bắt đầu, issue hoặc sub-task, giờ, ghi chú
  function add(date, started, issue, hours, comment) {
    logs.push({ id: 'w' + (++seq), date, started, issue, seconds: Math.round(hours * H), comment: comment || '' });
  }

  // Tháng 11: ba việc bảo trì, mỗi ngày 8h (sinh theo quy luật để số liệu khớp nhau)
  const novDays = [2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 23, 24, 25, 26, 27, 30];
  novDays.forEach(function (d, i) {
    const date = '2026-11-' + String(d).padStart(2, '0');
    if (i % 3 === 0) { add(date, '09:00', 'OPS-198', 8); }
    else if (i % 3 === 1) { add(date, '09:00', 'APP-298', 5); add(date, '14:00', 'OPS-198', 3); }
    else { add(date, '09:00', 'PAY-79', 8); }
  });

  // Tháng 12 (một phần log ghi vào sub-task, đúng thói quen làm việc)
  add('2026-12-01', '09:00', 'OPS-198', 4, 'Đo thời gian query trên dữ liệu thật.');
  add('2026-12-01', '13:00', 'APP-298', 4);
  add('2026-12-02', '09:00', 'APP-298', 5, 'Thiếu glyph ở font nhúng, đang tìm font thay.');
  add('2026-12-02', '14:00', 'OPS-198', 3);
  add('2026-12-03', '09:00', 'APP-298', 4, 'Đổi sang font Noto Sans, test trên 3 máy in.');
  add('2026-12-03', '13:00', 'OPS-198', 4);
  add('2026-12-04', '09:00', 'OPS-198', 8);
  add('2026-12-07', '09:00', 'OPS-198', 6);
  add('2026-12-07', '15:00', 'PAY-79', 2, 'Khảo sát cron hiện tại.');
  add('2026-12-08', '09:00', 'PAY-79', 8);
  add('2026-12-09', '09:00', 'PAY-87', 3, 'Lập danh sách giao dịch lệch tháng 11.');
  add('2026-12-09', '14:00', 'PAY-79', 5);
  add('2026-12-10', '09:00', 'OPS-198', 2, 'Chạy lại bộ test sau khi thêm index.');
  add('2026-12-10', '13:00', 'PAY-87', 6);
  add('2026-12-11', '09:00', 'OPS-198', 5, 'Query còn 0,4s, chuyển sang review.');
  add('2026-12-11', '14:00', 'PAY-79', 3);
  add('2026-12-14', '09:00', 'PAY-87-1', 8);
  add('2026-12-15', '09:00', 'PAY-87-1', 6, 'Nghỉ chiều.');
  add('2026-12-16', '09:00', 'OPS-214', 4, 'Tái hiện lỗi ở UAT.');
  add('2026-12-16', '13:00', 'PAY-87-1', 4);
  add('2026-12-17', '09:00', 'OPS-214', 8);
  add('2026-12-18', '09:00', 'OPS-214-1', 5, 'Viết lại hàm tính thuế.');
  add('2026-12-18', '14:00', 'APP-312', 3, 'Phác thảo API lịch sử đơn.');
  add('2026-12-21', '09:00', 'APP-312-1', 8);
  add('2026-12-23', '10:00', 'APP-312-1', 6, 'Hoàn thiện màn chi tiết, chuyển cho QA.');
  add('2026-12-23', '16:00', 'OPS-231', 2, 'Khảo sát báo cáo tồn.');
  add('2026-12-25', '09:00', 'OPS-231', 4, 'Nghỉ nửa chiều.');
  add('2026-12-28', '09:00', 'OPS-231-1', 5, 'Thêm cột Kho xuất, còn phần export Excel.');
  add('2026-12-28', '14:30', 'PAY-95', 3, 'Viết query phí theo đại lý.');
  add('2026-12-29', '09:00', 'OPS-214-1', 2, 'Sửa xong phần làm tròn tiền tip, đang viết test.');
  add('2026-12-29', '11:30', 'PAY-87-2', 3, 'Tìm ra 12 giao dịch lệch do trùng mã đơn ở VNPGate.');

  // Ghi chú tạm: bắt từ nhắc log, chờ gán sub-task
  const notes = [
    { id: 'n1', date: '2026-12-29', time: '10:12', text: 'Họp sprint review với team PAY, chốt phạm vi báo cáo phí', prefix: '', sprint: 42, seconds: null },
    { id: 'n2', date: '2026-12-29', time: '11:47', text: 'Xoá log debug ở cron đối soát, gộp 2 hàm ghi DB', prefix: 'dev', sprint: 42, seconds: 1800 },
    { id: 'n3', date: '2026-12-28', time: '16:05', text: 'Cần kiểm tra múi giờ khi POST worklog lên Jira', prefix: '', sprint: 42, seconds: null }
  ];

  const settings = {
    defaultProject: 'OPS',
    // nhắc theo giờ = giờ cố định mỗi ngày làm việc; theo phút = lặp mỗi N phút trong khung giờ
    reminder: { on: true, mode: 'hour', at: '17:30', everyMin: 60, from: '09:00', to: '18:00', workdaysOnly: true, style: 'center', hotkey: 'Ctrl+Alt+L' },
    prefixes: ['dev', 'test', 'docs', 'review'],
    defaultPrefix: '',                          // tiền tố chọn sẵn khi tạo sub-task / ghi chú
    sprintSource: 'auto',                       // 'auto' (Jira Software) | 'manual'
    board: { id: 82, name: 'OPS Scrum' }
  };

  return {
    today: '2026-12-29',
    syncedAt: '11:41',
    hoursPerDay: 8,
    server: 'https://jira.tencongty.vn',
    user: { name: 'Nguyễn Văn A', email: 'nguyen.vana@tencongty.vn', initials: 'NA' },
    statuses,
    projects,
    sprints,
    issues,
    subtasks,
    worklogs: logs,
    notes,
    settings,
    // ngày nghỉ trong phạm vi dữ liệu mẫu (không tính là ngày làm việc)
    holidays: [{ date: '2027-01-01', name: 'Tết Dương lịch' }]
  };
})();
