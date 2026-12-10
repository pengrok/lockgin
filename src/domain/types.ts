/** 로컬 날짜 키 `YYYY-MM-DD` */
export type DateKey = string;
/** 자정부터 지난 분 (0~1440) */
export type Minutes = number;

export type Schedule = {
  id: string;
  /** 월=0 … 일=6, 구간이 "시작하는" 요일 */
  days: number[];
  start: Minutes;
  /** end <= start 이면 다음 날로 넘어감 */
  end: Minutes;
  /** 이 날짜에 시작하는 구간부터 유효 */
  activeFrom: DateKey;
  /** 이 날짜에 시작하는 구간부터 무효 (exclusive) */
  activeUntil?: DateKey;
};

/** epoch ms, [start, end) */
export type Interval = { start: number; end: number };
