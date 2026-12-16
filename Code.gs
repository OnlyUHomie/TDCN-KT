const FORM_SHEETS = {
  Vong_1_Khao_sat_Dong_cam: 'Vòng 1',
  Vong_2_Kiem_tra_Concept: 'Vòng 2',
  Vong_3_Thu_nghiem_Prototype: 'Vòng 3'
};

const FORM_FIELDS = {
  Vong_1_Khao_sat_Dong_cam: [
    'consent', 'q1_fullname', 'q2_mssv', 'q3_weekly_visits', 'q4_session_duration',
    'q5_devices', 'q5_other', 'q6_primary_device', 'q6_other', 'q7_low_battery_freq',
    'q8_actions', 'q8_other', 'q9_impacts', 'q9_other', 'q10_annoyance',
    'q11_seat_by_outlet', 'q12_outlet_availability', 'q13_leave_seat', 'q13_other',
    'q14_worry_level', 'q15_worries', 'q15_other', 'q16_theft_exp', 'q17_missed_plans',
    'q18_own_powerbank', 'q19_pb_barriers', 'q19_other', 'q20_existing_services',
    'q20_other', 'q21_service_experience', 'q22_spending', 'q22_other',
    'q23_1', 'q23_2', 'q23_3', 'q23_4', 'q23_5', 'q24_last_incident',
    'q25_wish', 'q26_followup', 'q27_contact'
  ],
  Vong_2_Kiem_tra_Concept: [
    'respondent_info', 'version_viewed', 'consent', 'c1_comprehension', 'c2_choice',
    'c2_reason', 'c3_offline_auth', 'c4_pricing', 'c5_locker_trust',
    'c5_worry_detail', 'c6_ergonomics_hygiene', 'rate_clarity', 'rate_useful',
    'rate_trust', 'rate_ergo', 'rate_adopt', 'c7_likes', 'c8_improvements'
  ],
  Vong_3_Thu_nghiem_Prototype: [
    'participant_id', 'demo_mssv', 'consent', 'nv1_sec', 'nv1_status', 'nv1_errors',
    'nv2_sec', 'nv2_status', 'nv2_errors', 'nv3_sec', 'nv3_status', 'nv3_errors',
    'nv4_sec', 'nv4_status', 'nv4_errors', 'ux_1', 'ux_2', 'ux_3', 'ux_4', 'ux_5',
    'ux_6', 'ux_7_overall', 'open_hardest', 'open_best', 'open_change'
  ]
};

function doGet(e) {
  const callback = String(e && e.parameter && e.parameter.callback || '');
  const requestId = String(e && e.parameter && e.parameter.check_id || '');
  if (!/^[$A-Z_a-z][$\w]{0,159}$/.test(callback) || !/^[\w-]{1,100}$/.test(requestId)) {
    throw new Error('Invalid submission status request');
  }

  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    if (!spreadsheet) throw new Error('No bound spreadsheet');

    let found = false;
    Object.keys(FORM_SHEETS).some(formName => {
      const sheet = spreadsheet.getSheetByName(FORM_SHEETS[formName]);
      if (!sheet || sheet.getLastRow() < 2) return false;

      const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      const idColumn = headers.indexOf('submission_id') + 1;
      if (!idColumn) return false;

      const ids = sheet.getRange(2, idColumn, sheet.getLastRow() - 1, 1).getValues();
      found = ids.some(row => String(row[0]) === requestId);
      return found;
    });

    return statusResponse(callback, found);
  } catch (error) {
    console.error(error && error.stack ? error.stack : error);
    return statusResponse(callback, false);
  }
}

function doPost(e) {
  let requestId = '';
  try {
    if (!e || !e.parameter || !e.parameter.payload) {
      throw new Error('Missing payload');
    }

    requestId = String(e.parameter.request_id || '');
    if (!/^[\w-]{1,100}$/.test(requestId)) {
      throw new Error('Invalid request ID');
    }

    const rawPayload = String(e.parameter.payload);
    if (rawPayload.length > 45000) {
      throw new Error('Payload too large');
    }

    const payload = JSON.parse(rawPayload);
    if (payload.request_id !== requestId || !FORM_SHEETS[payload.form_name]) {
      throw new Error('Invalid form submission');
    }
    if (!payload.answers || typeof payload.answers !== 'object' || Array.isArray(payload.answers)) {
      throw new Error('Invalid answers');
    }

    const answerKeys = Object.keys(payload.answers);
    if (answerKeys.length > 120) {
      throw new Error('Too many answers');
    }
    if (payload.answers.consent !== 'Đồng ý' ||
        answerKeys.some(key => !FORM_FIELDS[payload.form_name].includes(key))) {
      throw new Error('Consent missing or unsupported answer field');
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
      if (!spreadsheet) throw new Error('No bound spreadsheet');

      const sheet = getOrCreateSheet(spreadsheet, FORM_SHEETS[payload.form_name]);
      const headers = getHeaders(sheet);
      answerKeys.forEach(key => {
        if (!headers.includes(key)) headers.push(key);
      });
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);

      const idColumn = headers.indexOf('submission_id') + 1;
      const lastRow = sheet.getLastRow();
      let alreadySaved = false;
      if (lastRow > 1) {
        alreadySaved = sheet.getRange(2, idColumn, lastRow - 1, 1)
          .getValues()
          .some(row => String(row[0]) === requestId);
      }

      if (!alreadySaved) {
        const values = {
          submitted_at: new Date().toISOString(),
          form_name: payload.form_name,
          submission_id: requestId
        };
        answerKeys.forEach(key => {
          values[key] = safeCellValue(payload.answers[key]);
        });
        sheet.appendRow(headers.map(header => values[header] === undefined ? '' : values[header]));
      }
      rebuildSummary(spreadsheet);
    } finally {
      lock.releaseLock();
    }

    return responsePage(requestId, true);
  } catch (error) {
    console.error(error && error.stack ? error.stack : error);
    return responsePage(requestId, false);
  }
}

function getOrCreateSheet(spreadsheet, name) {
  return spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
}

function getHeaders(sheet) {
  const lastColumn = sheet.getLastColumn();
  if (lastColumn === 0) {
    return ['submitted_at', 'form_name', 'submission_id'];
  }
  const existing = sheet.getRange(1, 1, 1, lastColumn).getValues()[0].filter(String);
  ['submitted_at', 'form_name', 'submission_id'].forEach(header => {
    if (!existing.includes(header)) existing.unshift(header);
  });
  return existing;
}

function safeCellValue(value) {
  let text;
  if (Array.isArray(value)) {
    text = value.map(String).join('; ');
  } else if (value && typeof value === 'object') {
    text = JSON.stringify(value);
  } else {
    text = String(value == null ? '' : value);
  }
  if (text.length > 45000) throw new Error('Answer too long');
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function rebuildSummary(spreadsheet) {
  const summary = getOrCreateSheet(spreadsheet, 'Thống kê');
  const rows = [['Biểu mẫu', 'Chỉ số / câu hỏi', 'Lựa chọn', 'Số lượng / trung bình', 'Tỷ lệ / ghi chú']];

  Object.keys(FORM_SHEETS).forEach(formName => {
    const sheet = spreadsheet.getSheetByName(FORM_SHEETS[formName]);
    if (!sheet || sheet.getLastRow() < 2) {
      rows.push([FORM_SHEETS[formName], 'Số phản hồi', '', 0, '']);
      return;
    }

    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(String);
    const responses = data.slice(1);
    rows.push([FORM_SHEETS[formName], 'Số phản hồi', '', responses.length, '']);

    headers.forEach((key, columnIndex) => {
      if (['submitted_at', 'form_name', 'submission_id'].includes(key)) return;
      const values = responses
        .map(row => row[columnIndex])
        .filter(value => value !== '' && value !== null && value !== undefined)
        .map(value => String(value).trim())
        .filter(Boolean);
      if (!values.length) return;

      if (/^(rate_|ux_|q\d+_)/.test(key) && values.every(value => /^[1-5]$/.test(value))) {
        const average = values.reduce((sum, value) => sum + Number(value), 0) / values.length;
        const positive = values.filter(value => Number(value) >= 4).length;
        rows.push([
          FORM_SHEETS[formName],
          key,
          'Điểm trung bình (1–5)',
          Number(average.toFixed(2)),
          `Điểm 4–5: ${Math.round((positive / values.length) * 100)}%`
        ]);
        return;
      }

      if (/^nv[1-4]_(sec|errors)$/.test(key) && values.every(value => Number.isFinite(Number(value)))) {
        const average = values.reduce((sum, value) => sum + Number(value), 0) / values.length;
        const note = key.endsWith('_sec')
          ? `≤45 giây: ${Math.round((values.filter(value => Number(value) <= 45).length / values.length) * 100)}%`
          : `${values.length} câu trả lời có dữ liệu`;
        rows.push([
          FORM_SHEETS[formName],
          key,
          key.endsWith('_sec') ? 'Giây trung bình' : 'Lỗi trung bình',
          Number(average.toFixed(2)),
          note
        ]);
        return;
      }

      if (/(fullname|mssv|contact|respondent|participant|other|reason|detail|comprehension|ergonomics|likes|improvements|open_|incident|wish|hardest|best|change)/i.test(key)) {
        return;
      }

      const counts = {};
      values.forEach(value => {
        value.split(/\s*;\s*/).filter(Boolean).forEach(choice => {
          counts[choice] = (counts[choice] || 0) + 1;
        });
      });
      Object.keys(counts).sort().forEach(choice => {
        rows.push([
          FORM_SHEETS[formName],
          key,
          choice,
          counts[choice],
          `${Math.round((counts[choice] / responses.length) * 100)}% số phản hồi`
        ]);
      });
    });
  });

  summary.clearContents();
  summary.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  summary.setFrozenRows(1);
  summary.getRange(1, 1, 1, rows[0].length).setFontWeight('bold');
  summary.autoResizeColumns(1, rows[0].length);
}

function responsePage(requestId, ok) {
  const message = JSON.stringify({
    type: 'survey-submit-result',
    requestId: requestId,
    ok: ok
  });
  const html = '<!doctype html><html><body><script>' +
    'const result=' + message + ';' +
    'window.top.postMessage(result,"*");' +
    'if(window.parent!==window.top)window.parent.postMessage(result,"*");' +
    '</script></body></html>';
  return HtmlService.createHtmlOutput(html)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function statusResponse(callback, found) {
  const result = JSON.stringify({ found: found });
  return ContentService.createTextOutput(callback + '(' + result + ');')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}
