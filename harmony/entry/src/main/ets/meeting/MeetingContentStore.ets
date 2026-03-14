/**
 * 会议内容存储 — SubWindow 与主窗口可能不共享 AppStorage
 * 用模块级变量传递 meetingHtml、meetingSubWindowRef 等
 */
import { window } from '@kit.ArkUI';

export class MeetingWindowPosition {
  x: number = 0;
  y: number = 0;
  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }
}

export class MeetingWindowSize {
  w: number = 0;
  h: number = 0;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
  }
}

export class MeetingWindowOffset {
  left: number = 0;
  top: number = 0;
  constructor(left: number, top: number) {
    this.left = left;
    this.top = top;
  }
}

let meetingHtml: string = '';
let meetingParams: Record<string, Object> = {};
let meetingSubWindowRef: window.Window | null = null;
let meetingMinimized: boolean = false;
let meetingStartTimeMs: number = 0;
let meetingWindowX: number = 0;
let meetingWindowY: number = 200;
let meetingWindowW: number = 140;
let meetingWindowH: number = 180;
/** 主窗口在屏幕上的偏移（子窗口 moveWindowTo 相对主窗口，要贴屏幕左/上需用负偏移） */
let mainWindowOffsetLeft: number = 0;
let mainWindowOffsetTop: number = 0;

export function setMainWindowOffset(left: number, top: number): void {
  mainWindowOffsetLeft = left;
  mainWindowOffsetTop = top;
}

export function getMainWindowOffset(): MeetingWindowOffset {
  return new MeetingWindowOffset(mainWindowOffsetLeft, mainWindowOffsetTop);
}

export function setMeetingContent(html: string, params: Record<string, Object>, winRef: window.Window): void {
  meetingHtml = html;
  meetingParams = params;
  meetingSubWindowRef = winRef;
  meetingMinimized = false;
}

export function setMeetingWindowPosition(x: number, y: number): void {
  meetingWindowX = x;
  meetingWindowY = y;
}

export function getMeetingWindowPosition(): MeetingWindowPosition {
  return new MeetingWindowPosition(meetingWindowX, meetingWindowY);
}

export function setMeetingWindowSize(w: number, h: number): void {
  meetingWindowW = w;
  meetingWindowH = h;
}

export function getMeetingWindowSize(): MeetingWindowSize {
  return new MeetingWindowSize(meetingWindowW, meetingWindowH);
}

export function getMeetingHtml(): string {
  return meetingHtml;
}

export function getMeetingSubWindowRef(): window.Window | null {
  return meetingSubWindowRef;
}

export function setMeetingMinimized(minimized: boolean): void {
  meetingMinimized = minimized;
}

export function getMeetingMinimized(): boolean {
  return meetingMinimized;
}

export function setMeetingStartTimeMs(ms: number): void {
  meetingStartTimeMs = ms;
}

export function getMeetingStartTimeMs(): number {
  return meetingStartTimeMs;
}

export function clearMeetingContent(): void {
  meetingHtml = '';
  meetingParams = {};
  meetingSubWindowRef = null;
  meetingMinimized = false;
  meetingStartTimeMs = 0;
  meetingWindowX = 0;
  meetingWindowY = 200;
}
