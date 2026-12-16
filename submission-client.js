(() => {
  const endpoint = 'https://script.google.com/macros/s/AKfycbwgYsv0B0R4m_EzhCyYEwXGOJxX8tS3aLb4ccDo7KLK5J5se2mBuCkwahrYCTKX6g9_/exec';
  const formNames = {
    surveyForm: 'Vong_1_Khao_sat_Dong_cam',
    conceptForm: 'Vong_2_Kiem_tra_Concept',
    uxForm: 'Vong_3_Thu_nghiem_Prototype'
  };
  const nextForms = {
    surveyForm: 'Form_2_Kiem_tra_Concept.html',
    conceptForm: 'Form_3_Thu_nghiem_Prototype.html'
  };
  const form = document.querySelector('form');
  if (!form) return;

  const message = document.getElementById('msg');
  const submitButton = form.querySelector('button[type="submit"]');
  let activeFrame = null;
  let activeRequestId = null;
  let timeoutId = null;
  let statusPollId = null;
  let statusCheckPending = false;
  let activeStatusScript = null;
  let activeStatusCallback = null;

  function showMessage(text, state) {
    message.textContent = text;
    message.classList.remove('pending', 'error');
    if (state) message.classList.add(state);
    message.style.display = 'block';
  }

  function collectAnswers() {
    const answers = {};
    for (const [key, value] of new FormData(form).entries()) {
      if (Object.prototype.hasOwnProperty.call(answers, key)) {
        answers[key] = Array.isArray(answers[key])
          ? [...answers[key], value]
          : [answers[key], value];
      } else {
        answers[key] = value;
      }
    }
    return answers;
  }

  function cleanupStatusCheck() {
    if (activeStatusScript) {
      activeStatusScript.onload = null;
      activeStatusScript.onerror = null;
      activeStatusScript.remove();
      activeStatusScript = null;
    }
    if (activeStatusCallback) {
      delete window[activeStatusCallback];
      activeStatusCallback = null;
    }
    statusCheckPending = false;
  }

  function checkSubmissionStatus() {
    if (!activeRequestId || statusCheckPending) return;

    statusCheckPending = true;
    const callbackName = `__surveyCheck_${activeRequestId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 40)}_${Date.now()}`;
    const script = document.createElement('script');
    activeStatusScript = script;
    activeStatusCallback = callbackName;

    window[callbackName] = result => {
      cleanupStatusCheck();
      if (result && result.found === true) finishSubmission(true);
    };
    script.onload = cleanupStatusCheck;
    script.onerror = cleanupStatusCheck;
    script.src = `${endpoint}?check_id=${encodeURIComponent(activeRequestId)}&callback=${encodeURIComponent(callbackName)}`;
    document.head.appendChild(script);
  }

  function finishSubmission(ok) {
    window.clearTimeout(timeoutId);
    window.clearInterval(statusPollId);
    statusPollId = null;
    cleanupStatusCheck();
    if (activeFrame) activeFrame.remove();
    const postForm = document.getElementById('survey-submit-post');
    if (postForm) postForm.remove();
    activeFrame = null;
    activeRequestId = null;
    if (ok) {
      const nextForm = nextForms[form.id];
      if (nextForm) {
        submitButton.disabled = true;
        showMessage('Đã lưu câu trả lời. Đang chuyển sang biểu mẫu tiếp theo…', '');
        window.setTimeout(() => window.location.assign(nextForm), 1500);
        return;
      }
      submitButton.disabled = false;
      showMessage('Đã lưu Form 3. Cảm ơn bạn đã hoàn thành cả ba biểu mẫu!', '');
      return;
    }

    submitButton.disabled = false;
    showMessage('Chưa xác nhận được việc lưu câu trả lời. Hãy báo nhóm kiểm tra bảng tính trước khi gửi lại.', 'error');
  }

  window.addEventListener('message', event => {
    if (!activeFrame) return;
    const result = event.data;
    if (!result ||
        result.type !== 'survey-submit-result' ||
        result.requestId !== activeRequestId ||
        typeof result.ok !== 'boolean') return;
    if (result.ok === true) finishSubmission(true);
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity() || submitButton.disabled) return;

    const answers = collectAnswers();
    if (answers.consent === 'Không đồng ý') {
      showMessage('Bạn chưa đồng ý cho nhóm ghi nhận câu trả lời nên phản hồi chưa được gửi.', 'error');
      return;
    }

    if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(endpoint)) {
      showMessage('Form chưa được kết nối. Nhóm cần cấu hình URL Apps Script theo hướng dẫn trước khi chia sẻ.', 'error');
      return;
    }

    const requestId = crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const payload = {
      request_id: requestId,
      form_name: formNames[form.id],
      submitted_at: new Date().toISOString(),
      answers
    };

    submitButton.disabled = true;
    showMessage('Đang lưu câu trả lời…', 'pending');

    activeFrame = document.createElement('iframe');
    activeFrame.name = `survey-submit-${requestId}`;
    activeFrame.hidden = true;
    document.body.appendChild(activeFrame);
    activeRequestId = requestId;

    const postForm = document.createElement('form');
    postForm.id = 'survey-submit-post';
    postForm.method = 'POST';
    postForm.action = endpoint;
    postForm.target = activeFrame.name;
    postForm.acceptCharset = 'UTF-8';
    postForm.hidden = true;

    for (const [name, value] of Object.entries({
      request_id: requestId,
      payload: JSON.stringify(payload)
    })) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value;
      postForm.appendChild(input);
    }

    document.body.appendChild(postForm);
    timeoutId = window.setTimeout(() => finishSubmission(false), 45000);
    statusPollId = window.setInterval(checkSubmissionStatus, 2000);
    postForm.submit();
    checkSubmissionStatus();
  });
})();
