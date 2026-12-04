(function (NX) {
  'use strict';
  const { h, App, Screens, go, confirm, toast } = NX.UI;
  const A = NX.Account;
  let activeUser;

  function reset() {
    App.w = null;
    App.saveId = null;
    App.dirty = false;
    for (const modal of document.querySelectorAll('.modal-bg')) modal.remove();
    NX.UI.busy(false);
    activeUser = A.current()?.user;
    // 没有配置登录服务的构建（本地文件、自行托管、测试）直接进入游戏，存档只保存在本机浏览器
    go(activeUser || !A.configured ? 'menu' : 'account');
  }

  Screens.account = () => {
    const status = h('div', { role: 'status', class: 'hint' });
    const email = h('input', { type: 'email', name: 'email', autocomplete: 'email', maxlength: 254, required: true, placeholder: 'name@example.com' });
    const code = h('input', { type: 'text', name: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{6,10}', maxlength: 10, required: true });
    const send = h('button', { type: 'submit', class: 'btn primary' }, '发送验证码');
    const verify = h('button', { type: 'submit', class: 'btn primary' }, '登录并开始');
    let address = '';
    let lastSent = 0;

    async function handle(button, task, failure) {
      button.disabled = true;
      try { await task(); } catch (error) {
        status.textContent = error.offline ? '当前无法联网，请恢复连接后重试。'
          : error.status === 429 ? '请求太频繁，请稍后重试。' : failure;
      } finally { button.disabled = false; }
    }

    const emailForm = h('form', { class: 'col', onsubmit: event => {
      event.preventDefault();
      handle(send, async () => {
        if (Date.now() - lastSent < 60000) { status.textContent = '请等待一分钟再发送。'; return; }
        const entered = email.value.trim();
        await A.sendCode(entered);
        address = entered;
        lastSent = Date.now();
        emailForm.style.display = 'none';
        codeForm.style.display = '';
        status.textContent = '验证码已发送到 ' + address + '，请查看收件箱。';
        code.focus();
      }, '验证码未能发送。请核对邮箱或稍后重试。');
    } }, h('label', { class: 'col' }, '邮箱地址', email), send);
    const codeForm = h('form', { onsubmit: event => {
      event.preventDefault();
      handle(verify, async () => { await A.verify(address, code.value); reset(); }, '验证码无效或已过期，请重新获取。');
    } }, h('div', { class: 'col' },
      h('label', { class: 'col' }, '邮件验证码', code),
      verify,
      h('button', { class: 'btn ghost', type: 'button', onclick: () => {
        codeForm.style.display = 'none'; emailForm.style.display = ''; code.value = ''; status.textContent = ''; email.focus();
      } }, '返回或重新发送')));
    codeForm.style.display = 'none';

    return h('main', { class: 'screen', style: { justifyContent: 'center', alignItems: 'center', padding: '20px' } },
      h('section', { class: 'panel col', style: { width: 'min(100%, 430px)', padding: '24px' } },
        h('h1', null, 'FOOTBALL NEXUS'),
        h('h2', null, '登录你的俱乐部'),
        h('p', { class: 'hint' }, '使用 Gmail、Outlook 或其他邮箱。登录同一个账号，即可在浏览器接着玩。'),
        A.configured ? [emailForm, codeForm, status] : h('p', { class: 'warn' }, '此网页的登录服务尚未启用。')));
  };

  function init() {
    reset();
    window.addEventListener('storage', event => {
      if ((event.key === A.scope || event.key === null) && A.current()?.user !== activeUser) reset();
    });
    window.addEventListener('nx-account-change', reset);
    window.addEventListener('online', async () => {
      if (!A.current()) return;
      try {
        await NX.CloudSaves.sync();
        if (App.screen === 'menu' || App.screen === 'saves') go(App.screen);
      } catch (error) { toast('云存档同步失败：' + error.message, 'bad'); }
    });
    window.addEventListener('nx-save-conflict', event => {
      if (App.saveId === event.detail.oldId) App.saveId = event.detail.newId;
      toast('另一台设备更新了同一存档。当前进度已另存为同步冲突副本。', 'good');
    });
  }

  async function logout() {
    if (!await confirm('退出邮箱账号？', '退出登录')) return;
    const work = A.signOut();
    reset();
    await work;
  }
  NX.AccountUI = { init, logout };
})(globalThis.NX = globalThis.NX || {});
