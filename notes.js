// The original Markdown stays the source of truth, including the opening page.
const menu = document.querySelector('.menu');
function setMenu(open) {
  document.body.classList.toggle('directory-open', open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.querySelector('nav a[aria-current]').addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.body.classList.contains('directory-open')) {
    setMenu(false);
    menu.focus();
  }
});

// These entries in the existing directory have no text yet. Remove the relevant
// alias when publishing a chapter, without changing its bookmark.
const emptyPaths = ['/docs/函数', '/docs/数据处理', '/docs/数据可视化', '/docs/统计检验', '/advanced'];
const alias = { '/.*/_sidebar.md': '/_sidebar.md' };
for (const path of emptyPaths) {
  alias[path + '(?:\\.md)?'] = '/assets/empty.md';
  alias[encodeURI(path) + '(?:\\.md)?'] = '/assets/empty.md';
}

function routeOf(link) {
  return decodeURIComponent(link.hash.slice(1).split('?')[0]).replace(/\.md$/, '') || '/';
}

function reader(hook, vm) {
  let formulas = [];
  hook.mounted(() => {
    const directory = document.querySelector('.sidebar');
    directory.id = 'directory';
    directory.setAttribute('aria-label', '笔记目录');
    directory.addEventListener('click', event => {
      if (event.target.closest('a')) setMenu(false);
    });
    const render = vm.compiler.sidebar.bind(vm.compiler);
    vm.compiler.sidebar = (markdown, level) => {
      // Normalize list syntax for display only. Older entries include *[title].
      const list = markdown.replace(/^(\s*\*)\[/gm, '$1 [')
        .replace(/^(\s*\* )\[([^\]]+)\]\s*$/gm, '$1$2');
      const template = document.createElement('template');
      template.innerHTML = render(list, level);
      for (const link of template.content.querySelectorAll('a')) {
        if (emptyPaths.includes(routeOf(link))) link.dataset.nosearch = '';
      }
      return template.innerHTML;
    };
  });

  hook.beforeEach(source => {
    // Keep TeX out of the Markdown parser so underscores and backslashes survive.
    formulas = [];
    return source.replace(/(\${1,2})([^$]+?)\1/g, (_, fence, tex) => {
      const displayMode = fence === '$$';
      // The source determinant has one slash between its two rows.
      // Restore the row break at display time, leaving the saved TeX intact.
      if (tex.includes('\\begin{vmatrix}')) {
        tex = tex.replace('M-kF \\ M-kF', 'M-kF \\\\ M-kF');
      }
      const math = katex.renderToString(tex, {displayMode, throwOnError:false, trust:false});
      const index = formulas.push(math) - 1;
      return 'NOTESMATH' + index + 'END';
    });
  });
  hook.afterEach(html => html.replace(/NOTESMATH(\d+)END/g, (all, id) => formulas[id] ?? all));
  hook.doneEach(() => {
    const main = document.querySelector('#main');
    const home = vm.route.path === '/' || vm.route.path === '/README';
    const nav = document.querySelector('.sidebar-nav');
    const links = [...nav.querySelectorAll('a:not(.section-link)')];
    const path = decodeURIComponent(vm.route.path).replace(/\.md$/, '');
    const active = links.find(a => routeOf(a) === path);
    // Docsify treats the relative attachment in this note as a page route.
    if (path === '/docs/初步复习') {
      const download = main.querySelector('a[title="计算.png"]');
      const attachment = main.querySelector('img[data-origin="计算.excalidraw.png"]');
      if (download && attachment) {
        download.href = attachment.src;
        download.download = download.title;
      }
    }
    const chapters = nav.querySelector('li > ul:has(a[href="#/docs/函数"])');
    if (chapters && !chapters.closest('details')) {
      const item = chapters.parentElement;
      const group = document.createElement('details');
      const label = document.createElement('summary');
      label.textContent = item.firstChild.textContent;
      group.open = chapters.contains(active);
      group.append(label, chapters);
      item.replaceChildren(group);
    }
    document.body.classList.toggle('home', home);
    document.title = (home ? '' : (main.querySelector('h1')?.textContent || active?.textContent || '笔记') + ' · ') + '学习笔记 · LiwenXu-dot';
    const search = document.querySelector('.search input');
    if (search) search.setAttribute('aria-label', '搜索笔记');
    for (const a of links) {
      if (emptyPaths.includes(routeOf(a))) {
        a.classList.add('empty');
        a.title = '暂无内容';
      }
      if (a === active) a.setAttribute('aria-current', 'page');
    }
    if (home && !main.querySelector('.opening')) {
      const opening = document.createElement('div');
      opening.className = 'opening';
      const text = document.createElement('div');
      text.className = 'epigraph';
      text.append(...main.childNodes);
      // The indented author credit is parsed as code in the original README.
      const credit = text.querySelector('pre');
      if (credit) {
        const byline = document.createElement('p');
        byline.textContent = credit.querySelector('code').textContent;
        credit.replaceWith(byline);
      }
      const cat = new Image();
      cat.src = 'assets/reading.svg';
      cat.dataset.noZoom = '';
      cat.alt = '';
      cat.width = 560;
      cat.height = 440;
      opening.append(text, cat);
      main.append(opening);
    }
    const pages = links.filter(a => !a.classList.contains('empty'));
    const here = pages.indexOf(active);
    const row = document.createElement('div');
    row.className = 'reading-links';
    for (const [to, rel] of [[pages[here - 1], 'prev'], [pages[here + 1], 'next']]) {
      if (!to || here < 0) continue;
      const a = document.createElement('a');
      a.rel = rel;
      a.href = to.href;
      a.textContent = rel === 'prev' ? '← ' + to.textContent : to.textContent + ' →';
      row.append(a);
    }
    document.querySelector('.reading-links')?.remove();
    if (row.childElementCount) {
      if (home) main.querySelector('.epigraph').append(row);
      else main.after(row);
    }
  });
}

window.$docsify = {
  loadSidebar: true,
  alias,
  autoHeader: true,
  topMargin: 66,
  auto2top: true,
  subMaxLevel: 3,
  search: {
    namespace: 'liwenxu-notes',
    maxAge: 86400000, paths: 'auto', depth: 6,
    placeholder: '搜索笔记', noData: '没有找到相关笔记', hideOtherSidebarContent: true
  },
  copyCode: {buttonText: '复制', successText: '已复制'},
  tabs: {persist:true, sync:true, theme:'classic', tabComments:true, tabHeadings:true},
  plugins: [reader]
};
