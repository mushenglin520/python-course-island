import { h, inline } from '../ui/dom.js';
import { highlightPython } from './python-editor.js';

// 教材內容格式：「## 標題」、「- 條列」、「```程式碼```」、其他為段落；行內 `code`
export function renderLessonContent(lines) {
  const root = h('div', { class: 'lesson-content' });
  let list = null;
  for (const line of lines) {
    if (line.startsWith('- ')) {
      if (!list) {
        list = h('ul');
        root.append(list);
      }
      list.append(h('li', { html: inline(line.slice(2)) }));
      continue;
    }
    list = null;
    if (line.startsWith('## ')) root.append(h('h4', {}, line.slice(3)));
    else if (line.startsWith('```')) root.append(codeBlock(line.replace(/^```|```$/g, '')));
    else root.append(h('p', { html: inline(line) }));
  }
  return root;
}

export function codeBlock(code) {
  return h('pre', { class: 'code-block', html: highlightPython(code.replace(/\n$/, '')) });
}

export function videoBlock(url) {
  if (url) {
    const m = url.match(/(?:youtu\.be\/|v=)([\w-]{6,})/);
    if (m) {
      return h('div', { class: 'video-wrap' }, h('iframe', {
        src: `https://www.youtube-nocookie.com/embed/${m[1]}`,
        title: '教學影片',
        allow: 'accelerometer; encrypted-media; gyroscope; picture-in-picture',
        allowfullscreen: true,
        loading: 'lazy',
      }));
    }
    return h('a', { class: 'btn ghost', href: url, target: '_blank', rel: 'noopener' }, '▶ 開啟教學影片');
  }
  return h('div', { class: 'video-placeholder' }, h('div', { class: 'video-icon' }, '▶'), h('div', {}, '教學影片（預留）'), h('small', {}, '教師可在 curriculum.json 的 video 欄位填入影片連結'));
}
