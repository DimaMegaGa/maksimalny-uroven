'use strict';

function renderPortalNavigation(nav, role, links, page) {
  if (nav.dataset.role !== role) {
    nav.dataset.role = role;
    nav.innerHTML = `
      <span class="dock-glass" aria-hidden="true"></span>
      <svg class="dock-surface" aria-hidden="true">
        <defs>
          <clipPath id="dock-glass-clip"><path id="dock-glass-shape"/></clipPath>
        </defs>
      </svg>
      <span class="dock-orb" aria-hidden="true" hidden></span>
      ${links.map(([id, , label]) => `
        <a href="#${id}"><span class="navicon">${navIcon(id === 'exchange' ? 'exchangeDock' : id)}</span><span class="nav-label">${id === 'subjects' ? '<span>Мои</span> <span>предметы</span>' : label}</span></a>
      `).join('')}`;
  }

  const active = Array.from(nav.querySelectorAll('a')).find((link) => link.hash === '#' + page);
  nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
  if (active) active.setAttribute('aria-current', 'page');
  portalDock.update(nav, active);
}

const portalDock = (() => {
  const mobileLayout = window.matchMedia('(max-width: 767px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let nav;
  let active;
  let frame;
  let center;
  let destination;
  let wasMobile;
  let lastActive;
  let lastWidth;
  let lastHeight;
  const iconFlights = new Map();
  const observer = new ResizeObserver(() => layout());
  reducedMotion.addEventListener('change', () => { if (nav) layout(); });

  function iconPosition(element) {
    const bounds = element.getBoundingClientRect();
    return {
      x: bounds.left + bounds.width / 2,
      y: bounds.top + bounds.height / 2,
      color: getComputedStyle(element).color,
    };
  }

  function clearIconFlights() {
    for (const { layer, icon, animation } of iconFlights.values()) {
      animation.cancel();
      layer.remove();
      icon.removeAttribute('data-dock-flight');
    }
    iconFlights.clear();
  }

  function flyIcon(link, origin, target, incoming, onArrival) {
    const icon = link.querySelector('.navicon');
    const layer = document.createElement('span');
    const bounds = nav.getBoundingClientRect();
    const keyframe = (position, scale) => ({
      transform: `translate(${position.x - bounds.left}px, ${position.y - bounds.top}px) translate(-50%, -50%) scale(${scale})`,
      color: position.color,
    });
    layer.className = 'dock-icon-flight';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = icon.innerHTML;
    nav.append(layer);
    icon.setAttribute('data-dock-flight', '');

    const animation = layer.animate([
      keyframe(origin, 1),
      { ...keyframe({
        x: (origin.x + target.x) / 2,
        y: (origin.y + target.y) / 2 - 4,
        color: incoming ? origin.color : target.color,
      }, 1.1), offset: .49 },
      keyframe(target, 1),
    ], { duration: incoming ? 300 : 255, delay: incoming ? 45 : 0, easing: 'cubic-bezier(.24,.67,.32,1)', fill: 'both' });
    iconFlights.set(link, { layer, icon, animation });
    animation.onfinish = () => {
      if (iconFlights.get(link)?.animation !== animation) return;
      iconFlights.delete(link);
      icon.removeAttribute('data-dock-flight');
      layer.remove();
      onArrival?.();
    };
  }

  function exchangeOrbIcons(orb, previous, selected, next, mobile) {
    const previousIcon = previous.querySelector('.navicon');
    const selectedIcon = selected.querySelector('.navicon');
    const fromOrb = iconPosition(iconFlights.get(previous)?.layer || orb);
    const fromRow = iconPosition(iconFlights.get(selected)?.layer || selectedIcon);
    const bounds = nav.getBoundingClientRect();
    const orbTarget = {
      x: bounds.left + (mobile ? next : 0),
      y: bounds.top + (mobile ? -3 : next),
      color: getComputedStyle(orb).color,
    };
    clearIconFlights();
    orb.replaceChildren();
    flyIcon(previous, fromOrb, iconPosition(previousIcon), false);
    flyIcon(selected, fromRow, orbTarget, true, () => {
      if (active === selected) orb.innerHTML = selectedIcon.innerHTML;
    });
  }

  function layout() {
    const width = nav.clientWidth;
    const height = nav.clientHeight;
    if (!width || !height) {
      if (frame) cancelAnimationFrame(frame);
      clearIconFlights();
      frame = center = destination = undefined;
      return;
    }
    const mobile = mobileLayout.matches;
    const length = mobile ? width : height;
    const depth = mobile ? height : width;
    const svg = nav.querySelector('.dock-surface');
    const path = svg.querySelector('#dock-glass-shape');
    const orb = nav.querySelector('.dock-orb');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    path.setAttribute('transform', mobile ? '' : 'matrix(0 1 1 0 0 0)');
    orb.hidden = !active;

    function paint(position) {
      const radius = 15;
      let edge = '';
      if (position !== undefined) {
        const size = Math.max(0, Math.min(30, position - radius, length - position - radius));
        edge = `L ${position - size} .5
          C ${position - size * .61} .5 ${position - size * .76} 23 ${position} 23
          S ${position + size * .65} .5 ${position + size} .5`;
        orb.style.left = mobile ? `${position}px` : '0px';
        orb.style.top = mobile ? '-3px' : `${position}px`;
      }
      path.setAttribute('d', `M ${radius} .5 ${edge}
        H ${length - radius} Q ${length - .5} .5 ${length - .5} ${radius}
        V ${depth - radius} Q ${length - .5} ${depth - .5} ${length - radius} ${depth - .5}
        H ${radius} Q .5 ${depth - .5} .5 ${depth - radius}
        V ${radius} Q .5 .5 ${radius} .5 Z`);
    }

    const next = active ? mobile
      ? active.offsetLeft + active.offsetWidth / 2
      : active.offsetTop + active.offsetHeight / 2
      : undefined;
    const sameGeometry = width === lastWidth && height === lastHeight && mobile === wasMobile;
    const selectionChanged = lastActive !== active;
    if (selectionChanged && sameGeometry && !reducedMotion.matches && active &&
        nav.contains(lastActive) && center !== undefined) {
      exchangeOrbIcons(orb, lastActive, active, next, mobile);
    } else if (selectionChanged || !sameGeometry || reducedMotion.matches) {
      clearIconFlights();
      orb.innerHTML = active ? active.querySelector('.navicon').innerHTML : '';
    }
    lastWidth = width;
    lastHeight = height;
    if (frame && next === destination && sameGeometry && !reducedMotion.matches) return;
    if (frame) cancelAnimationFrame(frame);
    frame = undefined;
    destination = next;
    lastActive = active;
    if (reducedMotion.matches || wasMobile !== mobile ||
        center === undefined || next === undefined || center === next) {
      center = next;
      paint(center);
    } else {
      const from = center;
      const started = performance.now();
      const move = (now) => {
        const progress = Math.min(1, (now - started) / 300);
        center = from + (next - from) * (1 - (1 - progress) ** 3);
        paint(center);
        frame = progress < 1 ? requestAnimationFrame(move) : undefined;
      };
      frame = requestAnimationFrame(move);
    }
    wasMobile = mobile;
  }

  return {
    update(element, selection) {
      if (nav !== element) {
        nav = element;
        observer.observe(nav);
      }
      active = selection;
      layout();
    },
  };
})();

(() => {
  const body = document.body;
  const finePointer = window.matchMedia(
    '(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)'
  );
  let position;
  let frame;

  function hide() {
    cancelAnimationFrame(frame);
    frame = undefined;
    delete body.dataset.portalPointer;
  }

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || !finePointer.matches || body.classList.contains('signed-out')) {
      hide();
      return;
    }
    position = [event.clientX, event.clientY];
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      body.style.setProperty('--pointer-x', position[0] + 'px');
      body.style.setProperty('--pointer-y', position[1] + 'px');
      body.dataset.portalPointer = '';
    });
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', hide);
  window.addEventListener('blur', hide);
  finePointer.addEventListener('change', hide);
  document.addEventListener('visibilitychange', () => {
    body.toggleAttribute('data-portal-hidden', document.hidden);
    if (document.hidden) hide();
  });
})();

function portalTabState(container) {
  const group = container.querySelector('.portal-segments');
  const selected = group?.querySelector('.active');
  if (!selected) return;
  return {
    id: group.dataset.segments,
    left: selected.offsetLeft,
    top: selected.offsetTop,
    width: selected.offsetWidth,
    height: selected.offsetHeight,
    restoreFocus: group.contains(document.activeElement),
  };
}

let segmentResize;
function bindPortalTabs(container, previous) {
  segmentResize?.disconnect();
  const group = container.querySelector('.portal-segments');
  const selected = group?.querySelector('.active');
  if (!selected) return;
  const indicator = group.querySelector('.segment-indicator');
  const position = ({ left, top, width, height }) => ({
    transform: `translate(${left}px, ${top}px)`,
    width: `${width}px`,
    height: `${height}px`,
  });
  const place = () => Object.assign(indicator.style, position({
    left: selected.offsetLeft,
    top: selected.offsetTop,
    width: selected.offsetWidth,
    height: selected.offsetHeight,
  }));
  place();
  segmentResize = new ResizeObserver(place);
  segmentResize.observe(group);
  segmentResize.observe(selected);

  if (previous?.id === group.dataset.segments) {
    if (previous.restoreFocus) selected.focus({ preventScroll: true });
    if ((previous.left !== selected.offsetLeft || previous.top !== selected.offsetTop) &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      indicator.animate([position(previous), position({
        left: selected.offsetLeft,
        top: selected.offsetTop,
        width: selected.offsetWidth,
        height: selected.offsetHeight,
      })], { duration: 240, easing: 'cubic-bezier(.2,.72,.25,1)' });
    }
  }

  group.addEventListener('keydown', (event) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    const buttons = Array.from(group.querySelectorAll('button'));
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    const next = event.key === 'Home' ? buttons[0]
      : event.key === 'End' ? buttons.at(-1)
        : buttons[(index + (event.key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length];
    event.preventDefault();
    next.focus({ preventScroll: true });
    if (next !== selected) next.click();
  });
}
