import { h, icon, ICONS } from './dom';

let counter = 0;
const nextId = (p: string): string => `${p}-${counter++}`;

export function rangeField(opts: {
  label: string;
  min: number;
  max: number;
  value: number;
  onInput: (value: number) => void;
}): { el: HTMLElement; set(value: number): void } {
  const id = nextId('rng');
  const input = h('input', {
    type: 'range',
    id,
    class: 'range',
    min: opts.min,
    max: opts.max,
    value: opts.value,
    step: 1,
  });
  const out = h('output', { for: id, class: 'field-out' }, String(opts.value));
  input.addEventListener('input', () => {
    out.textContent = input.value;
    opts.onInput(Number(input.value));
  });
  return {
    el: h('div', { class: 'field' }, h('label', { for: id }, opts.label), input, out),
    set(value: number) {
      input.value = String(value);
      out.textContent = String(value);
    },
  };
}

export function selectField<T extends string>(opts: {
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}): { el: HTMLElement; set(value: T): void } {
  const id = nextId('sel');
  const select = h(
    'select',
    { id, class: 'select' },
    ...opts.options.map((o) =>
      h('option', { value: o.value, selected: o.value === opts.value }, o.label),
    ),
  );
  select.addEventListener('change', () => opts.onChange(select.value as T));
  return {
    el: h('div', { class: 'field' }, h('label', { for: id }, opts.label), select),
    set(value: T) {
      select.value = value;
    },
  };
}

export function textField(opts: {
  label: string;
  value: string;
  maxLength: number;
  onInput: (value: string) => void;
  id?: string;
}): { el: HTMLElement; set(value: string): void } {
  const id = opts.id ?? nextId('txt');
  const input = h('input', {
    type: 'text',
    id,
    class: 'text-input',
    value: opts.value,
    maxlength: opts.maxLength,
    autocomplete: 'off',
    spellcheck: false,
    autocapitalize: 'characters',
  });
  input.addEventListener('input', () => opts.onInput(input.value));
  return {
    el: h('div', { class: 'field' }, h('label', { for: id }, opts.label), input),
    set(value: string) {
      input.value = value;
    },
  };
}

export function button(
  label: string,
  onClick: () => void,
  opts: { icon?: readonly string[]; kind?: 'ghost' | 'solid'; title?: string; id?: string } = {},
): HTMLButtonElement {
  return h(
    'button',
    {
      type: 'button',
      class: `btn ${opts.kind === 'solid' ? 'btn-solid' : 'btn-ghost'}`,
      title: opts.title,
      id: opts.id,
      onclick: onClick,
    },
    opts.icon ? icon([...opts.icon], 16) : null,
    h('span', {}, label),
  );
}

export const randomSeed = (): number => Math.floor(Math.random() * 1_000_000);

export function shuffleButton(onClick: () => void): HTMLButtonElement {
  return button('New input', onClick, {
    icon: ICONS.shuffle,
    title: 'Generate a new random input',
  });
}

export function shareButton(toast: (m: string) => void): HTMLButtonElement {
  return button(
    'Copy link',
    () => {
      const url = window.location.href;
      const done = (): void => toast('Link copied. It reopens this exact setup.');
      if (navigator.clipboard?.writeText) {
        navigator.clipboard
          .writeText(url)
          .then(done, () => toast('Copy the address bar to share this setup.'));
      } else {
        toast('Copy the address bar to share this setup.');
      }
    },
    { icon: ICONS.link, title: 'Copy a link to this exact setup' },
  );
}
