/**
 * 顶栏自动收起（韩文版新增，原版没有）：在聊天里往下读时收起，往上滑一点或回到最上面再出来。默认关，存在这台设备上。
 * 打开后聊天区一直铺到屏幕最上面，顶栏盖在上面滑进滑出：收放时不重新排版，正文不跳，手机上的惯性滑动也不会断。
 * 样子在 shell.css（body 上的 rbt-nav-auto、rbt-nav-hidden）。
 */
import { signal } from '@preact/signals';
import { ctx } from '../st/st';
import { navStep, type NavState } from '../core/navStep';
import { shellOn } from './Shell';

const KEY = 'rbt-nav-auto';
const read = (): boolean => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

export const navAuto = signal(read());

export function saveNavAuto(on: boolean): void {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch { /* 存不下：这次打开期间仍然有效 */ }
  navAuto.value = on;
}

let state: NavState = { y: 0, shape: '', run: 0, hidden: false };
let active = false;

/**
 * 美化画在聊天区顶上、滚动时停住的装饰（#chat::before 之类，position: sticky）：停的位置从顶栏的留白下面算起，
 * 顶栏收起后就悬在半空。收起时把它一起往上挪（shell.css）。每次收起时看一眼：美化随时会换。
 */
function markDeco(): void {
  const chat = document.getElementById('chat');
  if (!chat) return;
  for (const side of ['before', 'after']) {
    const s = getComputedStyle(chat, `::${side}`);
    document.body.classList.toggle(`rbt-nav-deco-${side}`, s.content !== 'none' && s.position === 'sticky' && s.top !== 'auto');
  }
}
function show(hidden: boolean): void {
  if (hidden) markDeco();
  document.body.classList.toggle('rbt-nav-hidden', hidden);
}

function setHidden(hidden: boolean): void {
  state = { ...state, run: 0, hidden };
  show(active && hidden);
}

/** 用按钮跳到某一楼、跳到底：收起来，不然会盖住那一楼的开头。跳到最上面时滚动那边会让它出来 */
export function navJumped(): void {
  const chat = document.getElementById('chat');
  if (!active || !chat) return;
  // 从跳到的地方重新算：不然紧接着的滚动事件会当成「往上滑了一大段」，又让它出来
  state = { ...state, y: chat.scrollTop };
  setHidden(true);
}

export function installNavAuto(): void {
  const chat = document.getElementById('chat');
  if (!chat) { setTimeout(installNavAuto, 1000); return; }
  const body = document.body;

  /** 聊天区上面还有别的插件放的一条时不铺上去，不然顶栏会盖住它 */
  const refresh = () => {
    const on = shellOn.value && navAuto.value && chat.offsetTop <= 1;
    if (on === active) return;
    // 美化自己给聊天区留的上边距：先记下来，加在顶栏高度上
    if (on) body.style.setProperty('--rbt-chat-pt', getComputedStyle(chat).paddingTop || '0px');
    active = on;
    body.classList.toggle('rbt-nav-auto', on);
    if (!on) body.style.removeProperty('--rbt-chat-pt');
    setHidden(false);
  };

  let queued = false;
  chat.addEventListener('scroll', () => {
    if (!active || queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!active) return;
      const next = navStep(state, chat.scrollTop, chat.scrollHeight - chat.clientHeight, `${chat.clientWidth}|${chat.clientHeight}|${chat.scrollHeight}`, 48);
      if (next.hidden !== state.hidden) show(next.hidden);
      state = next;
    });
  }, { passive: true });

  // 电脑上：鼠标移到屏幕最上边也出来
  document.addEventListener('pointermove', (e) => {
    if (active && state.hidden && e.pointerType === 'mouse' && e.clientY <= 6) setHidden(false);
  }, { passive: true });

  navAuto.subscribe(refresh);
  shellOn.subscribe(refresh);
  new ResizeObserver(refresh).observe(chat);
  // 换聊天、回首页：先显示出来，看得到现在是谁
  ctx().eventSource.on(ctx().eventTypes.CHAT_CHANGED, () => { refresh(); setHidden(false); });
}
