// ============ Mock 数据 ============
const HOUR_START = 7;
const HOUR_END = 23;

const rooms = [
  { id: 1, name: '1',          capacity: 1,  space: '新空间', facilities: ['电视', '白板'] },
  { id: 2, name: '大会议室',    capacity: 10, space: '',       facilities: [] },
  { id: 3, name: '中会议室',    capacity: 6,  space: '新空间', facilities: ['投影', '电视'] },
  { id: 4, name: '洽谈室 A',    capacity: 4,  space: '新空间', facilities: ['白板'] },
  { id: 5, name: '培训室',      capacity: 20, space: '新空间', facilities: ['投影', '麦克风'] },
];

const bookings = {
  1: [[{s:9,e:11},{s:14,e:16}], [{s:10,e:12}], [{s:8,e:18}], [], [{s:14,e:15}], [], []],
  2: [[{s:9,e:12}], [{s:14,e:17}], [], [{s:10,e:11},{s:15,e:16}], [{s:9,e:11}], [], []],
  3: [[], [{s:9,e:10},{s:14,e:15}], [{s:13,e:14}], [{s:10,e:12}], [{s:8,e:12},{s:14,e:18}], [], []],
  4: [[{s:10,e:11}], [], [{s:14,e:15}], [{s:9,e:10},{s:11,e:12},{s:15,e:16}], [], [], []],
  5: [[{s:9,e:17}], [{s:9,e:17}], [{s:14,e:17}], [], [{s:9,e:12}], [{s:10,e:16}], []],
};

const WEEK_DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const WEEK_DATES = ['5/26', '5/27', '5/28', '5/29', '5/30', '5/31', '6/1'];

// 是否已"升级"——控制会务需求是否可用
let isUpgraded = false;

// ============ 工具函数 ============
function totalBusyHours(slots) { return slots.reduce((s, x) => s + (x.e - x.s), 0); }
function dayLevel(slots) {
  const total = HOUR_END - HOUR_START;
  const r = totalBusyHours(slots) / total;
  if (r === 0) return 0;
  if (r < 0.3) return 1;
  if (r < 0.7) return 2;
  return 3;
}
function busyPct(slots) {
  const total = HOUR_END - HOUR_START;
  return Math.round(totalBusyHours(slots) / total * 100);
}
function roomMeta(room) {
  const parts = [`${room.capacity}人`];
  if (room.facilities.length) parts.push(room.facilities.join('/'));
  return parts.join(' · ');
}

// ============ 屏幕导航 ============
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
}

document.querySelectorAll('[data-target]').forEach(el => {
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    showScreen(el.dataset.target);
  });
});
document.querySelectorAll('[data-back]').forEach(el => {
  el.addEventListener('click', () => showScreen(el.dataset.back));
});

// ============ 日视图 ============
function renderDayList() {
  const list = document.getElementById('list-day');
  const total = HOUR_END - HOUR_START;
  list.innerHTML = rooms.map(room => {
    const slots = bookings[room.id][2] || [];
    const bars = slots.map(s => {
      const left = (s.s - HOUR_START) / total * 100;
      const width = (s.e - s.s) / total * 100;
      return `<div class="busy" style="left:${left}%;width:${width}%"></div>`;
    }).join('');
    return `
      <div class="room-card" data-room="${room.id}">
        <div class="room-name">${room.name}</div>
        <div class="room-meta">${roomMeta(room) || '—'}</div>
        <div class="timebar clickable-bar">${bars}</div>
        <div class="hour-labels">
          ${Array.from({length: 17}, (_, i) => `<span>${HOUR_START + i}</span>`).join('')}
        </div>
      </div>
    `;
  }).join('');

  // 点击日视图卡片 → 进入时段选择
  list.querySelectorAll('.room-card').forEach(card => {
    card.addEventListener('click', () => enterSlotPicker(+card.dataset.room, 2));
  });
}

// ============ 周视图 ============
function renderWeekList() {
  const list = document.getElementById('list-week');
  list.innerHTML = rooms.map(room => {
    const cells = bookings[room.id].map((slots, i) => {
      const lvl = dayLevel(slots);
      const pct = busyPct(slots);
      return `
        <div class="week-cell lvl-${lvl}" data-room="${room.id}" data-day="${i}">
          <div class="day-num">${WEEK_DATES[i].split('/')[1]}</div>
          <div class="day-pct">${lvl === 0 ? '空闲' : pct + '%'}</div>
        </div>
      `;
    }).join('');
    const labels = WEEK_DAYS.map((d, i) =>
      `<span class="${i >= 5 ? 'weekend' : ''}">${d}</span>`
    ).join('');
    return `
      <div class="room-card">
        <div class="room-name">${room.name}</div>
        <div class="room-meta">${roomMeta(room) || '—'}</div>
        <div class="week-day-labels">${labels}</div>
        <div class="week-grid">${cells}</div>
      </div>
    `;
  }).join('');

  list.querySelectorAll('.week-cell').forEach(cell => {
    cell.addEventListener('click', () => enterDetail(+cell.dataset.room));
  });
}

// ============ 单会议室周详情页 ============
function enterDetail(roomId) {
  const room = rooms.find(r => r.id === roomId);
  document.getElementById('detail-title').textContent = room.name;
  document.getElementById('detail-meta').textContent = roomMeta(room) || '—';

  const total = HOUR_END - HOUR_START;
  document.getElementById('day-rows').innerHTML = bookings[roomId].map((slots, i) => {
    const bars = slots.map(s => {
      const left = (s.s - HOUR_START) / total * 100;
      const width = (s.e - s.s) / total * 100;
      return `<div class="busy" style="left:${left}%;width:${width}%"></div>`;
    }).join('');
    const isWeekend = i >= 5;
    const isToday = i === 2;
    const cls = `day-label${isWeekend ? ' weekend' : ''}${isToday ? ' today' : ''}`;
    return `
      <div class="day-row" data-room="${roomId}" data-day="${i}">
        <div class="${cls}">
          <span class="weekday">${WEEK_DAYS[i]}</span>
          <span class="date">${WEEK_DATES[i]}</span>
        </div>
        <div class="timebar">
          ${bars}
          ${slots.length === 0 ? '<div class="free-hint">全天空闲，点击预约</div>' : ''}
        </div>
      </div>
    `;
  }).join('');

  // 点击周详情中的某一行 → 进入该会议室+该天的时段选择
  document.querySelectorAll('#day-rows .day-row').forEach(row => {
    row.addEventListener('click', () => enterSlotPicker(+row.dataset.room, +row.dataset.day));
  });

  showScreen('screen-detail');
}

// ============ 时段选择页 ============
let slotContext = { roomId: null, day: 0, picked: null };

function enterSlotPicker(roomId, day) {
  const room = rooms.find(r => r.id === roomId);
  slotContext = { roomId, day, picked: null };

  document.getElementById('slot-room-name').textContent = room.name;
  document.getElementById('slot-room-meta').textContent = roomMeta(room);

  // 生成 7:00 ~ 22:30 共 31 个 30 分钟时段
  const slots = [];
  for (let h = HOUR_START; h < HOUR_END; h++) {
    slots.push({ s: h, e: h + 0.5 });
    slots.push({ s: h + 0.5, e: h + 1 });
  }

  const busy = bookings[roomId][day] || [];
  const isToday = day === 2;
  const nowHour = 17.5; // 演示：当前时间 17:30，之前的算"已过期"

  document.getElementById('slot-list').innerHTML = slots.map(slot => {
    // 判断是否被占用
    const overlapped = busy.some(b => slot.s < b.e && slot.e > b.s);
    const expired = isToday && slot.e <= nowHour;
    const disabled = overlapped || expired;
    const stateLabel = expired ? '已过期' : (overlapped ? '已占用' : '');
    return `
      <div class="slot-row ${disabled ? 'disabled' : ''}" data-s="${slot.s}" data-e="${slot.e}">
        <span class="slot-time">${formatTime(slot.s)}-${formatTime(slot.e)}</span>
        <div style="display:flex;align-items:center;gap:10px">
          ${stateLabel ? `<span class="slot-state">${stateLabel}</span>` : ''}
          <span class="slot-radio"></span>
        </div>
      </div>
    `;
  }).join('');

  // 时段点击
  document.querySelectorAll('#slot-list .slot-row').forEach(row => {
    row.addEventListener('click', () => {
      if (row.classList.contains('disabled')) return;
      document.querySelectorAll('#slot-list .slot-row').forEach(r => r.classList.remove('selected'));
      row.classList.add('selected');
      slotContext.picked = { s: +row.dataset.s, e: +row.dataset.e };
      const btn = document.getElementById('slot-next');
      btn.disabled = false;
    });
  });

  document.getElementById('slot-next').disabled = true;
  showScreen('screen-slot');
}

function formatTime(h) {
  const hh = Math.floor(h);
  const mm = (h - hh) * 60;
  return `${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
}

document.getElementById('slot-next').addEventListener('click', () => {
  if (!slotContext.picked) return;
  enterBooking(slotContext.roomId, slotContext.day, slotContext.picked);
});

// ============ 提交预定页 ============
function enterBooking(roomId, day, slot) {
  const room = rooms.find(r => r.id === roomId);
  document.getElementById('booking-room').textContent = room.name;
  document.getElementById('booking-date').innerHTML =
    `2026-${WEEK_DATES[day].replace('/', '-').padStart(5, '0')} <span class="chevron">›</span>`;
  document.getElementById('booking-time').innerHTML =
    `${formatTime(slot.s)} - ${formatTime(slot.e)} <span class="chevron">›</span>`;
  showScreen('screen-booking');
}

document.getElementById('submit-booking').addEventListener('click', () => {
  alert('预定提交成功！');
  showScreen('screen-home');
});

// ============ Tab 切换 ============
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const view = tab.dataset.view;
    if (view === 'day') {
      document.getElementById('list-day').classList.remove('hidden');
      document.getElementById('list-week').classList.add('hidden');
      document.getElementById('filter-day').classList.remove('hidden');
      document.getElementById('filter-week').classList.add('hidden');
    } else {
      document.getElementById('list-day').classList.add('hidden');
      document.getElementById('list-week').classList.remove('hidden');
      document.getElementById('filter-day').classList.add('hidden');
      document.getElementById('filter-week').classList.remove('hidden');
    }
  });
});

// ============ 周视图筛选弹层 ============
const weekFilter = { space: '', capacity: '', facility: new Set(), freeSlot: new Set() };

document.getElementById('open-week-filter').addEventListener('click', () => {
  document.getElementById('week-filter-sheet').classList.remove('hidden');
});
document.getElementById('wf-cancel').addEventListener('click', () => {
  document.getElementById('week-filter-sheet').classList.add('hidden');
});
document.getElementById('wf-confirm').addEventListener('click', () => {
  document.getElementById('week-filter-sheet').classList.add('hidden');
  updateFilterBadge();
});
document.getElementById('wf-reset').addEventListener('click', () => {
  weekFilter.space = '';
  weekFilter.capacity = '';
  weekFilter.facility.clear();
  weekFilter.freeSlot.clear();
  document.querySelectorAll('#week-filter-sheet .chip').forEach(c => c.classList.remove('selected'));
  // 重置后默认选中"全部"/"不限"
  document.querySelectorAll('#week-filter-sheet .filter-chips:not(.multi)').forEach(group => {
    const first = group.querySelector('.chip');
    if (first) first.classList.add('selected');
  });
  updateFilterBadge();
});

// chip 点击：单选组替换、多选组切换
document.querySelectorAll('#week-filter-sheet .filter-chips').forEach(group => {
  const isMulti = group.classList.contains('multi');
  const groupKey = group.dataset.group;
  group.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      if (isMulti) {
        chip.classList.toggle('selected');
        const set = weekFilter[groupKey];
        if (chip.classList.contains('selected')) set.add(chip.dataset.val);
        else set.delete(chip.dataset.val);
      } else {
        group.querySelectorAll('.chip').forEach(c => c.classList.remove('selected'));
        chip.classList.add('selected');
        weekFilter[groupKey] = chip.dataset.val;
      }
    });
  });
});

function updateFilterBadge() {
  const count =
    (weekFilter.space ? 1 : 0) +
    (weekFilter.capacity ? 1 : 0) +
    weekFilter.facility.size +
    weekFilter.freeSlot.size;
  const badge = document.getElementById('filter-badge');
  if (count === 0) badge.classList.add('hidden');
  else { badge.classList.remove('hidden'); badge.textContent = count; }
}

// ============ 长按预览 ============
let pressTimer = null;
document.addEventListener('mousedown', (e) => {
  const cell = e.target.closest('.week-cell');
  if (!cell) return;
  pressTimer = setTimeout(() => {
    showPreview(+cell.dataset.room, +cell.dataset.day);
    pressTimer = null;
  }, 500);
});
['mouseup', 'mouseleave'].forEach(evt => {
  document.addEventListener(evt, () => { if (pressTimer) clearTimeout(pressTimer); });
});

function showPreview(roomId, day) {
  const room = rooms.find(r => r.id === roomId);
  const slots = bookings[roomId][day];
  const slotHtml = slots.length === 0
    ? '<div class="slot-free">✓ 全天空闲，可任意预约</div>'
    : slots.map(s => `<div class="slot-busy">● ${String(s.s).padStart(2,'0')}:00 - ${String(s.e).padStart(2,'0')}:00 已占用</div>`).join('');
  const popup = document.createElement('div');
  popup.className = 'popup-mask show';
  popup.innerHTML = `
    <div class="popup">
      <h3>${room.name} · ${WEEK_DAYS[day]} ${WEEK_DATES[day]}</h3>
      <div class="slot-list" style="padding:0">${slotHtml}</div>
      <button class="popup-close">关闭</button>
    </div>
  `;
  document.querySelector('.phone').appendChild(popup);
  popup.addEventListener('click', (e) => {
    if (e.target === popup || e.target.classList.contains('popup-close')) popup.remove();
  });
}

// ============ 会议室管理列表 ============
function renderManageList() {
  const list = document.getElementById('list-manage');
  list.innerHTML = rooms.map(room => `
    <div class="manage-card" data-room="${room.id}">
      <div class="manage-name">${room.name}</div>
      <div class="manage-attr"><span class="key">人数</span><span class="val">${room.capacity}人</span></div>
      <div class="manage-attr"><span class="key">设备</span><span class="val">${room.facilities.join('/') || ''}</span></div>
      <div class="manage-attr"><span class="key">空间</span><span class="val">${room.space || ''}</span></div>
    </div>
  `).join('');

  list.querySelectorAll('.manage-card').forEach(card => {
    card.addEventListener('click', () => enterEdit(+card.dataset.room));
  });
}

// ============ 编辑会议室 ============
const FACILITIES = [
  { key: 'tv',         name: '电视',     isNew: false },
  { key: 'whiteboard', name: '白板',     isNew: false },
  { key: 'projector',  name: '投影仪',   isNew: true  },
  { key: 'speaker',    name: '音响',     isNew: true  },
  { key: 'mic',        name: '麦克风',   isNew: false },
  { key: 'video',      name: '视频会议系统', isNew: false },
  { key: 'phone',      name: '电话会议',     isNew: false },
];

let selectedFacilities = new Set();

function enterEdit(roomId) {
  const room = rooms.find(r => r.id === roomId);
  document.getElementById('edit-name').value = room.name;
  document.getElementById('num-val').textContent = room.capacity;
  selectedFacilities = new Set(
    room.facilities.map(name => {
      const f = FACILITIES.find(x => x.name === name || (name === '投影' && x.key === 'projector'));
      return f ? f.key : null;
    }).filter(Boolean)
  );
  updateFacilitySummary();
  showScreen('screen-edit');
}

function renderFacilityList() {
  const container = document.getElementById('facility-list');
  container.innerHTML = FACILITIES.map(f => `
    <div class="facility-item ${selectedFacilities.has(f.key) ? 'selected' : ''}" data-key="${f.key}">
      <div class="facility-item-left">
        <span>${f.name}</span>
        ${f.isNew ? '<span class="new-badge">NEW</span>' : ''}
      </div>
      <div class="checkbox-circle"></div>
    </div>
  `).join('');

  container.querySelectorAll('.facility-item').forEach(item => {
    item.addEventListener('click', () => {
      const key = item.dataset.key;
      if (selectedFacilities.has(key)) selectedFacilities.delete(key);
      else selectedFacilities.add(key);
      item.classList.toggle('selected');
    });
  });
}

function updateFacilitySummary() {
  const names = FACILITIES.filter(f => selectedFacilities.has(f.key)).map(f => f.name);
  const text = names.length === 0 ? '请选择' : names.join(' / ');
  document.getElementById('facility-summary').innerHTML =
    `${text} <span class="chevron">›</span>`;
}

document.getElementById('open-facility').addEventListener('click', () => {
  renderFacilityList();
  document.getElementById('facility-sheet').classList.remove('hidden');
});
document.getElementById('facility-cancel').addEventListener('click', () => {
  document.getElementById('facility-sheet').classList.add('hidden');
});
document.getElementById('facility-confirm').addEventListener('click', () => {
  updateFacilitySummary();
  document.getElementById('facility-sheet').classList.add('hidden');
});

document.getElementById('num-minus').addEventListener('click', () => {
  const el = document.getElementById('num-val');
  el.textContent = Math.max(1, parseInt(el.textContent) - 1);
});
document.getElementById('num-plus').addEventListener('click', () => {
  const el = document.getElementById('num-val');
  el.textContent = parseInt(el.textContent) + 1;
});

// ============ 会务需求（含升级拦截 + 增删改） ============
let SERVICES = [
  { id: 1, name: '热茶水',   enabled: true  },
  { id: 2, name: '矿泉水',   enabled: true  },
  { id: 3, name: '纸抽',     enabled: true  },
  { id: 4, name: '水果拼盘', enabled: false },
];
let nextServiceId = 5;
let editingServiceId = null;
let selectedServiceIds = new Set();

// 入口：检查升级状态
document.getElementById('entry-services').addEventListener('click', () => {
  if (!isUpgraded) {
    document.getElementById('upgrade-popup').classList.remove('hidden');
  } else {
    showScreen('screen-services');
  }
});

// 升级弹窗交互
document.querySelector('.upgrade-cancel').addEventListener('click', () => {
  document.getElementById('upgrade-popup').classList.add('hidden');
});
document.querySelector('.upgrade-btn').addEventListener('click', () => {
  isUpgraded = true;
  document.getElementById('upgrade-popup').classList.add('hidden');
  showScreen('screen-services');
});
// 演示用：跳过升级直接进
document.getElementById('bypass-upgrade').addEventListener('click', (e) => {
  e.preventDefault();
  isUpgraded = true;
  showScreen('screen-services');
});

// 渲染会务管理列表
function renderServicesAdmin() {
  const list = document.getElementById('services-admin-list');
  if (SERVICES.length === 0) {
    list.innerHTML = `<div style="padding:40px 16px;text-align:center;color:#999;font-size:13px">暂无会务项，点击下方添加</div>`;
    return;
  }
  list.innerHTML = SERVICES.map(s => `
    <div class="service-row" data-id="${s.id}">
      <div class="service-info">
        <div class="service-name">${s.name}</div>
        <div class="service-status ${s.enabled ? '' : 'disabled'}">
          ${s.enabled ? '已启用 · 员工可勾选' : '已停用'}
        </div>
      </div>
      <span class="chevron">›</span>
    </div>
  `).join('');

  list.querySelectorAll('.service-row').forEach(row => {
    row.addEventListener('click', () => openServiceEdit(+row.dataset.id));
  });
}

// 打开新增/编辑弹层
function openServiceEdit(id) {
  editingServiceId = id;
  const isNew = id === null;
  document.getElementById('se-title').textContent = isNew ? '新增会务项' : '编辑会务项';
  document.getElementById('se-delete').style.display = isNew ? 'none' : '';

  if (isNew) {
    document.getElementById('se-name').value = '';
    document.getElementById('se-enabled').checked = true;
  } else {
    const s = SERVICES.find(x => x.id === id);
    document.getElementById('se-name').value = s.name;
    document.getElementById('se-enabled').checked = s.enabled;
  }
  document.getElementById('service-edit-sheet').classList.remove('hidden');
}

document.getElementById('add-service').addEventListener('click', () => openServiceEdit(null));

document.getElementById('se-cancel').addEventListener('click', () => {
  document.getElementById('service-edit-sheet').classList.add('hidden');
});
document.getElementById('se-confirm').addEventListener('click', () => {
  const name = document.getElementById('se-name').value.trim();
  const enabled = document.getElementById('se-enabled').checked;
  if (!name) {
    alert('请填写名称');
    return;
  }
  if (editingServiceId === null) {
    SERVICES.push({ id: nextServiceId++, name, enabled });
  } else {
    const s = SERVICES.find(x => x.id === editingServiceId);
    s.name = name;
    s.enabled = enabled;
  }
  renderServicesAdmin();
  document.getElementById('service-edit-sheet').classList.add('hidden');
});
document.getElementById('se-delete').addEventListener('click', () => {
  if (editingServiceId === null) return;
  if (!confirm('确定删除该会务项？已勾选此项的预定不受影响。')) return;
  SERVICES = SERVICES.filter(x => x.id !== editingServiceId);
  renderServicesAdmin();
  document.getElementById('service-edit-sheet').classList.add('hidden');
});

// ============ 员工预定页 - 会务勾选 ============
function renderServicesForBooking() {
  const list = document.getElementById('services-list');
  const enabled = SERVICES.filter(s => s.enabled);
  if (enabled.length === 0) {
    list.innerHTML = `<div style="padding:40px 16px;text-align:center;color:#999;font-size:13px">管理员暂未开放会务项</div>`;
    return;
  }
  list.innerHTML = enabled.map(s => `
    <div class="facility-item ${selectedServiceIds.has(s.id) ? 'selected' : ''}" data-id="${s.id}">
      <div class="facility-item-left">
        <span>${s.name}</span>
      </div>
      <div class="checkbox-circle"></div>
    </div>
  `).join('');

  list.querySelectorAll('.facility-item').forEach(item => {
    item.addEventListener('click', () => {
      const id = +item.dataset.id;
      if (selectedServiceIds.has(id)) selectedServiceIds.delete(id);
      else selectedServiceIds.add(id);
      item.classList.toggle('selected');
    });
  });
}

function updateServicesSummary() {
  const picked = SERVICES.filter(s => selectedServiceIds.has(s.id));
  const summary = document.getElementById('services-summary');
  const preview = document.getElementById('services-preview');
  if (picked.length === 0) {
    summary.innerHTML = `无 <span class="chevron">›</span>`;
    preview.classList.add('hidden');
  } else {
    summary.innerHTML = `已选 ${picked.length} 项 <span class="chevron">›</span>`;
    preview.classList.remove('hidden');
    preview.innerHTML = picked.map(s =>
      `<span class="service-mini-tag">${s.name}</span>`
    ).join('');
  }
}

document.getElementById('open-services').addEventListener('click', () => {
  renderServicesForBooking();
  document.getElementById('services-sheet').classList.remove('hidden');
});
document.getElementById('services-cancel').addEventListener('click', () => {
  document.getElementById('services-sheet').classList.add('hidden');
});
document.getElementById('services-confirm').addEventListener('click', () => {
  updateServicesSummary();
  document.getElementById('services-sheet').classList.add('hidden');
});

// ============ 初始化 ============
renderDayList();
renderWeekList();
renderManageList();
renderServicesAdmin();
