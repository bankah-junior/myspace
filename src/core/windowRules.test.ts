import { describe, expect, it } from 'vitest';
import { decide } from './windowRules';

describe('decide', () => {
  it('follows an ordinary window', () => {
    expect(decide({ className: 'Chrome_WidgetWin_1', topmost: false })).toBe('follow');
  });

  it('hides for the desktop', () => {
    expect(decide({ className: 'Progman', topmost: false })).toBe('desktop');
    expect(decide({ className: 'WorkerW', topmost: false })).toBe('desktop');
  });

  it('keeps the previous target for the taskbar', () => {
    expect(decide({ className: 'Shell_TrayWnd', topmost: true })).toBe('keep');
  });

  it('keeps the previous target for any topmost window', () => {
    expect(decide({ className: 'SomeFloatingTool', topmost: true })).toBe('keep');
  });
});
