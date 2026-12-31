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
    { id: 39, project: 'OPS', name: 'Sprint 39', start: '2026-11-02', end: '2026-11-13', state: 'closed' },
    { id: 40, project: 'OPS', name: 'Sprint 40', start: '2026-11-16', end: '2026-11-27', state: 'closed' },
    { id: 41, project: 'OPS', name: 'Sprint 41', start: '2026-11-30', end: '2026-12-11', state: 'closed' },
    { id: 42, project: 'OPS', name: 'Sprint 42', start: '2026-12-14', end: '2027-01-08', state: 'active' },
    { id: 43, project: 'OPS', name: 'Sprint 43', start: '2027-01-11', end: '2027-01-22', state: 'future' },
    { id: 44, project: 'OPS', name: 'Sprint 44', start: '2027-01-25', end: '2027-02-05', state: 'future' }
  ];
  // estimate tính bằng giờ
  const ME = { name: 'Nguyễn Văn A', accountId: 'acc-001', key: 'nguyenvana', email: 'nguyen.vana@tencongty.vn' };
  const OTHER_B = { name: 'Trần Thị B', accountId: 'acc-002' };
  const OTHER_C = { name: 'Lê Văn C', accountId: 'acc-003' };
  const issues = [
    { key: 'OPS-214', assignee: ME, summary: 'Sửa lỗi in hoá đơn khi áp mã giảm giá', status: 'doing', sprint: 42, estimate: 20,
      description: 'Khi đơn có mã giảm giá, dòng thành tiền in sai do làm tròn trước khi trừ giảm giá. Cần sửa lại thứ tự tính và thêm test cho case nhiều mã.' },
    { key: 'PAY-87', assignee: OTHER_B, summary: 'Đối soát giao dịch lệch trên cổng VNPGate', status: 'doing', sprint: 42, estimate: 20,
      description: 'Giao dịch lệch phí giữa VNPGate và sổ cái — kiểm tra lại mapping mã lỗi.' },
    { key: 'OPS-231', assignee: OTHER_B, summary: 'Thêm cột "Kho xuất" vào báo cáo tồn', status: 'doing', sprint: 42, estimate: 13 },
    { key: 'APP-312', assignee: OTHER_C, summary: 'Màn hình lịch sử đơn hàng cho đại lý', status: 'waiting', sprint: 42, estimate: 24 },
    { key: 'PAY-95', assignee: ME, summary: 'Báo cáo phí giao dịch theo đại lý', status: 'waiting', sprint: 42, estimate: 8 },
    { key: 'PAY-99', assignee: OTHER_C, summary: 'Tổng hợp phí theo kênh thanh toán', status: 'waiting', sprint: 42, estimate: 6 },
    { key: 'HR-56', assignee: ME, summary: 'Tính thưởng Tết theo hệ số KPI', status: 'todo', sprint: 42, estimate: 12 },
    { key: 'APP-305', assignee: OTHER_B, summary: 'Đăng nhập qua tài khoản Microsoft 365', status: 'todo', sprint: 42, estimate: 8 },
    { key: 'OPS-226', assignee: ME, summary: 'Thêm bộ lọc "Hết hàng" ở màn tồn kho', status: 'todo', sprint: 42, estimate: 3 },
    { key: 'APP-318', assignee: OTHER_C, summary: 'Hiện mã đại lý trên phiếu xuất', status: 'todo', sprint: 42, estimate: 2 },
    { key: 'OPS-240', assignee: null, summary: 'Viết tài liệu API xuất kho', status: 'todo', sprint: null, estimate: 4 },
    { key: 'PAY-79', assignee: ME, summary: 'Tách cron đối soát theo ngày', status: 'done', sprint: 41, estimate: 64 },
    { key: 'OPS-198', assignee: ME, summary: 'Tối ưu query danh sách phiếu xuất', status: 'done', sprint: 41, estimate: 112 },
    { key: 'APP-298', assignee: OTHER_B, summary: 'Lỗi font tiếng Việt trên PDF hoá đơn', status: 'done', sprint: 41, estimate: 40 }
  ];
  // sub-task: key theo mẫu Jira (cha + số), tên bắt đầu bằng tiền tố (quy ước phía app)
  const subtasks = [
    { key: 'OPS-214-1', parent: 'OPS-214', assignee: ME, summary: 'dev: Viết lại hàm làm tròn tiền tip', estimate: 8 },
    { key: 'OPS-214-2', parent: 'OPS-214', assignee: OTHER_B, summary: 'test: Kịch bản test mã giảm giá', estimate: 4 },
    { key: 'PAY-87-1', parent: 'PAY-87', assignee: OTHER_B, summary: 'dev: Truy vấn giao dịch lệch theo ngày', estimate: 10 },
    { key: 'PAY-87-2', parent: 'PAY-87', summary: 'review: Đối chiếu báo cáo cổng VNPGate', estimate: 3 },
    { key: 'OPS-231-1', parent: 'OPS-231', summary: 'dev: Thêm cột Kho xuất vào báo cáo tồn', estimate: 4 },
    { key: 'APP-312-1', parent: 'APP-312', assignee: OTHER_C, summary: 'dev: API lịch sử đơn hàng', estimate: 16 }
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
    reminder: { on: true, mode: 'hour', at: '17:30', everyMin: 60, from: '09:00', to: '18:00', workdaysOnly: true, style: 'center', hotkey: 'Ctrl+Alt+L', autoCloseSec: 3 },
    prefixes: ['dev', 'test', 'docs', 'review'],
    defaultPrefix: '',                          // tiền tố chọn sẵn khi tạo sub-task / ghi chú
    sprintSource: 'auto',                       // 'auto' (Jira Software) | 'manual'
    board: { id: 82, name: 'OPS Scrum' },
    // Ánh xạ trạng thái Jira → 4 cột app (FR-017); project '' = mặc định mọi project
    statusMappings: [
      { project: '', jiraStatus: 'To Do', column: 'todo' },
      { project: '', jiraStatus: 'In Progress', column: 'doing' },
      { project: '', jiraStatus: 'Blocked', column: 'waiting' },
      { project: '', jiraStatus: 'In Review', column: 'waiting' },
      { project: '', jiraStatus: 'Done', column: 'done' }
    ],
    autoConfirmStatus: false                    // "Luôn đồng ý" khi không phải Assignee (FR-019)
  };
  // Danh sách trạng thái thật lấy từ Jira (task/sub-task) — dùng cho bảng ánh xạ trong Cài đặt
  const jiraStatuses = [
    { id: '1', name: 'To Do', category: 'new', subtask: false },
    { id: '2', name: 'In Progress', category: 'indeterminate', subtask: false },
    { id: '3', name: 'In Review', category: 'indeterminate', subtask: false },
    { id: '4', name: 'Blocked', category: 'indeterminate', subtask: false },
    { id: '5', name: 'Done', category: 'done', subtask: false },
    { id: '3', name: 'In Review', category: 'indeterminate', subtask: true },
    { id: '5', name: 'Done', category: 'done', subtask: true }
  ];
  // Log tương tác Jira (chỉ bản develop — FR-020) cho panel dev console
  const devLogs = [
    { time: '11:40:22', action: 'sync', method: 'GET', url: '/rest/api/2/issue/OPS-214/transitions', status: 200, durationMs: 84, error: null,
      request: '?expand=transitions', response: '{"transitions":[{"id":"21","name":"Start Progress","to":{"name":"In Progress"}}]}' },
    { time: '11:40:21', action: 'add_log', method: 'POST', url: '/rest/api/2/issue/OPS-214-1/worklog', status: 201, durationMs: 132, error: null,
      request: '{"timeSpentSeconds":7200,"started":"2026-12-29T09:00:00.000+0700","comment":"dev: sửa đồng bộ"}', response: '{"id":"30012","self":"https://jira.tencongty.vn/rest/api/2/issue/10021/worklog/30012"}' },
    { time: '11:40:19', action: 'sync', method: 'GET', url: '/rest/api/2/search', status: 200, durationMs: 412, error: null,
      request: '?jql=project in ("OPS") ORDER BY updated DESC', response: '{"issues":[…14 items…]}' },
    { time: '11:40:18', action: 'login', method: 'GET', url: '/rest/api/2/myself', status: 401, durationMs: 30, error: 'Jira từ chối token (401). Token có thể đã hết hạn — tạo token mới rồi dán lại.', request: null, response: '{"errorMessages":["Unauthorized"]}' }
  ];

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
    user2: { me: ME, otherB: OTHER_B, otherC: OTHER_C },
    jiraStatuses,
    devLogs,
    // ngày nghỉ trong phạm vi dữ liệu mẫu (không tính là ngày làm việc)
    holidays: [{ date: '2027-01-01', name: 'Tết Dương lịch' }]
  };
})();
