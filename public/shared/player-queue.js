const ROW_HEIGHT = 64;
const OVERSCAN = 4;

export function visibleQueueRange(total, offset, height) {
  const start = Math.max(0, Math.min(total, Math.floor(offset / ROW_HEIGHT) - OVERSCAN));
  const end = Math.min(total, start + Math.ceil(Math.max(1, height) / ROW_HEIGHT) + 2 * OVERSCAN + 1);
  return {start, end};
}

/** The queue keeps all ids in playback order. Only visible rows own DOM nodes. */
export function createQueueView(box, renderRow) {
  let list, query, selected, indices = [], lastStart = -1, lastEnd = -1;
  let frame = 0;
  function draw(force = false) {
    if (!list) return;
    const {start, end} = visibleQueueRange(indices.length, box.scrollTop, box.clientHeight || 384);
    if (!force && start === lastStart && end === lastEnd) return;
    const active = box.ownerDocument.activeElement;
    const focused = box.contains(active) ? [active.dataset.cinemaPlay, active.dataset.cinemaMove, active.dataset.direction] : null;
    lastStart = start;
    lastEnd = end;
    const rows = indices.slice(start, end).map(index => renderRow(list[index], index, query, list.length, selected));
    box.innerHTML = rows.length ? '<div aria-hidden="true"></div>' + rows.join('') + '<div aria-hidden="true"></div>' : '<p class="text-muted">لا توجد عناصر مطابقة.</p>';
    if (rows.length) {
      box.firstElementChild.style.height = (start * ROW_HEIGHT) + 'px';
      box.lastElementChild.style.height = ((indices.length - end) * ROW_HEIGHT) + 'px';
    }
    if (focused) {
      const [play, move, direction] = focused;
      const control = play != null ? box.querySelector('[data-cinema-play="'+play+'"]') : move != null ? box.querySelector('[data-cinema-move="'+move+'"][data-direction="'+direction+'"]') : null;
      (control || box).focus({preventScroll:true});
    }
  }
  box.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); });
  }, {passive:true});
  box.addEventListener('keydown', event => {
    if (!list || !['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
    const current = Number(event.target.closest('[data-cinema-play]')?.dataset.cinemaPlay);
    const from = indices.indexOf(current);
    let to = event.key === 'Home' ? 0 : event.key === 'End' ? indices.length - 1 : from + (event.key === 'ArrowDown' ? 1 : -1);
    to = Math.max(0,Math.min(indices.length-1,to));
    if (!indices.length) return;
    event.preventDefault(); event.stopPropagation();
    box.scrollTop = to * ROW_HEIGHT;
    draw(true);
    box.querySelector('[data-cinema-play="'+indices[to]+'"]')?.focus({preventScroll:true});
  });
  return {
    show(items, filter, currentId) {
      if (list !== items || query !== filter || selected !== currentId) {
        list=items;query=filter;selected=currentId;
        indices=[];
        for(let i=0;i<list.length;i++)if(!query || list[i].label.toLocaleLowerCase().includes(query))indices.push(i);
        const position = filter ? 0 : indices.findIndex(index => (list[index].queueKey??list[index].id) === selected);
        box.scrollTop=0;
        draw(true); // establish the scroll extent before positioning at the current item
        box.scrollTop=Math.max(0,position-2)*ROW_HEIGHT;
      }
      draw();
    },
    reset() { list=null;indices=[];lastStart=-1;lastEnd=-1;box.replaceChildren(); }
  };
}
